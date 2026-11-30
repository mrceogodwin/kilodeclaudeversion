import assert from "node:assert/strict";
import { after, test } from "node:test";

const names = [
  "AWS_ENDPOINT_URL_S3",
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "AWS_REGION",
  "NEON_STORAGE_PUBLIC_BUCKET",
  "NEON_STORAGE_PRIVATE_BUCKET",
];
const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
Object.assign(process.env, {
  AWS_ENDPOINT_URL_S3: "https://br-broad-term-bdr651j1.storage.c-8.us-east-2.aws.neon.tech",
  AWS_ACCESS_KEY_ID: "nak_test_token",
  AWS_SECRET_ACCESS_KEY: "nsk_test_secret",
  AWS_REGION: "us-east-2",
  NEON_STORAGE_PUBLIC_BUCKET: "kilode-media",
  NEON_STORAGE_PRIVATE_BUCKET: "kilode-private",
});

const storage = await import("./neon-storage.server.ts");

after(() => {
  for (const name of names) {
    if (previous[name] === undefined) delete process.env[name];
    else process.env[name] = previous[name];
  }
});

test("accepts the actual Neon Object Storage endpoint format", () => {
  assert.equal(storage.neonStorageIsConfigured(), true);
});

test("creates a short-lived signed PUT URL for a single public object", () => {
  const ticket = storage.presignNeonObject({
    bucket: "kilode-media",
    key: "takes/member-1/123e4567-e89b-12d3-a456-426614174000.mp4",
    method: "PUT",
    expiresInSeconds: 600,
  });
  const url = new URL(ticket.url);
  assert.equal(ticket.method, "PUT");
  assert.equal(url.protocol, "https:");
  assert.match(url.pathname, /\/kilode-media\/takes\/member-1\//);
  assert.equal(url.searchParams.get("X-Amz-Algorithm"), "AWS4-HMAC-SHA256");
  assert.equal(url.searchParams.get("X-Amz-Expires"), "600");
  assert.match(url.searchParams.get("X-Amz-Signature") || "", /^[a-f0-9]{64}$/);
  assert.equal(url.searchParams.get("X-Amz-SignedHeaders"), "host");
  assert.doesNotMatch(ticket.url, /nsk_test_secret/);
});

test("builds public object URLs without exposing S3 credentials", () => {
  assert.equal(
    storage.publicNeonObjectUrl("listings/member-1/photo.jpg"),
    "https://br-broad-term-bdr651j1.storage.c-8.us-east-2.aws.neon.tech/kilode-media/listings/member-1/photo.jpg",
  );
});

test("private CV references are opaque and only accept the expected shape", () => {
  const reference = storage.privateNeonObjectReference(
    "cvs/member-1/123e4567-e89b-12d3-a456-426614174000.pdf",
  );
  assert.equal(reference, "neon-private://cvs/member-1/123e4567-e89b-12d3-a456-426614174000.pdf");
  assert.equal(storage.isPrivateNeonObjectReference(reference), true);
  assert.equal(storage.isPrivateNeonObjectReference("https://storage.example/cv.pdf"), false);
  assert.equal(storage.isPrivateNeonObjectReference("neon-private://other/member/cv.pdf"), false);
});

test("private CV download links are signed for the private bucket", () => {
  const reference = "neon-private://cvs/member-1/123e4567-e89b-12d3-a456-426614174000.pdf";
  const url = new URL(storage.signPrivateCvDownload(reference));
  assert.match(url.pathname, /\/kilode-private\/cvs\/member-1\//);
  assert.equal(url.searchParams.get("X-Amz-Expires"), String(7 * 24 * 60 * 60));
  assert.match(url.searchParams.get("X-Amz-Signature") || "", /^[a-f0-9]{64}$/);
  assert.equal(storage.signPrivateCvDownload("https://example.com/cv.pdf"), "");
});
