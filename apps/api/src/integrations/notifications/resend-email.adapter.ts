import type { WorkerBindings } from "../../bindings";
import {
  getNotificationFetch,
  type DecryptedOutboxNotification,
  type NotificationPort
} from "./port";

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export class ResendEmailAdapter implements NotificationPort {
  public readonly channel = "EMAIL" as const;
  private readonly apiKey: string | undefined;
  private readonly fromEmail: string;

  constructor(
    env: Pick<WorkerBindings, "RESEND_API_KEY" | "RESEND_FROM_EMAIL">
  ) {
    this.apiKey = env.RESEND_API_KEY;
    this.fromEmail =
      env.RESEND_FROM_EMAIL ??
      "Shri Gaajanmaa Silver <care@shrigaajanmaasilver.com>";
  }

  public async send(
    msg: DecryptedOutboxNotification,
    signal: AbortSignal
  ): Promise<void> {
    if (!this.apiKey) {
      return;
    }
    const httpFetch = getNotificationFetch();
    const subject =
      typeof msg.payload["subject"] === "string"
        ? msg.payload["subject"]
        : `Shri Gaajanmaa Silver: ${msg.templateCode}`;
    const customText =
      typeof msg.payload["text"] === "string" ? msg.payload["text"] : null;
    const customHtml =
      typeof msg.payload["html"] === "string" ? msg.payload["html"] : null;
    const payloadText = JSON.stringify(msg.payload);

    const res = await httpFetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        from: this.fromEmail,
        to: [msg.recipient],
        subject,
        text: customText ?? `${msg.templateCode}\n\n${payloadText}`,
        html:
          customHtml ??
          `<p>${escapeHtml(msg.templateCode)}</p><pre>${escapeHtml(payloadText)}</pre>`
      }),
      signal
    });

    if (!res.ok) {
      throw new Error(`Resend HTTP ${String(res.status)}`);
    }
  }
}
