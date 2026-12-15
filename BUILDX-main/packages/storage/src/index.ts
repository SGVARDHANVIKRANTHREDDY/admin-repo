import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { AppError } from "@buildx/utils";
import { type Bucket, checkUpload, objectKey, type UploadKind } from "./rules";

export * from "./rules";

type R2Env = {
  R2_ACCOUNT_ID?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  R2_PUBLIC_BUCKET?: string;
  R2_PRIVATE_BUCKET?: string;
  /** https://cdn.buildxsvce.me (custom domain on the public bucket) */
  R2_PUBLIC_URL?: string;
};

let client: S3Client | undefined;

function env(): Required<R2Env> {
  const e = process.env as R2Env;
  const missing = (
    [
      "R2_ACCOUNT_ID",
      "R2_ACCESS_KEY_ID",
      "R2_SECRET_ACCESS_KEY",
      "R2_PUBLIC_BUCKET",
      "R2_PRIVATE_BUCKET",
      "R2_PUBLIC_URL",
    ] as const
  ).filter((k) => !e[k]);
  if (missing.length)
    throw new AppError("INTERNAL", `R2 is not configured (missing ${missing.join(", ")})`);
  return e as Required<R2Env>;
}

/** S3-compatible client for Cloudflare R2. Server-only (holds credentials). */
export function r2() {
  if (!client) {
    const e = env();
    client = new S3Client({
      region: "auto",
      endpoint: `https://${e.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: e.R2_ACCESS_KEY_ID, secretAccessKey: e.R2_SECRET_ACCESS_KEY },
    });
  }
  return client;
}

export function bucketName(bucket: Bucket) {
  const e = env();
  return bucket === "public" ? e.R2_PUBLIC_BUCKET : e.R2_PRIVATE_BUCKET;
}

export function publicUrl(key: string) {
  return `${env().R2_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
}

/**
 * Presigned PUT for direct browser → R2 uploads (never through the Next.js server).
 * Content-Type and Content-Length are part of the signature.
 */
export async function createPresignedUpload(input: {
  kind: UploadKind;
  ownerId: string;
  filename: string;
  contentType: string;
  size: number;
  expiresIn?: number;
}) {
  const check = checkUpload(input.kind, { type: input.contentType, size: input.size });
  if (!check.ok) throw new AppError("VALIDATION", check.error);
  const key = objectKey(input.kind, input.ownerId, input.contentType, input.filename);
  const bucket = check.rule.bucket;
  const uploadUrl = await getSignedUrl(
    r2(),
    new PutObjectCommand({
      Bucket: bucketName(bucket),
      Key: key,
      ContentType: input.contentType,
      ContentLength: input.size,
    }),
    { expiresIn: input.expiresIn ?? 300 },
  );
  return { uploadUrl, key, bucket, publicUrl: bucket === "public" ? publicUrl(key) : undefined };
}

/** Short-lived download URL for private objects (certificates, inbox attachments). */
export async function createSignedDownloadUrl(
  key: string,
  opts: { expiresIn?: number; filename?: string } = {},
) {
  return getSignedUrl(
    r2(),
    new GetObjectCommand({
      Bucket: bucketName("private"),
      Key: key,
      ResponseContentDisposition: opts.filename
        ? `attachment; filename="${opts.filename.replace(/"/g, "")}"`
        : undefined,
    }),
    { expiresIn: opts.expiresIn ?? 300 },
  );
}

/** Server-side upload (generated PDFs, inbound attachments). */
export async function putObject(
  bucket: Bucket,
  key: string,
  body: Uint8Array | string,
  contentType: string,
) {
  await r2().send(
    new PutObjectCommand({
      Bucket: bucketName(bucket),
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );
  return { key, url: bucket === "public" ? publicUrl(key) : undefined };
}
