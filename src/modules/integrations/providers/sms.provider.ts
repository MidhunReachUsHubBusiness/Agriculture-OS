import { getEnv, isSmsConfigured } from "@/lib/env";
import type { ProviderDeliveryResult } from "./email.provider";

export interface OutboundSmsMessage {
  toPhone: string;
  body: string;
}

export interface SmsProviderAdapter {
  readonly key: string;
  isConfigured(): boolean;
  send(message: OutboundSmsMessage): Promise<ProviderDeliveryResult>;
}

export class TwilioSmsProvider implements SmsProviderAdapter {
  readonly key = "twilio";

  isConfigured(): boolean {
    return isSmsConfigured();
  }

  async send(message: OutboundSmsMessage): Promise<ProviderDeliveryResult> {
    if (!this.isConfigured()) {
      return {
        provider: this.key,
        status: "skipped",
        error: "SMS provider credentials not configured in environment",
      };
    }

    const env = getEnv();
    try {
      const authHeader = Buffer.from(
        `${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`
      ).toString("base64");
      const form = new URLSearchParams({
        To: message.toPhone,
        From: env.TWILIO_FROM_NUMBER ?? "",
        Body: message.body,
      });
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${authHeader}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: form.toString(),
        }
      );
      if (!response.ok) {
        const body = await response.text();
        return {
          provider: this.key,
          status: "failed",
          error: `Twilio API error (${response.status}): ${body.slice(0, 200)}`,
        };
      }
      const data = (await response.json()) as { sid?: string };
      return {
        provider: this.key,
        status: "sent",
        externalMessageId: data.sid ?? null,
      };
    } catch (err) {
      return {
        provider: this.key,
        status: "failed",
        error: err instanceof Error ? err.message : "SMS dispatch failed",
      };
    }
  }
}

export class DisabledSmsProvider implements SmsProviderAdapter {
  readonly key = "disabled";
  isConfigured(): boolean {
    return false;
  }
  async send(): Promise<ProviderDeliveryResult> {
    return {
      provider: this.key,
      status: "skipped",
      error: "SMS_PROVIDER is disabled",
    };
  }
}

export function resolveSmsProvider(): SmsProviderAdapter {
  if (getEnv().SMS_PROVIDER === "twilio") return new TwilioSmsProvider();
  return new DisabledSmsProvider();
}
