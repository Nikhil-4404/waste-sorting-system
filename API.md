# API Reference - Smart Waste Sorting System

## Base URL
```
http://localhost:5000/api
```

## Authentication
Currently, no authentication is required. In production, implement JWT or OAuth2.

## Response Format
All responses are in JSON format.

---

## Endpoints

### 1. Health Check

**GET** `/health`

Check if the API is running.

**Response (200 OK):**
```json
{
  "status": "healthy",
  "timestamp": "2024-01-18T10:30:00.123456",
  "service": "Smart Waste Sorting System"
}
```

---

### 2. Classify Waste

**POST** `/classify`

Send `multipart/form-data` with a maximum total request size of 16 MB (16 x 1024 x 1024 bytes), including form overhead.

- `image` (required) must be a readable image with extension `png`, `jpg`, `jpeg`, `webp`, `bmp` or `gif`.
- `location` is optional and limited to 100 characters after trimming. Missing or blank values default to `Unknown`.
- `weight` is optional and must be a finite, non-negative number in kilograms. Missing, empty or whitespace-only input becomes `null`.

The same image produces deterministic scores, classification and recommendations. Each successful upload creates a new pending record with its own ID and timestamp.

**Response (200 OK):**
```json
{
  "record_id": 1,
  "waste_type": "plastic",
  "confidence": 0.5833333333333334,
  "details": {
    "all_scores": {
      "organic": 0,
      "plastic": 0.5833333333333334,
      "metal": 0.16666666666666669,
      "paper": 0,
      "glass": 0.25,
      "other": 0
    },
    "hue": 120,
    "saturation": 180,
    "value": 200,
    "texture_variance": 45.3,
    "edge_density": 0.15,
    "description": "Plastic materials (bottles, bags, containers)"
  },
  "recommendations": {
    "bin_color": "Yellow",
    "description": "Plastic materials",
    "items": ["Bottles", "Bags", "Containers"],
    "disposal": "Recycling facility"
  },
  "timestamp": "2024-01-18T10:30:00.123456"
}
```

Invalid fields, missing files and unsupported extensions return `400`. Invalid or unreadable image data returns `400 {"error": "Invalid or unreadable image file"}`. Oversized requests return `413`. Unexpected failures return a sanitized `500 {"error": "Internal server error"}`.

---

### 3. Get All Records

**GET** `/records?page=1&per_page=20`

Records are ordered by `timestamp DESC, id DESC`. All query parameters are optional.

- `page` defaults to 1. Integers below 1 become 1.
- `per_page` defaults to 20. Integers are clamped to 1..100.
- `waste_type` matches a case-insensitive substring of up to 50 characters after trimming. SQL wildcards `%` and `_` are escaped and match literally.
- `status` matches `pending`, `processed` or `sorted` case-insensitively.

Blank filters are ignored. Non-integer pagination values, an overlong waste type or an invalid status return `400`.

**Response (200 OK):**
```json
{
  "total": 150,
  "pages": 8,
  "current_page": 1,
  "records": [
    {
      "id": 1,
      "timestamp": "2024-01-18T10:30:00.123456",
      "waste_type": "plastic",
      "confidence": 0.92,
      "image_path": "/uploads/20240118_103000_image.jpg",
      "location": "Kitchen",
      "weight": 0.5,
      "status": "pending"
    }
  ]
}
```

---

### 4. Get Single Record

**GET** `/records/<id>`

Retrieve a specific waste record by ID.

**Path Parameters:**
- `id` (int, required): Record ID

**Response (200 OK):**
```json
{
  "id": 1,
  "timestamp": "2024-01-18T10:30:00.123456",
  "waste_type": "plastic",
  "confidence": 0.92,
  "image_path": "/uploads/20240118_103000_image.jpg",
  "location": "Kitchen",
  "weight": 0.5,
  "status": "pending"
}
```

**Error Response (404 Not Found):**
```json
{
  "error": "Resource not found"
}
```

---

### 5. Update Record Status

**PUT** `/records/<id>/status`

Send a JSON object with a valid lowercase `status`. A missing record returns `404 {"error": "Resource not found"}`. For an existing record, malformed JSON, a non-object body or a missing or invalid status returns `400 {"error": "Invalid status"}`.

**Path Parameters:**
- `id` (int, required): Record ID

**Request Body:**
```json
{
  "status": "processed"
}
```

**Valid Status Values:**
- `pending`: Awaiting processing
- `processed`: Has been processed
- `sorted`: Sorted into appropriate bin

**Response (200 OK):**
```json
{
  "id": 1,
  "timestamp": "2024-01-18T10:30:00.123456",
  "waste_type": "plastic",
  "confidence": 0.92,
  "image_path": "/uploads/20240118_103000_image.jpg",
  "location": "Kitchen",
  "weight": 0.5,
  "status": "processed"
}
```

---

### 6. Get All Categories

**GET** `/categories`

Retrieve all waste categories.

**Response (200 OK):**
```json
[
  {
    "id": 1,
    "name": "Organic",
    "description": "Food and biodegradable waste",
    "color": "#228B22",
    "bin_capacity": 50.0
  },
  {
    "id": 2,
    "name": "Plastic",
    "description": "Plastic materials and containers",
    "color": "#FFD700",
    "bin_capacity": 50.0
  }
]
```

---

### 7. Create Category

**POST** `/categories`

Send a JSON object with these fields.

- `name` is required and must be a string of 1..50 characters after trimming.
- `description` may be omitted, `null` or a string of at most 200 characters.
- `color` must be a six-digit hex color (`#RRGGBB`) and defaults to `#808080`.
- `bin_capacity` may be omitted, `null` or a finite, non-negative JSON number.

**Request Body:**
```json
{
  "name": "Aluminum",
  "description": "Aluminum materials",
  "color": "#FFA500",
  "bin_capacity": 50
}
```

**Response (201 Created):**
```json
{
  "id": 7,
  "name": "Aluminum",
  "description": "Aluminum materials",
  "color": "#FFA500",
  "bin_capacity": 50.0
}
```

Invalid JSON or fields return `400`. A duplicate name returns `409 {"error": "Category already exists"}`.

---

### 8. Get Current Statistics

**GET** `/statistics`

Retrieve current system statistics.

**Response (200 OK):**
```json
{
  "id": 1,
  "timestamp": "2024-01-18T10:30:00.123456",
  "total_waste_processed": 150,
  "organic_count": 30,
  "plastic_count": 45,
  "metal_count": 20,
  "paper_count": 35,
  "glass_count": 15,
  "other_count": 5
}
```

Before the first snapshot, the API returns `200 OK` with zero counts.

```json
{
  "id": null,
  "timestamp": null,
  "total_waste_processed": 0,
  "organic_count": 0,
  "plastic_count": 0,
  "metal_count": 0,
  "paper_count": 0,
  "glass_count": 0,
  "other_count": 0
}
```

---

### 9. Get Statistics History

**GET** `/statistics/history?days=7`

Returns cumulative snapshots in chronological order, one per UTC day with classification activity. Days without activity are omitted. Counts include earlier days.

The optional `days` parameter defaults to 7 and includes today (UTC). Integers are clamped to 1..365. Non-integers return `400 {"error": "days must be an integer"}`.

**Response (200 OK):**
```json
[
  {
    "id": 1,
    "timestamp": "2024-01-11T00:00:00.000000",
    "total_waste_processed": 100,
    "organic_count": 20,
    "plastic_count": 30,
    "metal_count": 15,
    "paper_count": 25,
    "glass_count": 10,
    "other_count": 0
  }
]
```

---

### 10. Get Waste Count by Type

**GET** `/waste-by-type`

Get the count of waste items classified by type.

**Response (200 OK):**
```json
{
  "data": [
    {
      "type": "organic",
      "count": 30
    },
    {
      "type": "plastic",
      "count": 45
    },
    {
      "type": "metal",
      "count": 20
    },
    {
      "type": "paper",
      "count": 35
    },
    {
      "type": "glass",
      "count": 15
    },
    {
      "type": "other",
      "count": 5
    }
  ]
}
```

---

## Error Handling

Validation errors return `400` with a JSON `error` string specific to the failing field. Unexpected failures hide internal details.

| HTTP status | JSON response |
| --- | --- |
| 404 | `{"error": "Resource not found"}` |
| 405 | `{"error": "Method not allowed"}` |
| 409 | `{"error": "Category already exists"}` |
| 413 | `{"error": "Uploaded file exceeds the 16MB size limit"}` |
| 500 | `{"error": "Internal server error"}` |

---

## Status Codes

| Code | Description |
|------|-------------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request |
| 404 | Not Found |
| 405 | Method Not Allowed |
| 409 | Conflict |
| 413 | Payload Too Large |
| 500 | Internal Server Error |

---

## Rate Limiting

Currently no rate limiting is implemented. Add in production:
- 100 requests per minute per IP
- 10 file uploads per minute

---

## Caching Headers

The API sets no explicit cache lifetimes for these endpoints.

---

## Example Requests

### Using cURL

**Classify waste:**
```bash
curl -X POST http://localhost:5000/api/classify \
  -F "image=@waste.jpg" \
  -F "location=Kitchen" \
  -F "weight=0.5"
```

**Get records:**
```bash
curl "http://localhost:5000/api/records?page=1&per_page=20"
```

**Update status:**
```bash
curl -X PUT http://localhost:5000/api/records/1/status \
  -H "Content-Type: application/json" \
  -d '{"status": "processed"}'
```

### Using JavaScript/Fetch

**Classify waste:**
```javascript
const formData = new FormData();
formData.append('image', imageFile);
formData.append('location', 'Kitchen');
formData.append('weight', 0.5);

fetch('http://localhost:5000/api/classify', {
  method: 'POST',
  body: formData
})
.then(res => res.json())
.then(data => console.log(data))
```

**Get records:**
```javascript
fetch('http://localhost:5000/api/records?page=1&per_page=20')
  .then(res => res.json())
  .then(data => console.log(data))
```

---

## Webhook Events (Future)

Planned for v2.0:
- `waste.classified`
- `record.status_updated`
- `category.created`
- `stats.updated`

---

**Last Updated**: January 18, 2026
**API Version**: 1.0
