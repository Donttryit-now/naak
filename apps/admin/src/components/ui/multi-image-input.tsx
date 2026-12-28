"use client";

import { useRef, useState } from "react";
import {
  extractImageFilesFromClipboard,
  readImageFilesFromSystemClipboard,
  resolveAdminMediaPreviewUrl,
  uploadAdminImageFile,
  type AdminMediaUploadPurpose,
} from "./image-input";
import { InfoTip } from "./info-bar";

export interface UploadedImageItem {
  r2Key: string;
  mimeType: string;
}

export interface MultiImageInputProps {
  label?: string;
  tip?: string;
  items: UploadedImageItem[];
  onUploadFiles: (files: File[]) => Promise<void>;
  onRemove?: (index: number) => void;
  onSetPrimary?: (index: number) => void;
  onMove?: (fromIndex: number, toIndex: number) => void;
  uploading?: boolean;
  uploadingCount?: number;
  maxImages?: number;
  disabled?: boolean;
  error?: string;
  showGrid?: boolean;
}

export function MultiImageInput({
  label = "Product Images",
  tip,
  items,
  onUploadFiles,
  onRemove,
  onSetPrimary,
  onMove,
  uploading = false,
  uploadingCount = 0,
  maxImages = 16,
  disabled = false,
  error = "",
  showGrid = true,
}: MultiImageInputProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [focused, setFocused] = useState(false);
  const [localErr, setLocalErr] = useState("");

  const remaining = Math.max(0, maxImages - items.length);
  const isFull = remaining === 0;
  const isBlocked = disabled || uploading || isFull;
  const displayedErr = error || localErr;

  async function dispatchFiles(rawFiles: File[]) {
    setLocalErr("");
    if (rawFiles.length === 0) return;
    if (isFull) {
      setLocalErr(`Maximum of ${maxImages} images reached.`);
      return;
    }
    const slice = rawFiles.slice(0, remaining);
    if (rawFiles.length > remaining) {
      setLocalErr(
        `Only ${remaining} more image${remaining === 1 ? "" : "s"} can be added (max ${maxImages}).`
      );
    }
    await onUploadFiles(slice);
  }

  function handlePaste(e: React.ClipboardEvent) {
    if (isBlocked) return;
    const files = extractImageFilesFromClipboard(e.clipboardData);
    if (files.length === 0) return;
    e.preventDefault();
    e.stopPropagation();
    void dispatchFiles(files);
  }

  async function handleClipboardButtonClick() {
    if (isBlocked) return;
    setLocalErr("");
    try {
      const files = await readImageFilesFromSystemClipboard();
      if (files.length === 0) {
        setLocalErr(
          "No image found in your clipboard. Copy an image or take a screenshot (Win+Shift+S), then paste."
        );
        return;
      }
      await dispatchFiles(files);
    } catch (err) {
      setLocalErr(
        err instanceof Error
          ? err.message
          : "Click the box below and press Ctrl+V (Cmd+V on Mac) to paste your image."
      );
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (isBlocked) return;
    const files = Array.from(e.dataTransfer.files).filter((f) =>
      f.type.startsWith("image/")
    );
    if (files.length === 0) {
      setLocalErr("Drop PNG, JPEG, WebP, or AVIF image files.");
      return;
    }
    void dispatchFiles(files);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 500, color: "var(--admin-ink)" }}>
          {label} ({items.length}/{maxImages})
          {tip ? <InfoTip text={tip} /> : null}
        </span>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button
            type="button"
            disabled={isBlocked}
            className="admin-btn-outline"
            style={{ height: 30, padding: "0 10px", fontSize: 11.5 }}
            onClick={() => void handleClipboardButtonClick()}
          >
            {uploading ? "Uploading..." : "Paste Image"}
          </button>
          <button
            type="button"
            disabled={isBlocked}
            className="admin-btn-outline"
            style={{ height: 30, padding: "0 10px", fontSize: 11.5 }}
            onClick={() => fileRef.current?.click()}
          >
            {items.length > 0 ? "+ Add More Images" : "Upload Images"}
          </button>
        </div>
      </div>

      {/* Direct Paste / Drop Zone */}
      <div
        tabIndex={0}
        role="button"
        aria-label="Paste image directly with Ctrl+V, drag and drop images, or press Enter to choose files"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onPaste={handlePaste}
        onDragOver={(e) => {
          if (isBlocked) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !isBlocked) {
            e.preventDefault();
            fileRef.current?.click();
          }
        }}
        onClick={(e) => {
          // Focus the box so Ctrl+V works immediately right after clicking.
          (e.currentTarget as HTMLDivElement).focus();
        }}
        style={{
          padding: "16px 14px",
          borderRadius: 8,
          border: `1.5px dashed ${
            dragging || focused ? "#0b0c10" : "var(--admin-border)"
          }`,
          background: dragging
            ? "#f4f4f5"
            : focused
              ? "#fafafa"
              : "#fcfcfd",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          gap: 4,
          cursor: isBlocked ? "not-allowed" : "pointer",
          outline: "none",
          transition: "border-color 120ms ease, background-color 120ms ease",
        }}
      >
        <input
          ref={fileRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/avif"
          disabled={isBlocked}
          style={{ display: "none" }}
          onChange={(e) => {
            const files = e.target.files ? Array.from(e.target.files) : [];
            if (files.length > 0) void dispatchFiles(files);
            e.target.value = "";
          }}
        />
        <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--admin-ink)" }}>
          {uploading
            ? `Uploading ${uploadingCount || 1} image${(uploadingCount || 1) === 1 ? "" : "s"} to R2...`
            : isFull
              ? `Maximum ${maxImages} photos attached`
              : "Click here & press Ctrl+V (Cmd+V) to paste an image directly"}
        </div>
        <div style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
          Works with screenshots (Win+Shift+S), right-click &ldquo;Copy image&rdquo;, drag &amp; drop, or file upload · PNG, JPG, WebP, AVIF (max 5 MB each)
        </div>
      </div>

      {displayedErr ? (
        <span
          role="alert"
          style={{ fontSize: 11.5, color: "var(--admin-danger-ink)" }}
        >
          {displayedErr}
        </span>
      ) : null}

      {/* Gallery Thumbnails */}
      {showGrid && items.length > 0 ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(175px, 1fr))",
            gap: 10,
          }}
        >
          {items.map((item, idx) => {
            const preview = resolveAdminMediaPreviewUrl(item.r2Key);
            const isPrimary = idx === 0;
            return (
              <div
                key={`${item.r2Key}-${idx}`}
                style={{
                  border: `1px solid ${isPrimary ? "#0b0c10" : "var(--admin-border)"}`,
                  borderRadius: 8,
                  padding: 8,
                  background: "#fff",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  {preview ? (
                    <img
                      src={preview}
                      alt={isPrimary ? "Primary product image" : `Product image ${idx + 1}`}
                      style={{
                        width: 52,
                        height: 52,
                        objectFit: "cover",
                        borderRadius: 6,
                        border: "1px solid var(--admin-border)",
                        background: "#f4f4f5",
                        flexShrink: 0,
                      }}
                    />
                  ) : null}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    {isPrimary ? (
                      <span className="admin-badge admin-badge-ok">PRIMARY</span>
                    ) : (
                      <span className="admin-badge">Photo #{idx + 1}</span>
                    )}
                    <div
                      title={item.r2Key}
                      style={{
                        fontSize: 10.5,
                        color: "var(--admin-ink-subtle)",
                        marginTop: 4,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {item.r2Key}
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                  {onMove && items.length > 1 ? (
                    <>
                      <button
                        type="button"
                        disabled={disabled || uploading || idx === 0}
                        className="admin-btn-outline"
                        title="Move left"
                        style={{ height: 26, padding: "0 7px", fontSize: 11 }}
                        onClick={() => onMove(idx, idx - 1)}
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        disabled={disabled || uploading || idx === items.length - 1}
                        className="admin-btn-outline"
                        title="Move right"
                        style={{ height: 26, padding: "0 7px", fontSize: 11 }}
                        onClick={() => onMove(idx, idx + 1)}
                      >
                        →
                      </button>
                    </>
                  ) : null}
                  {onSetPrimary && !isPrimary ? (
                    <button
                      type="button"
                      disabled={disabled || uploading}
                      className="admin-btn-outline"
                      style={{ height: 26, padding: "0 7px", fontSize: 11, flex: 1 }}
                      onClick={() => onSetPrimary(idx)}
                    >
                      Set Primary
                    </button>
                  ) : null}
                  {onRemove ? (
                    <button
                      type="button"
                      disabled={disabled || uploading}
                      className="admin-btn-outline"
                      style={{
                        height: 26,
                        padding: "0 7px",
                        fontSize: 11,
                        color: "var(--admin-danger-ink)",
                      }}
                      onClick={() => onRemove(idx)}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Convenience helper to batch-upload multiple files to R2 using a shared error collector.
 */
export async function uploadMultipleAdminImages(
  files: File[],
  purpose: AdminMediaUploadPurpose
): Promise<{ uploaded: UploadedImageItem[]; errors: string[] }> {
  const uploaded: UploadedImageItem[] = [];
  const errors: string[] = [];
  for (const file of files) {
    try {
      const res = await uploadAdminImageFile(file, purpose);
      uploaded.push(res);
    } catch (err) {
      errors.push(
        err instanceof Error ? err.message : `Failed to upload ${file.name || "image"}.`
      );
    }
  }
  return { uploaded, errors };
}
