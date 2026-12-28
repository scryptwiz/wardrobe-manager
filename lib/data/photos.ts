import "server-only";
import { DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "@/lib/env";
import { MAX_PHOTO_BYTES, PHOTO_BUCKET, PHOTO_TYPE } from "@/lib/storage";

const READ_TTL = 60 * 60;
const UPLOAD_TTL = 5 * 60;

let client: S3Client | undefined;

function s3() {
  client ??= new S3Client({
    region: env("AWS_REGION"),
    endpoint: env("AWS_ENDPOINT_URL_S3"),
    forcePathStyle: true,
    // Neon rejects presigned uploads that carry the SDK's default empty-body checksum.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: { accessKeyId: env("AWS_ACCESS_KEY_ID"), secretAccessKey: env("AWS_SECRET_ACCESS_KEY") },
  });
  return client;
}

export function createUploadUrl(path: string, size: number) {
  return getSignedUrl(
    s3(),
    new PutObjectCommand({ Bucket: PHOTO_BUCKET, Key: path, ContentType: PHOTO_TYPE, ContentLength: size }),
    { expiresIn: UPLOAD_TTL, signableHeaders: new Set(["content-type", "content-length"]) },
  );
}

export async function signPhotos(paths: string[]) {
  const entries = await Promise.all(
    [...new Set(paths)].map(async (path) => {
      const url = await getSignedUrl(s3(), new GetObjectCommand({ Bucket: PHOTO_BUCKET, Key: path }), {
        expiresIn: READ_TTL,
      });
      return [path, url] as const;
    }),
  );
  return new Map(entries);
}

export async function readPhoto(path: string) {
  const object = await s3().send(new GetObjectCommand({ Bucket: PHOTO_BUCKET, Key: path }));
  if (!object.Body) throw new Error("Photo is empty.");
  return Buffer.from(await object.Body.transformToByteArray());
}

export async function writePhoto(path: string, body: Buffer) {
  await s3().send(new PutObjectCommand({ Bucket: PHOTO_BUCKET, Key: path, Body: body, ContentType: PHOTO_TYPE }));
}

export async function photosExist(paths: string[]) {
  const checks = await Promise.all(
    paths.map(async (path) => {
      try {
        const head = await s3().send(new HeadObjectCommand({ Bucket: PHOTO_BUCKET, Key: path }));
        const size = head.ContentLength ?? 0;
        return head.ContentType === PHOTO_TYPE && size > 0 && size <= MAX_PHOTO_BYTES;
      } catch {
        return false;
      }
    }),
  );
  return checks.every(Boolean);
}

export async function removePhotos(paths: string[]) {
  if (paths.length === 0) return;
  try {
    await s3().send(
      new DeleteObjectsCommand({
        Bucket: PHOTO_BUCKET,
        Delete: { Objects: paths.map((Key) => ({ Key })), Quiet: true },
      }),
    );
  } catch (error) {
    console.error("Could not remove photos", error);
  }
}
