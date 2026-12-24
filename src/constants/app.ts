export const APP_CONFIG = {
  name: process.env.NEXT_PUBLIC_APP_NAME || "AgriCore ERP",
  shortName: "AgriCore",
  tagline: "Enterprise Multi-Tenant Agriculture Operations Platform",
  version: "0.7.0",
  phase: "Phase 6 — Employee, Labour & Machinery Management",
  defaultPageSize: 20,
  maxPageSize: 100,
  maxUploadBytes: 10 * 1024 * 1024, // 10 MB
  allowedUploadMimeTypes: [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "text/csv",
  ],
} as const;
