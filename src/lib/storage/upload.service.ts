import crypto from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getEnv, isStorageConfigured } from "@/lib/env";
import { ConfigurationError, ValidationError } from "@/lib/utils/errors";

const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_LOGO_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function detectImageMimeFromMagicBytes(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "image/png";
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

export interface ValidatedUploadFile {
  buffer: Buffer;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  extension: "jpg" | "png" | "webp";
  size: number;
}

export function validateOrganizationLogoFile(
  buffer: Buffer,
  declaredMimeType: string
): ValidatedUploadFile {
  if (buffer.length === 0) {
    throw new ValidationError("Uploaded file is empty");
  }
  if (buffer.length > MAX_LOGO_BYTES) {
    throw new ValidationError("Organization logo must be 2 MB or smaller");
  }
  if (!ALLOWED_LOGO_MIME_TYPES.has(declaredMimeType)) {
    throw new ValidationError("Only JPEG, PNG, and WEBP images are supported");
  }

  const detectedMime = detectImageMimeFromMagicBytes(buffer);
  if (!detectedMime || detectedMime !== declaredMimeType) {
    throw new ValidationError(
      "Uploaded file signature does not match the declared image format"
    );
  }

  const extensionMap: Record<string, "jpg" | "png" | "webp"> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };

  return {
    buffer,
    mimeType: detectedMime as ValidatedUploadFile["mimeType"],
    extension: extensionMap[detectedMime],
    size: buffer.length,
  };
}

export interface UploadedLogoResult {
  url: string;
  key: string;
  provider: "s3" | "cloudinary";
}

export async function uploadOrganizationLogo(
  organizationId: string,
  file: ValidatedUploadFile
): Promise<UploadedLogoResult> {
  if (!isStorageConfigured()) {
    throw new ConfigurationError(
      "Object storage is not configured. Add S3 or Cloudinary credentials in .env.local or supply an external HTTPS logo URL."
    );
  }

  const env = getEnv();
  const objectKey = `organizations/${organizationId}/logo-${crypto.randomUUID()}.${file.extension}`;

  if (env.STORAGE_PROVIDER === "cloudinary") {
    const cloudName = env.CLOUDINARY_CLOUD_NAME!;
    const apiKey = env.CLOUDINARY_API_KEY!;
    const apiSecret = env.CLOUDINARY_API_SECRET!;
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `agricore/organizations/${organizationId}`;

    const signaturePayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto
      .createHash("sha1")
      .update(signaturePayload)
      .digest("hex");

    const formData = new FormData();
    formData.append(
      "file",
      new Blob([new Uint8Array(file.buffer)], { type: file.mimeType }),
      `logo.${file.extension}`
    );
    formData.append("api_key", apiKey);
    formData.append("timestamp", String(timestamp));
    formData.append("folder", folder);
    formData.append("signature", signature);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      {
        method: "POST",
        body: formData,
      }
    );

    if (!response.ok) {
      throw new Error(`Cloudinary upload failed with HTTP ${response.status}`);
    }

    const result = (await response.json()) as {
      secure_url: string;
      public_id: string;
    };

    return {
      url: result.secure_url,
      key: result.public_id,
      provider: "cloudinary",
    };
  }

  // S3-compatible upload (AWS S3 / Cloudflare R2 / MinIO)
  const client = new S3Client({
    region: env.S3_REGION ?? "us-east-1",
    ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT, forcePathStyle: true } : {}),
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID!,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
    },
  });

  await client.send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET!,
      Key: objectKey,
      Body: file.buffer,
      ContentType: file.mimeType,
    })
  );

  const publicUrl = env.S3_ENDPOINT
    ? `${env.S3_ENDPOINT.replace(/\/$/, "")}/${env.S3_BUCKET}/${objectKey}`
    : `https://${env.S3_BUCKET}.s3.${env.S3_REGION ?? "us-east-1"}.amazonaws.com/${objectKey}`;

  return {
    url: publicUrl,
    key: objectKey,
    provider: "s3",
  };
}
