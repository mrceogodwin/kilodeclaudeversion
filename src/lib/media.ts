import { cvFileProblem } from "@/lib/board-rules";
import { prepareCvUpload, prepareDropUpload, prepareListingPhotoUpload, prepareTakeUpload } from "@/lib/media-server";

/** Public media is stored in Neon Object Storage. Neon remains the only data and file backend. */
export async function uploadListingPhoto(file: File): Promise<string> {
  if (file.size > 7 * 1024 * 1024) throw new Error("Image must be 7MB or smaller.");
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) throw new Error("Use JPG, PNG, or WebP.");
  const type = file.type || "image/jpeg";
  const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
  try {
    const ticket = await prepareListingPhotoUpload({ data: { ext, type } });
    if (ticket.ok) {
      const sent = await putSignedUpload(ticket, file, type);
      if (sent.ok) return ticket.publicUrl;
      throw new Error("Neon did not accept the image upload.");
    }
  } catch (error) {
    // Small images can still be kept directly in the Neon listing row as a compressed data URL.
    if (error instanceof Error && /7MB|JPG|PNG|WebP/.test(error.message)) throw error;
  }
  const data = await compressPhoto(file);
  if (data.length > 900_000) throw new Error("Image is still too large after compression. Try a smaller photo or configure Neon Object Storage.");
  return data;
}

const IMAGE_CAP = 7 * 1024 * 1024;
const VIDEO_CAP = 20 * 1024 * 1024;
const VIDEO_SECONDS = 15;

function mediaSeconds(file: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const seconds = video.duration;
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(seconds) ? seconds : 0);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that video."));
    };
    video.src = url;
  });
}

export function readVideoSeconds(file: Blob) {
  return mediaSeconds(file);
}

/** Keep seconds of a longer clip, starting at start. Kilode does this when a take video is over the limit. */
export async function trimTakeVideo(file: File, start: number, seconds: number): Promise<Blob> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("Could not read that video."));
    });
    const from = Math.max(0, Math.min(start, Math.max(0, (video.duration || 0) - seconds)));
    const width = Math.min(720, video.videoWidth || 720);
    const height = Math.max(2, Math.round(width * ((video.videoHeight || 1280) / (video.videoWidth || 720))));
    const canvas = document.createElement("canvas");
    canvas.width = width - (width % 2);
    canvas.height = height - (height % 2);
    const ctx = canvas.getContext("2d");
    if (!ctx || typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
      throw new Error("This phone cannot trim video. Cut it shorter and try again.");
    }
    const canvasStream = canvas.captureStream(24);
    const captured = (video as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream?.();
    const audio = captured?.getAudioTracks?.()[0];
    if (audio) canvasStream.addTrack(audio);
    const mime = ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp8", "video/webm", "video/mp4"].find((t) => MediaRecorder.isTypeSupported(t)) || "";
    const rec = new MediaRecorder(canvasStream, mime ? { mimeType: mime } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    const stopped = new Promise<Blob>((resolve) => {
      rec.onstop = () => resolve(new Blob(chunks, { type: rec.mimeType || "video/webm" }));
    });
    video.currentTime = from;
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve();
    });
    video.muted = true;
    rec.start(200);
    await video.play();
    await new Promise<void>((resolve) => {
      const stop = () => {
        video.pause();
        if (rec.state !== "inactive") rec.stop();
        resolve();
      };
      const tick = () => {
        if (video.ended || video.currentTime >= from + seconds - 0.04) {
          stop();
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        requestAnimationFrame(tick);
      };
      tick();
      window.setTimeout(stop, (seconds + 0.6) * 1000);
    });
    const blob = await stopped;
    if (blob.size < 800) throw new Error("Trim failed. Tap Keep this part, or cut the clip on your phone.");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Photo or video for a take. The file is stored in Neon Object Storage. Neon Postgres keeps the link. */
export async function uploadTakeMedia(file: File, limits?: { maxSeconds?: number }): Promise<{ kind: "image" | "video"; url: string }> {
  const video = file.type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(file.name);
  const image = !video && (file.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name));
  if (!image && !video) throw new Error("Use a photo or a video.");
  if (image && file.size > IMAGE_CAP) throw new Error("Image must be 7MB or smaller.");
  if (video && file.size > VIDEO_CAP) throw new Error("Video must be 20MB or smaller.");
  let body: Blob = file;
  let type = ascii(file.type || (video ? "video/mp4" : "image/jpeg")) || (video ? "video/mp4" : "image/jpeg");
  let ext = video ? (type.includes("webm") ? "webm" : type.includes("quicktime") ? "mov" : "mp4") : "jpg";
  if (video) {
    const seconds = await mediaSeconds(file);
    const cap = limits?.maxSeconds && limits.maxSeconds > 0 ? limits.maxSeconds : VIDEO_SECONDS;
    if (seconds > cap + 0.4) throw new Error(`Video must be ${Math.round(cap)} seconds or shorter.`);
  } else {
    try {
      body = await shrinkJpeg(file, 1280, 0.72);
      type = "image/jpeg";
      ext = "jpg";
    } catch {
      if (!/^image\/(jpeg|png|webp)$/i.test(ascii(file.type))) throw new Error("This phone sent a photo format Kilode cannot read. Choose a JPG.");
    }
  }
  const safeType = ascii(type).replace(/[^\w.+/-]/g, "") || (video ? "video/mp4" : "image/jpeg");
  let ticket: Awaited<ReturnType<typeof prepareTakeUpload>>;
  try {
    ticket = await prepareTakeUpload({ data: { ext, type: safeType } });
  } catch {
    ticket = { ok: false as const, reason: "Neon media storage is not configured. Try again after storage setup." };
  }
  if (ticket.ok) {
    try {
      const sent = await putSignedUpload(ticket, body, safeType);
      if (sent.ok && ticket.publicUrl) return { kind: video ? "video" : "image", url: ticket.publicUrl };
    } catch {
      /* Photos may fall through to the small inline fallback. */
    }
  }
  if (!video) {
    try {
      const data = await jpegDataUnder(body, 130000);
      if (data.startsWith("data:image/jpeg;base64,") && data.length < 140000) return { kind: "image", url: data };
    } catch {
      /* below */
    }
    throw new Error("Could not read that photo. Choose a JPG from your camera roll.");
  }
  throw new Error("Video did not reach Neon Object Storage. Check storage configuration and try a shorter MP4.");
}

const DROP_NAME = /\.(apk|zip|pdf|mp3|m4a|wav|mp4|webm|jpe?g|png|webp)$/i;

/** Product file for Downloads. The file is written to the Neon public bucket. */
export async function uploadDropFile(file: File): Promise<string> {
  if (file.size > 18 * 1024 * 1024) throw new Error("File must be 18MB or smaller.");
  const ext = (file.name.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8);
  if (!DROP_NAME.test(`.${ext}`)) throw new Error("Use APK, ZIP, PDF, MP3, or MP4. Or paste an https link.");
  const type = ascii(file.type || "application/octet-stream").slice(0, 80) || "application/octet-stream";
  const ticket = await prepareDropUpload({ data: { ext, type } });
  if (!ticket.ok) throw new Error(ticket.reason);
  const sent = await putSignedUpload(ticket, file, type);
  if (!sent.ok || !ticket.publicUrl) throw new Error("The file did not land in Neon Object Storage. Paste an https link instead.");
  return ticket.publicUrl;
}

/** PDF CVs are uploaded to a private Neon bucket; only an opaque reference is stored in Postgres. */
export async function uploadCvFile(file: File): Promise<string> {
  const problem = cvFileProblem(file);
  if (problem) throw new Error(problem);
  const ticket = await prepareCvUpload({ data: { ext: "pdf", type: "application/pdf" } });
  if (!ticket.ok) throw new Error(ticket.reason);
  const sent = await putSignedUpload(ticket, file, "application/pdf");
  if (!sent.ok || !ticket.publicUrl) throw new Error("The CV did not land in Neon private storage. Paste an https link instead.");
  return ticket.publicUrl;
}

function ascii(value: string) {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c >= 32 && c <= 126) out += value[i];
  }
  return out;
}

/**
 * Signed upload. The body is raw bytes with an ASCII name, never the phone's
 * photo name. A word-joiner in that name is what throws ByteString 8288.
 */
async function putSignedUpload(
  ticket: { signedUrl: string; method: string; headers: Record<string, string> },
  file: Blob,
  mime: string,
): Promise<Response> {
  if (!/^https:\/\//i.test(ticket.signedUrl)) throw new Error("Neon did not return a secure upload URL.");
  const headers = new Headers(ticket.headers || {});
  if (!headers.has("content-type")) headers.set("content-type", ascii(mime || "application/octet-stream"));
  return fetch(ticket.signedUrl, { method: ticket.method || "PUT", body: file, headers });
}

function blobToData(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read"));
    reader.onload = () => resolve(String(reader.result || ""));
    reader.readAsDataURL(blob);
  });
}

function shrinkJpeg(file: Blob, max = 1280, quality = 0.72): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height, 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("canvas"));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("blob"))),
        "image/jpeg",
        quality,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("img"));
    };
    img.src = url;
  });
}

async function jpegDataUnder(file: Blob, maxChars: number) {
  let max = 960;
  let quality = 0.62;
  let last = "";
  for (let i = 0; i < 4; i++) {
    const blob = await shrinkJpeg(file, max, quality);
    last = await blobToData(blob);
    if (last.length <= maxChars) return last;
    max = Math.round(max * 0.75);
    quality = Math.max(0.4, quality - 0.08);
  }
  return last;
}

function compressPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const max = 1200;
      const scale = Math.min(1, max / Math.max(img.width, img.height, 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Could not read that image."));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that image."));
    };
    img.src = url;
  });
}
