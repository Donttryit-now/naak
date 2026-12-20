"use client";

import { useState, type ReactNode } from "react";

export function InfoBar({
  title,
  description,
  affects,
}: {
  title: string;
  description: ReactNode;
  affects?: string[];
}) {
  return (
    <div
      role="note"
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 12,
        padding: "13px 16px",
        borderRadius: 10,
        background: "#f4f4f5",
        border: "1px solid #e4e4e7",
        fontSize: 12.5,
        lineHeight: 1.5,
        color: "#27272a",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          flexShrink: 0,
          width: 20,
          height: 20,
          borderRadius: "50%",
          background: "#0b0c10",
          color: "#ffffff",
          fontSize: 11,
          fontWeight: 700,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          marginTop: 1,
        }}
      >
        i
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, color: "#0b0c10", marginBottom: 2 }}>
          {title}
        </div>
        <div style={{ color: "#52525b" }}>{description}</div>
        {affects && affects.length > 0 ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
            {affects.map((tag) => (
              <span
                key={tag}
                style={{
                  fontSize: 10.5,
                  fontWeight: 600,
                  letterSpacing: "0.03em",
                  padding: "2px 8px",
                  borderRadius: 999,
                  background: "#ffffff",
                  border: "1px solid #d4d4d8",
                  color: "#3f3f46",
                }}
              >
                Affects: {tag}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function InfoTip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);

  return (
    <span
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        marginLeft: 5,
        verticalAlign: "middle",
      }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={text}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onBlur={() => setOpen(false)}
        style={{
          width: 15,
          height: 15,
          borderRadius: "50%",
          border: "1px solid #a1a1aa",
          background: "#ffffff",
          color: "#52525b",
          fontSize: 10,
          fontWeight: 700,
          lineHeight: 1,
          padding: 0,
          cursor: "help",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        i
      </button>
      {open ? (
        <span
          role="tooltip"
          style={{
            position: "absolute",
            bottom: "calc(100% + 6px)",
            left: "50%",
            transform: "translateX(-50%)",
            width: 220,
            padding: "8px 10px",
            borderRadius: 6,
            background: "#0b0c10",
            color: "#f4f4f5",
            fontSize: 11,
            fontWeight: 400,
            lineHeight: 1.45,
            zIndex: 50,
            boxShadow: "0 8px 20px rgba(0,0,0,0.18)",
            pointerEvents: "none",
            textAlign: "left",
          }}
        >
          {text}
        </span>
      ) : null}
    </span>
  );
}
