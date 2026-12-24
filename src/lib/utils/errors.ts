/**
 * Structured application error hierarchy for service and API layers.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: Record<string, string[]>;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    options: {
      statusCode?: number;
      code?: string;
      details?: Record<string, string[]>;
      isOperational?: boolean;
      cause?: unknown;
    } = {}
  ) {
    super(message, { cause: options.cause });
    this.name = this.constructor.name;
    this.statusCode = options.statusCode ?? 500;
    this.code = options.code ?? "INTERNAL_ERROR";
    this.details = options.details;
    this.isOperational = options.isOperational ?? true;
  }
}

export class ValidationError extends AppError {
  constructor(message = "Validation failed", details?: Record<string, string[]>) {
    super(message, {
      statusCode: 400,
      code: "VALIDATION_ERROR",
      details,
    });
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication is required") {
    super(message, {
      statusCode: 401,
      code: "UNAUTHORIZED",
    });
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action") {
    super(message, {
      statusCode: 403,
      code: "FORBIDDEN",
    });
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Requested resource was not found") {
    super(message, {
      statusCode: 404,
      code: "NOT_FOUND",
    });
  }
}

export class ConflictError extends AppError {
  constructor(message = "Resource already exists or conflicts with current state") {
    super(message, {
      statusCode: 409,
      code: "CONFLICT",
    });
  }
}

export class ConfigurationError extends AppError {
  constructor(message = "Required server configuration is missing or invalid") {
    super(message, {
      statusCode: 503,
      code: "CONFIGURATION_ERROR",
    });
  }
}

export class StorageUploadError extends AppError {
  constructor(
    message = "File storage rejected the upload. Please verify storage configuration.",
    options: {
      statusCode?: number;
      code?: string;
      cause?: unknown;
    } = {}
  ) {
    super(message, {
      statusCode: options.statusCode ?? 502,
      code: options.code ?? "STORAGE_UPLOAD_FAILED",
      cause: options.cause,
    });
  }
}
