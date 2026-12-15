"use client";

import { Upload } from "lucide-react";
import * as React from "react";
import { cn } from "../lib/utils";

export type PresignResult = {
  uploadUrl: string;
  key: string;
  publicUrl?: string;
  headers?: Record<string, string>;
};

/**
 * Uploads straight to R2 with a presigned URL (never through the Next.js server).
 * `presign` is a server action from the app that validates MIME + size and returns the URL.
 */
export function FileUploader({
  accept,
  maxBytes,
  presign,
  onUploaded,
  label = "Drop a file or click to upload",
  className,
}: {
  accept: string[];
  maxBytes: number;
  presign: (file: { name: string; type: string; size: number }) => Promise<PresignResult>;
  onUploaded: (result: PresignResult & { file: File }) => void;
  label?: string;
  className?: string;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [progress, setProgress] = React.useState<number | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [dragging, setDragging] = React.useState(false);

  const upload = async (file: File) => {
    setError(null);
    if (!accept.includes(file.type))
      return setError(`Unsupported file type: ${file.type || "unknown"}`);
    if (file.size > maxBytes)
      return setError(`File is larger than ${(maxBytes / 1024 / 1024).toFixed(0)} MB`);
    try {
      const signed = await presign({ name: file.name, type: file.type, size: file.size });
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", signed.uploadUrl);
        xhr.setRequestHeader("Content-Type", file.type);
        for (const [k, v] of Object.entries(signed.headers ?? {})) xhr.setRequestHeader(k, v);
        xhr.upload.onprogress = (e) =>
          e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
        xhr.onload = () =>
          xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`));
        xhr.onerror = () => reject(new Error("Network error during upload"));
        xhr.send(file);
      });
      onUploaded({ ...signed, file });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className={cn("grid gap-2", className)}>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files[0];
          if (f) void upload(f);
        }}
        className={cn(
          "text-muted-foreground hover:bg-accent/50 flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-8 text-sm transition-colors",
          dragging && "border-primary bg-accent",
        )}
      >
        <Upload className="size-5" aria-hidden />
        <span>{progress !== null ? `Uploading… ${progress}%` : label}</span>
        <span className="text-xs">
          {accept.map((a) => a.split("/")[1]).join(", ")} · max{" "}
          {(maxBytes / 1024 / 1024).toFixed(0)} MB
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={accept.join(",")}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
          e.target.value = "";
        }}
      />
      {error ? (
        <p role="alert" className="text-danger text-xs font-medium">
          {error}
        </p>
      ) : null}
    </div>
  );
}
