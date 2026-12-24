import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "@/lib/utils/errors";
import type { ApiResponse } from "@/types";

export function apiOk<T>(
  data: T,
  status = 200,
  meta?: Record<string, unknown>
): NextResponse<ApiResponse<T>> {
  return NextResponse.json(
    {
      success: true,
      data,
      error: null,
      ...(meta ? { meta } : {}),
    },
    { status }
  );
}

export function apiCreated<T>(
  data: T,
  meta?: Record<string, unknown>
): NextResponse<ApiResponse<T>> {
  return apiOk(data, 201, meta);
}

export function apiError(
  message: string,
  status = 500,
  code = "INTERNAL_ERROR",
  details?: Record<string, string[]>
): NextResponse<ApiResponse<null>> {
  return NextResponse.json(
    {
      success: false,
      data: null,
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
    },
    { status }
  );
}

function formatZodIssues(error: ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_root";
    if (!details[key]) {
      details[key] = [];
    }
    details[key].push(issue.message);
  }
  return details;
}

/**
 * Maps known domain, validation, and Mongoose errors into consistent,
 * non-leaky HTTP error responses.
 */
export function handleApiError(error: unknown): NextResponse<ApiResponse<null>> {
  if (error instanceof ZodError) {
    return apiError(
      "Input validation failed",
      400,
      "VALIDATION_ERROR",
      formatZodIssues(error)
    );
  }

  if (error instanceof AppError) {
    return apiError(error.message, error.statusCode, error.code, error.details);
  }

  if (typeof error === "object" && error !== null) {
    const maybeMongoose = error as {
      name?: string;
      code?: number;
      keyPattern?: Record<string, unknown>;
    };

    if (maybeMongoose.code === 11000) {
      return apiError(
        "A record with the same unique identifier already exists",
        409,
        "DUPLICATE_KEY"
      );
    }

    if (maybeMongoose.name === "ValidationError") {
      return apiError("Database schema validation failed", 400, "SCHEMA_VALIDATION_ERROR");
    }

    if (maybeMongoose.name === "CastError") {
      return apiError("Invalid identifier format", 400, "INVALID_IDENTIFIER");
    }
  }

  console.error("[API_ERROR]", error);
  return apiError("An unexpected server error occurred", 500, "INTERNAL_ERROR");
}
