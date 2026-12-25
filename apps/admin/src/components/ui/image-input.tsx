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
  placeholder = "/images/... or paste URL / upload file",
  compact = false,
  tip,
  disabled = false,
  showPreview = true,
}: ImageInputProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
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
        setUploadErr(body.error?.message ?? "Upload failed.");
        return;
      }
      onChange(body.r2Key);
      if (onUploaded) {
        onUploaded({
          r2Key: body.r2Key,
          mimeType: body.mimeType ?? file.type,
        });
      }
    } catch {
      setUploadErr("Network error while uploading image.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: compact ? 4 : 6 }}>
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
            placeholder={placeholder}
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
