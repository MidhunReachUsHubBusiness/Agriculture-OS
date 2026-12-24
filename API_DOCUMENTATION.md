# API Documentation

## Standard Response Envelope

All Next.js App Router API endpoints (`src/app/api/...`) return a consistent JSON contract (`src/lib/utils/api-response.ts`):

### Success Response
```json
{
  "success": true,
  "data": {},
  "error": null,
  "meta": {}
}
```

### Error Response
```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Input validation failed",
    "details": {
      "fieldName": ["Validation message"]
    }
  }
}
```

## Standard Error Codes

| HTTP Status | Code | Source |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` / `SCHEMA_VALIDATION_ERROR` / `INVALID_IDENTIFIER` | Zod validation, `ValidationError`, Mongoose validation/cast |
| `401` | `UNAUTHORIZED` | `UnauthorizedError` (missing or expired session) |
| `403` | `FORBIDDEN` | `ForbiddenError` (missing RBAC permission or cross-tenant access) |
| `404` | `NOT_FOUND` | `NotFoundError` |
| `409` | `CONFLICT` / `DUPLICATE_KEY` | `ConflictError` or Mongoose duplicate key (`11000`) |
| `503` | `CONFIGURATION_ERROR` | `ConfigurationError` (missing database or provider env) |
| `500` | `INTERNAL_ERROR` | Unhandled server errors (details logged server-side only) |

---

## Phase 0 Endpoints

### `GET /api/health`

Checks application runtime status, MongoDB Atlas configuration/connectivity, and storage configuration readiness without exposing credentials.

- **Authentication**: Public (Phase 0 diagnostic endpoint)
- **Responses**:
  - `200 OK`: Application running (`database.state` is `"connected"` or `"not_configured"`).
  - `503 Service Unavailable`: `MONGODB_URI` is configured but connectivity check failed.

Example response (`200 OK` when `MONGODB_URI` is unset):
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "application": {
      "name": "AgriCore ERP",
      "version": "0.1.0",
      "phase": "Phase 0 — Foundation",
      "environment": "development"
    },
    "database": {
      "configured": false,
      "connected": false,
      "latencyMs": null,
      "state": "not_configured"
    },
    "storage": {
      "configured": false
    },
    "timestamp": "2026-12-24T06:00:00.000Z"
  },
  "error": null
}
```
