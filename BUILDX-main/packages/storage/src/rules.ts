/**
 * Upload policy per use-case. Enforced when presigning (size is signed into the URL, so
 * R2 rejects a different Content-Length) and re-checked by jobs that post-process files.
 * Client-safe: the FileUploader shows these limits before uploading.
 */
export type Bucket = "public" | "private";

export const UPLOAD_RULES = {
  avatar: {
    bucket: "public",
    mime: ["image/jpeg", "image/png", "image/webp"],
    maxBytes: 2 * 1024 * 1024,
  },
  projectImage: {
    bucket: "public",
    mime: ["image/jpeg", "image/png", "image/webp", "image/avif"],
    maxBytes: 8 * 1024 * 1024,
  },
  projectVideo: {
    bucket: "public",
    mime: ["video/mp4", "video/webm"],
    maxBytes: 100 * 1024 * 1024,
  },
  certificateBackground: {
    bucket: "private",
    mime: ["image/png", "image/jpeg"],
    maxBytes: 10 * 1024 * 1024,
  },
  certificatePdf: { bucket: "private", mime: ["application/pdf"], maxBytes: 5 * 1024 * 1024 },
  inboxAttachment: { bucket: "private", mime: ["*"], maxBytes: 25 * 1024 * 1024 },
  inboundRaw: { bucket: "private", mime: ["message/rfc822"], maxBytes: 40 * 1024 * 1024 },
} as const satisfies Record<string, { bucket: Bucket; mime: readonly string[]; maxBytes: number }>;

export type UploadKind = keyof typeof UPLOAD_RULES;

export function checkUpload(kind: UploadKind, file: { type: string; size: number }) {
  const rule = UPLOAD_RULES[kind];
  const mimes = rule.mime as readonly string[];
  if (!mimes.includes("*") && !mimes.includes(file.type)) {
    return { ok: false as const, error: `File type ${file.type || "unknown"} is not allowed` };
  }
  if (file.size <= 0 || file.size > rule.maxBytes) {
    return {
      ok: false as const,
      error: `File must be smaller than ${Math.round(rule.maxBytes / 1024 / 1024)} MB`,
    };
  }
  return { ok: true as const, rule };
}

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "application/pdf": "pdf",
  "message/rfc822": "eml",
};

/** `<kind>/<owner>/<yyyy>/<mm>/<uuid>.<ext>` — never trust the client filename for the key. */
export function objectKey(
  kind: UploadKind,
  ownerId: string,
  contentType: string,
  filename?: string,
) {
  const now = new Date();
  const ext =
    EXT[contentType] ??
    filename
      ?.split(".")
      .pop()
      ?.replace(/[^a-z0-9]/gi, "")
      .slice(0, 8) ??
    "bin";
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${kind}/${ownerId}/${now.getUTCFullYear()}/${month}/${crypto.randomUUID()}.${ext}`;
}
