import crypto from "node:crypto";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { v2 as cloudinary } from "cloudinary";
import { getEnv, isStorageConfigured } from "@/lib/env";
import {
  ConfigurationError,
  ForbiddenError,
  StorageUploadError,
  ValidationError,
} from "@/lib/utils/errors";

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

function configureCloudinaryClient() {
  const env = getEnv();
  if (
    !env.CLOUDINARY_CLOUD_NAME ||
    !env.CLOUDINARY_API_KEY ||
    !env.CLOUDINARY_API_SECRET
  ) {
    throw new ConfigurationError(
      "Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are not configured."
    );
  }
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    apiSecret: env.CLOUDINARY_API_SECRET,
  };
}

function getS3Client() {
  const env = getEnv();
  return new S3Client({
    region: env.S3_REGION ?? "us-east-1",
    ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT, forcePathStyle: true } : {}),
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID!,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
    },
  });
}

function sanitizeFolderSegment(subFolder: string): string {
  const cleaned = subFolder
    .replace(/\.\./g, "")
    .replace(/[^a-zA-Z0-9/_-]/g, "")
    .replace(/^\/+|\/+$/g, "");
  return cleaned || "general";
}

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

const EXTENSION_MAP: Record<
  ValidatedUploadFile["mimeType"],
  ValidatedUploadFile["extension"]
> = {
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
  resourceType?: "image" | "raw";
}

/**
 * Generates server-signed parameters for direct client uploads to Cloudinary.
 * Never exposes CLOUDINARY_API_SECRET to the browser.
 */
export function createSignedCloudinaryUploadParams(
  organizationId: string,
  subFolder: string,
  resourceType: "image" | "raw" = "image"
): {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
  resourceType: "image" | "raw";
  allowedFormats: string[];
} {
  const { cloudName, apiKey, apiSecret } = configureCloudinaryClient();
  const safeFolder = sanitizeFolderSegment(subFolder);
  const folder = `agricore/organizations/${organizationId}/${safeFolder}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const allowedFormats =
    resourceType === "raw" ? ["pdf"] : ["jpg", "jpeg", "png", "webp"];

  const paramsToSign = {
    allowed_formats: allowedFormats.join(","),
    folder,
    timestamp,
  };
  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  return {
    cloudName,
    apiKey,
    timestamp,
    folder,
    signature,
    resourceType,
    allowedFormats,
  };
}

/**
 * Injects responsive Cloudinary optimization transforms (f_auto, q_auto, width cap)
 * for image URLs hosted on res.cloudinary.com. Returns non-Cloudinary URLs unchanged.
 */
export function getOptimizedCloudinaryUrl(
  url: string | null | undefined,
  options?: { width?: number; height?: number; crop?: "limit" | "fill" }
): string {
  if (!url) return "";
  if (!url.includes("res.cloudinary.com") || !url.includes("/image/upload/")) {
    return url;
  }
  const parts = ["f_auto", "q_auto"];
  if (options?.width) parts.push(`w_${Math.round(options.width)}`);
  if (options?.height) parts.push(`h_${Math.round(options.height)}`);
  if (options?.crop) parts.push(`c_${options.crop}`);
  const transform = parts.join(",");
  return url.replace("/image/upload/", `/image/upload/${transform}/`);
}

export async function uploadTenantAsset(
  organizationId: string,
  subFolder: string,
  file: ValidatedUploadFile
): Promise<UploadedAssetResult> {
  if (!isStorageConfigured()) {
    throw new ConfigurationError(
      "Object storage is not configured. Add Cloudinary credentials (or S3 credentials) to .env before uploading files."
    );
  }

  const env = getEnv();
  const safeFolder = sanitizeFolderSegment(subFolder);
  const uniqueName = crypto.randomUUID();
  const objectKey = `organizations/${organizationId}/${safeFolder}/${uniqueName}.${file.extension}`;

  if (env.STORAGE_PROVIDER === "cloudinary") {
    configureCloudinaryClient();
    const folder = `agricore/organizations/${organizationId}/${safeFolder}`;
    const resourceType: "image" | "raw" =
      file.mimeType === "application/pdf" ? "raw" : "image";
    const dataUri = `data:${file.mimeType};base64,${file.buffer.toString("base64")}`;

    const uploadOptions = {
      folder,
      public_id: uniqueName,
      resource_type: resourceType,
      overwrite: false,
      ...(resourceType === "image"
        ? { allowed_formats: ["jpg", "jpeg", "png", "webp"] }
        : { allowed_formats: ["pdf"] }),
    };

    const runUpload = async (attempt: number) => {
      try {
        return await cloudinary.uploader.upload(dataUri, uploadOptions);
      } catch (error) {
        const errObj = error as
          | { message?: string; http_code?: number; name?: string; code?: string }
          | undefined;
        const msg = errObj?.message ?? "";
        const isTransient =
          attempt === 0 &&
          !errObj?.http_code &&
          /ECONNRESET|ETIMEDOUT|EPIPE|socket hang up/i.test(msg);

        if (isTransient) {
          return runUpload(attempt + 1);
        }

        const httpCode = errObj?.http_code;
        const rawMessage = msg || "Unknown Cloudinary error";

        // Structured server log — never logs API key, secret, or signature
        console.error("[STORAGE_UPLOAD_ERROR]", {
          provider: "cloudinary",
          operation: "upload",
          organizationId,
          resourceType,
          httpCode: httpCode ?? null,
          errorName: errObj?.name ?? null,
          message: rawMessage,
        });

        if (httpCode === 401) {
          throw new StorageUploadError(
            "Cloudinary authentication failed. Please verify the API credentials.",
            {
              statusCode: 502,
              code: "CLOUDINARY_AUTH_FAILED",
              cause: error,
            }
          );
        }

        if (httpCode === 403) {
          throw new StorageUploadError(
            "Cloudinary rejected the upload due to missing permissions. Please verify the API key has upload/create permissions in the Cloudinary dashboard.",
            {
              statusCode: 403,
              code: "CLOUDINARY_PERMISSION_DENIED",
              cause: error,
            }
          );
        }

        if (isTransient || /ECONNRESET|ETIMEDOUT|EPIPE|socket hang up/i.test(rawMessage)) {
          throw new StorageUploadError(
            "Network connection to Cloudinary was reset. Please retry the upload.",
            {
              statusCode: 503,
              code: "CLOUDINARY_NETWORK_ERROR",
              cause: error,
            }
          );
        }

        throw new StorageUploadError(
          "Cloudinary rejected the upload. Please verify the storage configuration.",
          {
            statusCode: 502,
            code: "CLOUDINARY_UPLOAD_FAILED",
            cause: error,
          }
        );
      }
    };

    const uploadResult = await runUpload(0);
    if (!uploadResult?.secure_url || !uploadResult?.public_id) {
      throw new StorageUploadError(
        "Cloudinary upload did not return a valid asset URL.",
        {
          statusCode: 502,
          code: "CLOUDINARY_UPLOAD_FAILED",
        }
      );
    }

    return {
      url: uploadResult.secure_url,
      key: uploadResult.public_id,
      provider: "cloudinary",
      mimeType: file.mimeType,
      sizeBytes: file.size,
      resourceType,
    };
  }

  const client = getS3Client();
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
    resourceType: file.mimeType === "application/pdf" ? "raw" : "image",
  };
}

/**
 * Deletes an uploaded asset strictly enforcing organization-level folder ownership.
 * Refuses to delete assets whose key/public_id does not belong to `organizationId`.
 */
export async function deleteTenantAsset(
  organizationId: string,
  assetKey: string | null | undefined,
  provider: "s3" | "cloudinary" | "external" | null | undefined,
  resourceType: "image" | "raw" = "image"
): Promise<{ deleted: boolean }> {
  if (!assetKey || !provider || provider === "external") {
    return { deleted: false };
  }

  const expectedPrefixCloudinary = `agricore/organizations/${organizationId}/`;
  const expectedPrefixS3 = `organizations/${organizationId}/`;

  if (provider === "cloudinary") {
    if (!assetKey.startsWith(expectedPrefixCloudinary)) {
      throw new ForbiddenError(
        "Cannot delete a Cloudinary asset belonging to another organization"
      );
    }
    if (!isStorageConfigured()) {
      return { deleted: false };
    }
    configureCloudinaryClient();
    const res = await cloudinary.uploader.destroy(assetKey, {
      resource_type: resourceType,
      invalidate: true,
    });
    return { deleted: res?.result === "ok" || res?.result === "not found" };
  }

  if (!assetKey.startsWith(expectedPrefixS3)) {
    throw new ForbiddenError(
      "Cannot delete a storage asset belonging to another organization"
    );
  }
  if (!isStorageConfigured()) {
    return { deleted: false };
  }
  const env = getEnv();
  const client = getS3Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: env.S3_BUCKET!,
      Key: assetKey,
    })
  );
  return { deleted: true };
}

export async function uploadOrganizationLogo(
  organizationId: string,
  file: ValidatedUploadFile
): Promise<UploadedAssetResult> {
  return uploadTenantAsset(organizationId, "branding", file);
}
