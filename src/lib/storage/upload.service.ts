import crypto from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getEnv, isStorageConfigured } from "@/lib/env";
import { ConfigurationError, ValidationError } from "@/lib/utils/errors";

const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_LAND_ASSET_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_LOGO_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const ALLOWED_LAND_ASSET_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

function detectMimeFromMagicBytes(buffer: Buffer): string | null {
  if (buffer.length < 5) return null;

  // PDF: %PDF-
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return "application/pdf";
  }

  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47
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
  mimeType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
  extension: "jpg" | "png" | "webp" | "pdf";
  size: number;
}

const EXTENSION_MAP: Record<ValidatedUploadFile["mimeType"], ValidatedUploadFile["extension"]> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

function validateBufferUpload(
  buffer: Buffer,
  declaredMimeType: string,
  allowedMimeTypes: Set<string>,
  maxBytes: number,
  maxLabel: string
): ValidatedUploadFile {
  if (buffer.length === 0) {
    throw new ValidationError("Uploaded file is empty");
  }
  if (buffer.length > maxBytes) {
    throw new ValidationError(`Uploaded file must be ${maxLabel} or smaller`);
  }
  if (!allowedMimeTypes.has(declaredMimeType)) {
    throw new ValidationError("Unsupported file type");
  }

  const detectedMime = detectMimeFromMagicBytes(buffer);
  if (!detectedMime || detectedMime !== declaredMimeType) {
    throw new ValidationError(
      "Uploaded file signature does not match the declared file format"
    );
  }

  const mimeType = detectedMime as ValidatedUploadFile["mimeType"];
  return {
    buffer,
    mimeType,
    extension: EXTENSION_MAP[mimeType],
    size: buffer.length,
  };
}

export function validateOrganizationLogoFile(
  buffer: Buffer,
  declaredMimeType: string
): ValidatedUploadFile {
  return validateBufferUpload(
    buffer,
    declaredMimeType,
    ALLOWED_LOGO_MIME_TYPES,
    MAX_LOGO_BYTES,
    "2 MB"
  );
}

export function validateLandAssetFile(
  buffer: Buffer,
  declaredMimeType: string
): ValidatedUploadFile {
  return validateBufferUpload(
    buffer,
    declaredMimeType,
    ALLOWED_LAND_ASSET_MIME_TYPES,
    MAX_LAND_ASSET_BYTES,
    "10 MB"
  );
}

export function validateTaskAttachmentFile(
  buffer: Buffer,
  declaredMimeType: string
): ValidatedUploadFile {
  return validateBufferUpload(
    buffer,
    declaredMimeType,
    ALLOWED_LAND_ASSET_MIME_TYPES,
    MAX_LAND_ASSET_BYTES,
    "10 MB"
  );
}

export function validateEmployeeDocumentFile(
  buffer: Buffer,
  declaredMimeType: string
): ValidatedUploadFile {
  return validateBufferUpload(
    buffer,
    declaredMimeType,
    ALLOWED_LAND_ASSET_MIME_TYPES,
    MAX_LAND_ASSET_BYTES,
    "10 MB"
  );
}

export interface UploadedAssetResult {
  url: string;
  key: string;
  provider: "s3" | "cloudinary";
  mimeType: ValidatedUploadFile["mimeType"];
  sizeBytes: number;
}

export async function uploadTenantAsset(
  organizationId: string,
  subFolder: string,
  file: ValidatedUploadFile
): Promise<UploadedAssetResult> {
  if (!isStorageConfigured()) {
    throw new ConfigurationError(
      "Object storage is not configured. Add S3 or Cloudinary credentials in .env.local or provide an external HTTPS URL."
    );
  }

  const env = getEnv();
  const safeFolder = subFolder.replace(/[^a-zA-Z0-9/_-]/g, "");
  const objectKey = `organizations/${organizationId}/${safeFolder}/${crypto.randomUUID()}.${file.extension}`;

  if (env.STORAGE_PROVIDER === "cloudinary") {
    const cloudName = env.CLOUDINARY_CLOUD_NAME!;
    const apiKey = env.CLOUDINARY_API_KEY!;
    const apiSecret = env.CLOUDINARY_API_SECRET!;
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `agricore/organizations/${organizationId}/${safeFolder}`;

    const signaturePayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto
      .createHash("sha1")
      .update(signaturePayload)
      .digest("hex");

    const formData = new FormData();
    formData.append(
      "file",
      new Blob([new Uint8Array(file.buffer)], { type: file.mimeType }),
      `upload.${file.extension}`
    );
    formData.append("api_key", apiKey);
    formData.append("timestamp", String(timestamp));
    formData.append("folder", folder);
    formData.append("signature", signature);

    const resourceType =
      file.mimeType === "application/pdf" ? "raw" : "image";

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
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
      mimeType: file.mimeType,
      sizeBytes: file.size,
    };
  }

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
    mimeType: file.mimeType,
    sizeBytes: file.size,
  };
}

export async function uploadOrganizationLogo(
  organizationId: string,
  file: ValidatedUploadFile
): Promise<UploadedAssetResult> {
  return uploadTenantAsset(organizationId, "branding", file);
}
