import type { ReactNode } from "react";

export function DataTable({
  headers,
  rows,
  emptyText = "No records found.",
}: {
  headers: string[];
  rows: ReactNode[][];
  emptyText?: string;
}) {
  if (rows.length === 0) {
    return (
      <div
        className="admin-card"
        style={{
          padding: "32px 24px",
          color: "var(--admin-ink-subtle)",
          fontSize: 13,
          textAlign: "center",
        }}
      >
        {emptyText}
      </div>
    );
  }

  return (
    <div className="admin-card" style={{ overflowX: "auto" }}>
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: 13,
        }}
      >
        <thead>
          <tr
            style={{
              background: "var(--admin-surface-muted)",
              borderBottom: "1px solid var(--admin-border)",
            }}
          >
            {headers.map((h) => (
              <th
                key={h}
                style={{
                  textAlign: "left",
                  padding: "11px 16px",
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                  color: "var(--admin-ink-muted)",
                  whiteSpace: "nowrap",
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, idx) => (
            <tr
              key={idx}
              style={{
                borderBottom:
                  idx === rows.length - 1
                    ? "none"
                    : "1px solid var(--admin-border)",
              }}
            >
              {cells.map((cell, cIdx) => (
                <td
                  key={cIdx}
                  className="admin-tabular"
                  style={{
                    padding: "13px 16px",
                    verticalAlign: "middle",
                    color: "var(--admin-ink)",
                  }}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
