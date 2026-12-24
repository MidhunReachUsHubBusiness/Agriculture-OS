import { getEnv, isEmailConfigured } from "@/lib/env";

export interface OutboundEmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface ProviderDeliveryResult {
  provider: string;
  status: "sent" | "skipped" | "failed";
  externalMessageId?: string | null;
  error?: string | null;
}

export interface EmailProviderAdapter {
  readonly key: string;
  isConfigured(): boolean;
  send(message: OutboundEmailMessage): Promise<ProviderDeliveryResult>;
}

export class ResendEmailProvider implements EmailProviderAdapter {
  readonly key = "resend";

  isConfigured(): boolean {
    return getEnv().EMAIL_PROVIDER === "resend" && isEmailConfigured();
  }

  async send(message: OutboundEmailMessage): Promise<ProviderDeliveryResult> {
    if (!this.isConfigured()) {
      return {
        provider: this.key,
        status: "skipped",
        error: "Email provider credentials not configured in environment",
      };
    }

    const env = getEnv();
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.EMAIL_FROM,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
      });
      if (!response.ok) {
        const body = await response.text();
        return {
          provider: this.key,
          status: "failed",
          error: `Resend API error (${response.status}): ${body.slice(0, 200)}`,
        };
      }
      const data = (await response.json()) as { id?: string };
      return {
        provider: this.key,
        status: "sent",
        externalMessageId: data.id ?? null,
      };
    } catch (err) {
      return {
        provider: this.key,
        status: "failed",
        error: err instanceof Error ? err.message : "Email dispatch failed",
      };
    }
  }
}

export class DisabledEmailProvider implements EmailProviderAdapter {
  readonly key = "disabled";
  isConfigured(): boolean {
    return false;
  }
  async send(): Promise<ProviderDeliveryResult> {
    return {
      provider: this.key,
      status: "skipped",
      error: "EMAIL_PROVIDER is disabled",
    };
  }
}

export function resolveEmailProvider(): EmailProviderAdapter {
  const provider = getEnv().EMAIL_PROVIDER;
  if (provider === "resend") return new ResendEmailProvider();
  return new DisabledEmailProvider();
}
