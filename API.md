# CuraEngine API Reference

This document provides a detailed specification for the CuraEngine API endpoints.

## Base URL
The default base URL is `http://localhost:3000`.

---

## Health Check

### `GET /health`
Returns the status of the API and the underlying CuraEngine.

**Response (200 OK):**
```json
{
  "status": "ok",
  "timestamp": "2026-04-16T09:28:38.000Z",
  "uptime": 123.456,
  "system": {
    "platform": "linux",
    "arch": "x64",
    "loadAvg": [0.1, 0.5, 0.8],
    "freeMemMB": "4096.0"
  },
  "engine": {
    "status": "available",
    "version": "Cura_SteamEngine version 5.12.1",
    "path": "/home/abhi/curaApi/cura-engine-wrapper.sh"
  }
}
```

---

## 👤 Printer Profiles

### `GET /api/profiles`
List all available printer profiles stored in the `profiles/` directory.

**Response (200 OK):**
```json
{
  "profiles": [
    {
      "name": "generic_fdm",
      "description": "Base FDM Printer Profile",
      "settings": { ... }
    }
  ]
}
```

### `GET /api/profiles/:name`
Retrieve the full JSON definition of a specific profile.

**Response (200 OK):**
- Returns the profile JSON object.
- **404 Not Found** if the profile does not exist.

---

## Slicing Jobs

### `POST /api/slice`
Submit a new 3D model for slicing. This is a `multipart/form-data` request.

**Form Data Fields:**
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `model` | File | Yes | STL, OBJ, or 3MF model file. |
| `settings` | JSON String | No | Slicing overrides and configuration. |

**Settings JSON Schema:**
```json
{
  "profile": "generic_fdm",          // Base profile to use
  "layer_height": 0.2,               // Global setting override
  "definitionFiles": ["custom.json"], // Additional printer definitions
  "extruders": [                     // Per-extruder overrides
    {
      "settings": { "material_diameter": 1.75 }
    }
  ]
}
```

**Response (202 Accepted):**
```json
{
  "jobId": "7bfd4c73-a633-47d1-8a53-5a603ab68445",
  "status": "pending",
  "message": "Slice job queued",
  "links": {
    "status": "/api/jobs/7bfd4c73-a633-47d1-8a53-5a603ab68445",
    "download": "/api/jobs/7bfd4c73-a633-47d1-8a53-5a603ab68445/download"
  }
}
```

---

## 📋 Job Management

### `GET /api/jobs`
List all jobs currently in the queue (including completed and expired jobs).

### `GET /api/jobs/:id`
Get real-time status and progress for a specific job.

**Response (200 OK):**
```json
{
  "id": "7bfd4c73-a633-47d1-8a53-5a603ab68445",
  "status": "running",               // pending, running, done, error
  "progress": 45.5,                   // 0 to 100
  "createdAt": "2026-04-16T...",
  "startedAt": "2026-04-16T...",
  "doneAt": null,
  "request": { "model": "cube.stl", "profile": "generic_fdm" },
  "error": null,
  "links": null
}
```

### `GET /api/jobs/:id/download`
Download the generated G-code file.

**Notes:**
- Returns a binary stream with `Content-Type: text/x-gcode`.
- **409 Conflict** if the job is not yet finished.
- **404 Not Found** if the job expired or the file was deleted.

### `DELETE /api/jobs/:id`
Cancel a pending job or remove a job record from the queue.

---

## Error Handling

All errors return a JSON object with the following structure:
```json
{
  "error": true,
  "status": 404,
  "message": "Description of the error"
}
```

**Common Status Codes:**
- `400 Bad Request`: Invalid parameters or missing file.
- `404 Not Found`: Job, profile, or route not found.
- `409 Conflict`: Action not allowed in current job state.
- `500 Internal Server Error`: Unexpected server failure.
