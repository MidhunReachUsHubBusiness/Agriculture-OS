import { getEnv, isWhatsAppConfigured } from "@/lib/env";
import type { ProviderDeliveryResult } from "./email.provider";

export interface OutboundWhatsAppMessage {
  toPhone: string;
  body: string;
}

export interface WhatsAppProviderAdapter {
  readonly key: string;
  isConfigured(): boolean;
  send(message: OutboundWhatsAppMessage): Promise<ProviderDeliveryResult>;
}

export class MetaCloudWhatsAppProvider implements WhatsAppProviderAdapter {
  readonly key = "meta_cloud";

  isConfigured(): boolean {
    return isWhatsAppConfigured();
  }

  async send(message: OutboundWhatsAppMessage): Promise<ProviderDeliveryResult> {
    if (!this.isConfigured()) {
      return {
        provider: this.key,
        status: "skipped",
        error: "WhatsApp Business API credentials not configured in environment",
      };
    }

    const env = getEnv();
    try {
      const response = await fetch(
        `https://graph.facebook.com/v20.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: message.toPhone,
            type: "text",
            text: { body: message.body },
          }),
        }
      );
      if (!response.ok) {
        const body = await response.text();
        return {
          provider: this.key,
          status: "failed",
          error: `WhatsApp API error (${response.status}): ${body.slice(0, 200)}`,
        };
      }
      const data = (await response.json()) as {
        messages?: Array<{ id?: string }>;
      };
      return {
        provider: this.key,
        status: "sent",
        externalMessageId: data.messages?.[0]?.id ?? null,
      };
    } catch (err) {
      return {
        provider: this.key,
        status: "failed",
        error: err instanceof Error ? err.message : "WhatsApp dispatch failed",
      };
    }
  }
}

export class DisabledWhatsAppProvider implements WhatsAppProviderAdapter {
  readonly key = "disabled";
  isConfigured(): boolean {
    return false;
  }
  async send(): Promise<ProviderDeliveryResult> {
    return {
      provider: this.key,
      status: "skipped",
      error: "WHATSAPP_PROVIDER is disabled",
    };
  }
}

export function resolveWhatsAppProvider(): WhatsAppProviderAdapter {
  if (getEnv().WHATSAPP_PROVIDER === "meta_cloud") {
    return new MetaCloudWhatsAppProvider();
  }
  return new DisabledWhatsAppProvider();
}
