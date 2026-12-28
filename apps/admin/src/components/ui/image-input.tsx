"use client";

import { useRef, useState } from "react";
import { InfoTip } from "./info-bar";

export type AdminMediaUploadPurpose =
  | "PRODUCT_MEDIA"
  | "COLLECTION_HERO"
  | "HALLMARK_CERT"
  | "DISPATCH_PROOF"
  | "RETURN_UNBOXING";

const PRIVATE_PREFIXES = ["dispatch/", "hallmarks/", "returns/"];

export const ALLOWED_ADMIN_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

export const MAX_ADMIN_IMAGE_BYTES = 5 * 1024 * 1024;

function extensionForMime(mimeType: string): string {
  switch (mimeType) {
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/avif":
      return "avif";
    case "image/jpeg":
    default:
      return "jpg";
  }
}

export function normalizeImageFile(file: File, fallbackPrefix = "pasted-image"): File {
  const mime = file.type && ALLOWED_ADMIN_IMAGE_TYPES.has(file.type)
    ? file.type
    : "";
  const rawName = file.name?.trim();
  if (rawName && /\.(jpe?g|png|webp|avif)$/i.test(rawName)) {
    return file;
  }
  const ext = extensionForMime(mime || "image/png");
  return new File([file], `${fallbackPrefix}-${Date.now()}.${ext}`, {
    type: mime || file.type || "image/png",
  });
}

export function extractImageFilesFromClipboard(
  clipboardData: DataTransfer | null | undefined
): File[] {
  if (!clipboardData) return [];
  const files: File[] = [];

  if (clipboardData.items && clipboardData.items.length > 0) {
    for (const item of Array.from(clipboardData.items)) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const blob = item.getAsFile();
        if (blob) {
          files.push(normalizeImageFile(blob, "pasted-image"));
        }
      }
    }
  }

  if (files.length === 0 && clipboardData.files && clipboardData.files.length > 0) {
    for (const file of Array.from(clipboardData.files)) {
      if (file.type.startsWith("image/")) {
        files.push(normalizeImageFile(file, "pasted-image"));
      }
    }
  }

  return files;
}

export async function readImageFilesFromSystemClipboard(): Promise<File[]> {
  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard ||
    typeof navigator.clipboard.read !== "function"
  ) {
    throw new Error(
      "Direct clipboard button is not supported in this browser. Click the image box and press Ctrl+V (Cmd+V on Mac)."
    );
  }
  const items = await navigator.clipboard.read();
  const files: File[] = [];
  for (const item of items) {
    const matchedType = item.types.find((t) => ALLOWED_ADMIN_IMAGE_TYPES.has(t));
    const anyImageType = matchedType ?? item.types.find((t) => t.startsWith("image/"));
    if (!anyImageType) continue;
    const blob = await item.getType(anyImageType);
    const ext = extensionForMime(anyImageType);
    files.push(
      new File([blob], `pasted-image-${Date.now()}-${files.length + 1}.${ext}`, {
        type: anyImageType,
      })
    );
  }
  return files;
}

export async function uploadAdminImageFile(
  rawFile: File,
  purpose: AdminMediaUploadPurpose
): Promise<{ r2Key: string; mimeType: string }> {
  const file = normalizeImageFile(rawFile, "image");
  if (!ALLOWED_ADMIN_IMAGE_TYPES.has(file.type)) {
    throw new Error(
      `Unsupported image format (${file.type || "unknown"}). Paste or upload PNG, JPEG, WebP, or AVIF.`
    );
  }
  if (file.size < 1 || file.size > MAX_ADMIN_IMAGE_BYTES) {
    throw new Error("Image must be between 1 byte and 5 MB.");
  }

  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(
    `/admin/api/admin/media/upload?purpose=${encodeURIComponent(purpose)}`,
    {
      method: "POST",
      body: fd,
    }
  );
  const body = (await res.json()) as {
    r2Key?: string;
    mimeType?: string;
    error?: { message?: string };
  };
  if (!res.ok || !body.r2Key) {
    throw new Error(body.error?.message ?? "Upload failed.");
  }
  return {
    r2Key: body.r2Key,
    mimeType: body.mimeType ?? file.type,
  };
}

export function resolveAdminMediaPreviewUrl(src: unknown): string | null {
  if (typeof src !== "string") return null;
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  if (trimmed.startsWith("/")) {
    const sfBase =
      process.env.NEXT_PUBLIC_STOREFRONT_URL?.trim() ||
      (typeof window !== "undefined" && window.location.port === "3002"
        ? "http://localhost:3000"
        : "");
    return sfBase ? `${sfBase.replace(/\/+$/, "")}${trimmed}` : trimmed;
  }
  const normalized = trimmed.replace(/^\/+/, "");
  if (PRIVATE_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
    return null;
  }
  if (normalized.startsWith("products/") || normalized.startsWith("collections/")) {
    const mediaBase =
      process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim() || "/v1/media";
    return `${mediaBase.replace(/\/+$/, "")}/${normalized}`;
  }
  const mediaBase =
    process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim() || "/v1/media";
  return `${mediaBase.replace(/\/+$/, "")}/${normalized}`;
}

export interface ImageInputProps {
  label?: string;
  value: string;
  onChange: (val: string) => void;
  onUploaded?: (info: { r2Key: string; mimeType: string }) => void;
  purpose: AdminMediaUploadPurpose;
  placeholder?: string;
  compact?: boolean;
  tip?: string;
  disabled?: boolean;
  showPreview?: boolean;
}

export function ImageInput({
  label,
  value,
  onChange,
  onUploaded,
  purpose,
  placeholder = "Paste image (Ctrl+V), drop, or enter path",
  compact = false,
  tip,
  disabled = false,
  showPreview = true,
}: ImageInputProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uploadErr, setUploadErr] = useState("");
  const preview = showPreview ? resolveAdminMediaPreviewUrl(value) : null;
  const isPrivateKey =
    typeof value === "string" &&
    PRIVATE_PREFIXES.some((prefix) =>
      value.trim().replace(/^\/+/, "").startsWith(prefix)
    );

  async function handleFileChange(file: File) {
    setUploading(true);
    setUploadErr("");
    try {
      const uploaded = await uploadAdminImageFile(file, purpose);
      onChange(uploaded.r2Key);
      if (onUploaded) {
        onUploaded(uploaded);
      }
    } catch (err) {
      setUploadErr(
        err instanceof Error ? err.message : "Network error while uploading image."
      );
    } finally {
      setUploading(false);
    }
  }

  function handlePaste(e: React.ClipboardEvent) {
    if (disabled || uploading) return;
    const files = extractImageFilesFromClipboard(e.clipboardData);
    if (files.length === 0) return;
    e.preventDefault();
    void handleFileChange(files[0]!);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (disabled || uploading) return;
    const file = Array.from(e.dataTransfer.files).find((f) =>
      f.type.startsWith("image/")
    );
    if (file) {
      void handleFileChange(file);
    }
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: compact ? 4 : 6,
        borderRadius: 6,
        outline: dragging ? "2px dashed #0b0c10" : undefined,
        outlineOffset: dragging ? 4 : undefined,
      }}
      onPaste={handlePaste}
      onDragOver={(e) => {
        if (disabled || uploading) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      {label ? (
        <label
          style={{
            fontSize: compact ? 11.5 : 12,
            fontWeight: 500,
            color: compact ? "var(--admin-ink-muted)" : "var(--admin-ink)",
          }}
        >
          {label}
          {tip ? <InfoTip text={tip} /> : null}
        </label>
      ) : null}

      <div style={{ display: "flex", gap: compact ? 8 : 10, alignItems: "center" }}>
        {showPreview ? (
          preview ? (
            <img
              src={preview}
              alt="Preview"
              style={{
                width: compact ? 44 : 68,
                height: compact ? 44 : 52,
                objectFit: "cover",
                borderRadius: 6,
                border: "1px solid var(--admin-border)",
                background: "#f4f4f5",
                flexShrink: 0,
              }}
            />
          ) : isPrivateKey ? (
            <div
              title="Private R2 file (not publicly browsable)"
              style={{
                width: compact ? 44 : 68,
                height: compact ? 44 : 52,
                borderRadius: 6,
                border: "1px solid var(--admin-border)",
                background: "#f4f4f5",
                color: "var(--admin-ink-subtle)",
                fontSize: 10,
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                flexShrink: 0,
                padding: 2,
              }}
            >
              R2 File
            </div>
          ) : null
        ) : null}

        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            flexWrap: "wrap",
            gap: 6,
            alignItems: "center",
          }}
        >
          <input
            value={value}
            onChange={(e) => {
              setUploadErr("");
              onChange(e.target.value);
            }}
            placeholder={uploading ? "Uploading pasted image..." : placeholder}
            disabled={disabled || uploading}
            className="admin-input"
            style={{
              flex: "1 1 160px",
              minWidth: 120,
              height: compact ? 32 : undefined,
              fontSize: compact ? 12 : undefined,
            }}
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            disabled={disabled || uploading}
            style={{ display: "none" }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFileChange(file);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={disabled || uploading}
            className="admin-btn-outline"
            onClick={() => fileRef.current?.click()}
            style={{
              height: compact ? 32 : 36,
              padding: compact ? "0 10px" : "0 12px",
              fontSize: compact ? 11.5 : 12,
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            {uploading ? "Uploading..." : "Upload from Device"}
          </button>
          {value.trim().length > 0 && !disabled && !uploading ? (
            <button
              type="button"
              className="admin-btn-secondary"
              onClick={() => {
                setUploadErr("");
                onChange("");
              }}
              style={{
                height: compact ? 32 : 36,
                padding: compact ? "0 9px" : "0 10px",
                fontSize: compact ? 11.5 : 12,
                color: "var(--admin-danger-ink)",
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {uploadErr ? (
        <span role="alert" style={{ fontSize: 11.5, color: "var(--admin-danger-ink)" }}>
          {uploadErr}
        </span>
      ) : null}
    </div>
  );
}
