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

Classify a waste item from an uploaded image.

**Request:**
```
Content-Type: multipart/form-data

Parameters:
- image (file, required): Image file (PNG, JPG, up to 16MB)
- location (string, optional): Where the waste was found
- weight (number, optional): Weight in kilograms
```

**Response (200 OK):**
```json
{
  "record_id": 1,
  "waste_type": "plastic",
  "confidence": 0.92,
  "details": {
    "all_scores": {
      "organic": 0.05,
      "plastic": 0.92,
      "metal": 0.01,
      "paper": 0.01,
      "glass": 0.01,
      "other": 0.00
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

**Error Responses:**
```json
// 400 Bad Request
{
  "error": "No image provided"
}

// 500 Internal Server Error
{
  "error": "Classification error message"
}
```

---

### 3. Get All Records

**GET** `/records?page=1&per_page=20`

Retrieve paginated waste records.

**Query Parameters:**
- `page` (int, optional): Page number (default: 1)
- `per_page` (int, optional): Records per page (default: 20, max: 100)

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
    // ... more records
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
  "error": "Record not found"
}
```

---

### 5. Update Record Status

**PUT** `/records/<id>/status`

Update the status of a waste record.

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
  // ... more categories
]
```

---

### 7. Create Category

**POST** `/categories`

Create a new waste category.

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

**Error Response (400 Bad Request):**
```json
{
  "error": "Invalid request data"
}
```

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

**Error Response (404 Not Found):**
```json
{
  "error": "No statistics available"
}
```

---

### 9. Get Statistics History

**GET** `/statistics/history?days=7`

Retrieve historical statistics data.

**Query Parameters:**
- `days` (int, optional): Number of days to retrieve (default: 7)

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
  },
  // ... more data points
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

### Common Error Responses

**400 Bad Request:**
```json
{
  "error": "Invalid request parameters"
}
```

**404 Not Found:**
```json
{
  "error": "Resource not found"
}
```

**500 Internal Server Error:**
```json
{
  "error": "Internal server error occurred"
}
```

---

## Status Codes

| Code | Description |
|------|-------------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request |
| 404 | Not Found |
| 500 | Internal Server Error |

---

## Rate Limiting

Currently no rate limiting is implemented. Add in production:
- 100 requests per minute per IP
- 10 file uploads per minute

---

## Caching Headers

- Dashboard data: 5 minutes cache
- Categories: 1 hour cache
- Historical statistics: 1 hour cache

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
curl http://localhost:5000/api/records?page=1&per_page=20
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
