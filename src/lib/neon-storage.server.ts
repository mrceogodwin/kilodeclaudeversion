import { createHmac, createHash, randomUUID } from "node:crypto";

type StorageConfig = {
  endpoint: URL;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  publicBucket: string;
  privateBucket: string;
};

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Neon Object Storage is not configured (${name}).`);
  return value;
}

export function getNeonStorageConfig(): StorageConfig {
  const endpoint = new URL(requiredEnv("AWS_ENDPOINT_URL_S3"));
  if (endpoint.protocol !== "https:" || !/\.storage\.[^.]+\.[^.]+\.aws\.neon\.tech$/i.test(endpoint.hostname)) {
    throw new Error("AWS_ENDPOINT_URL_S3 must be the HTTPS endpoint for this Neon branch.");
  }
  return {
    endpoint,
    accessKeyId: requiredEnv("AWS_ACCESS_KEY_ID"),
    secretAccessKey: requiredEnv("AWS_SECRET_ACCESS_KEY"),
    region: requiredEnv("AWS_REGION"),
    publicBucket: requiredEnv("NEON_STORAGE_PUBLIC_BUCKET"),
    privateBucket: requiredEnv("NEON_STORAGE_PRIVATE_BUCKET"),
  };
}

export function neonStorageIsConfigured(): boolean {
  try {
    getNeonStorageConfig();
    return true;
  } catch {
    return false;
  }
}

export function safeStorageSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80) || "member";
}

export function newStorageKey(prefix: string, userId: string, ext: string): string {
  return `${prefix}/${safeStorageSegment(userId)}/${randomUUID()}.${ext}`;
}

function awsEncode(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function hmac(key: Buffer | string, value: string, encoding?: "hex"): Buffer | string {
  const result = createHmac("sha256", key).update(value, "utf8");
  return encoding ? result.digest(encoding) : result.digest();
}

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function signingKey(secret: string, date: string, region: string): Buffer {
  const dateKey = hmac(`AWS4${secret}`, date) as Buffer;
  const regionKey = hmac(dateKey, region) as Buffer;
  const serviceKey = hmac(regionKey, "s3") as Buffer;
  return hmac(serviceKey, "aws4_request") as Buffer;
}

/** Create a short-lived S3 Signature V4 URL. Neon Object Storage accepts path-style S3 URLs. */
export function presignNeonObject(input: {
  bucket: string;
  key: string;
  method: "PUT" | "GET";
  expiresInSeconds?: number;
}) {
  const config = getNeonStorageConfig();
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const expires = Math.max(1, Math.min(604800, Math.floor(input.expiresInSeconds ?? 600)));
  const scope = `${date}/${config.region}/s3/aws4_request`;
  const path = `/${awsEncode(input.bucket)}/${input.key.split("/").map(awsEncode).join("/")}`;
  const params: Array<[string, string]> = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${config.accessKeyId}/${scope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expires)],
    ["X-Amz-SignedHeaders", "host"],
  ];
  const encodedParams = params
    .map(([key, value]) => [awsEncode(key), awsEncode(value)] as const)
    .sort(([a], [b]) => a.localeCompare(b));
  const canonicalQuery = encodedParams.map(([key, value]) => `${key}=${value}`).join("&");
  const canonicalRequest = [
    input.method,
    path,
    canonicalQuery,
    `host:${config.endpoint.host}\n`,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    sha256(canonicalRequest),
  ].join("\n");
  const signature = hmac(signingKey(config.secretAccessKey, date, config.region), stringToSign, "hex") as string;
  const url = `${config.endpoint.origin}${path}?${canonicalQuery}&X-Amz-Signature=${signature}`;
  return {
    url,
    method: input.method,
    expiresAt: new Date(now.getTime() + expires * 1000).toISOString(),
    headers: { "Cache-Control": "public, max-age=31536000, immutable" },
  };
}

export function publicNeonObjectUrl(key: string): string {
  const config = getNeonStorageConfig();
  const encodedKey = key.split("/").map(awsEncode).join("/");
  return `${config.endpoint.origin}/${awsEncode(config.publicBucket)}/${encodedKey}`;
}

export function privateNeonObjectReference(key: string): string {
  return `neon-private://${key}`;
}

export function isPrivateNeonObjectReference(value: string): boolean {
  return /^neon-private:\/\/cvs\/[a-zA-Z0-9_-]+\/[a-f0-9-]+\.pdf$/i.test(value);
}

export function signPrivateCvDownload(reference: string): string {
  if (!isPrivateNeonObjectReference(reference)) return "";
  const key = reference.replace(/^neon-private:\/\//i, "");
  const config = getNeonStorageConfig();
  return presignNeonObject({
    bucket: config.privateBucket,
    key,
    method: "GET",
    expiresInSeconds: 60 * 60 * 24 * 7,
  }).url;
}
