import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { assertStaff } from "@/lib/staff-server";
import {
  getNeonStorageConfig,
  newStorageKey,
  neonStorageIsConfigured,
  presignNeonObject,
  privateNeonObjectReference,
  publicNeonObjectUrl,
} from "@/lib/neon-storage.server";

function cleanType(value: unknown, fallback: string) {
  const type = String(value || fallback).replace(/[^\w.+/-]/g, "").slice(0, 80);
  return type || fallback;
}

function cleanExt(value: unknown, fallback: string, max = 8) {
  const ext = String(value || fallback).replace(/[^a-z0-9]/gi, "").slice(0, max).toLowerCase();
  return ext || fallback;
}

function issuePublicTicket(userId: string, prefix: string, ext: string, type: string) {
  const config = getNeonStorageConfig();
  const key = newStorageKey(prefix, userId, ext);
  const signed = presignNeonObject({ bucket: config.publicBucket, key, method: "PUT", expiresInSeconds: 600 });
  return {
    ok: true as const,
    path: key,
    signedUrl: signed.url,
    method: signed.method,
    headers: { "Content-Type": type },
    publicUrl: publicNeonObjectUrl(key),
  };
}

/** Authenticated browser upload for a listing or space photo. */
export const prepareListingPhotoUpload = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((d: { ext?: string; type?: string }) => ({
    ext: cleanExt(d?.ext, "jpg", 4),
    type: cleanType(d?.type, "image/jpeg"),
  }))
  .handler(async ({ context, data }) => {
    if (!/^image\/(jpeg|png|webp)$/i.test(data.type)) return { ok: false as const, reason: "Use JPG, PNG, or WebP." };
    if (!new Set(["jpg", "jpeg", "png", "webp"]).has(data.ext)) return { ok: false as const, reason: "Unsupported image type." };
    try { return issuePublicTicket(context.userId, "listings", data.ext, data.type); }
    catch { return { ok: false as const, reason: "Neon media storage is not configured. Try again after storage setup." }; }
  });

/** Authenticated browser upload for take images and video. */
export const prepareTakeUpload = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((d: { ext?: string; type?: string }) => ({
    ext: cleanExt(d?.ext, "jpg", 4),
    type: cleanType(d?.type, "image/jpeg"),
  }))
  .handler(async ({ context, data }) => {
    const extensionTypes: Record<string, string[]> = {
      jpg: ["image/jpeg"], jpeg: ["image/jpeg"], png: ["image/png"], webp: ["image/webp"],
      mp4: ["video/mp4"], webm: ["video/webm"], mov: ["video/quicktime"],
    };
    if (!extensionTypes[data.ext]?.includes(data.type)) {
      return { ok: false as const, reason: "The file extension does not match its supported image or video type." };
    }
    try { return issuePublicTicket(context.userId, "takes", data.ext, data.type); }
    catch { return { ok: false as const, reason: "Neon media storage is not configured. Try again after storage setup." }; }
  });

const DROP_EXT = new Set(["apk", "zip", "pdf", "mp3", "m4a", "wav", "mp4", "webm", "jpg", "jpeg", "png", "webp"]);

/** Super-admin-only public file upload for the Downloads desk. */
export const prepareDropUpload = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((d: { ext?: string; type?: string }) => ({
    ext: cleanExt(d?.ext, "", 8),
    type: cleanType(d?.type, "application/octet-stream"),
  }))
  .handler(async ({ context, data }) => {
    await assertStaff(context.userId, "super");
    const allowedTypes: Record<string, string[]> = {
      apk: ["application/vnd.android.package-archive", "application/octet-stream"],
      zip: ["application/zip", "application/x-zip-compressed", "application/octet-stream"],
      pdf: ["application/pdf"], mp3: ["audio/mpeg", "application/octet-stream"],
      m4a: ["audio/mp4", "audio/x-m4a", "application/octet-stream"], wav: ["audio/wav", "audio/x-wav", "application/octet-stream"],
      mp4: ["video/mp4"], webm: ["video/webm"], jpg: ["image/jpeg"], jpeg: ["image/jpeg"],
      png: ["image/png"], webp: ["image/webp"],
    };
    if (!DROP_EXT.has(data.ext) || !allowedTypes[data.ext]?.includes(data.type)) {
      return { ok: false as const, reason: "Use a supported file with a matching file type." };
    }
    try { return issuePublicTicket(context.userId, "downloads", data.ext, data.type); }
    catch { return { ok: false as const, reason: "Neon media storage is not configured. Paste an https link instead." }; }
  });

/** Private CV upload. The app stores an opaque reference, never a public URL. */
export const prepareCvUpload = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((d: { ext?: string; type?: string }) => ({
    ext: cleanExt(d?.ext, "pdf", 8),
    type: cleanType(d?.type, "application/pdf"),
  }))
  .handler(async ({ context, data }) => {
    if (data.ext !== "pdf" || data.type !== "application/pdf") return { ok: false as const, reason: "Use a PDF." };
    if (!neonStorageIsConfigured()) return { ok: false as const, reason: "Neon private file storage is not configured." };
    try {
      const config = getNeonStorageConfig();
      const key = newStorageKey("cvs", context.userId, "pdf");
      const signed = presignNeonObject({ bucket: config.privateBucket, key, method: "PUT", expiresInSeconds: 600 });
      return {
        ok: true as const,
        path: key,
        signedUrl: signed.url,
        method: signed.method,
        headers: { "Content-Type": "application/pdf" },
        publicUrl: privateNeonObjectReference(key),
      };
    } catch {
      return { ok: false as const, reason: "Neon private file storage is not available." };
    }
  });
