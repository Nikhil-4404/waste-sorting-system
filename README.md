# Smart Waste Sorting System

The system uses computer vision to classify waste images, recommend disposal methods and track sorting records.

## 🌟 Features

- **Image Classification**: Automatically classifies waste into 6 categories using image recognition
  - Organic (biodegradable)
  - Plastic
  - Metal
  - Paper
  - Glass
  - Other

- **Real-time Dashboard**: Monitor waste statistics and trends
- **Web-based Interface**: Intuitive React UI for easy interaction
- **RESTful API**: Complete API for integration with other systems
- **Database Management**: SQLite database for storing classification records
- **Statistical Analysis**: Track waste patterns and disposal metrics
- **Category Management**: Create and manage waste categories

## 📋 System Architecture

```
waste-sorting-system/
├── backend/              # Flask API server
│   ├── app.py           # Main application
│   └── requirements.txt  # Python dependencies
├── frontend/            # React web application
│   ├── src/
│   │   ├── components/  # React components
│   │   ├── pages/       # Page components
│   │   └── App.js       # Main app component
│   └── package.json     # Node dependencies
├── ml_model/            # Heuristic classifier
│   └── classifier.py    # Waste classification model
├── docker-compose.yml   # Docker orchestration
└── README.md
```

## 🚀 Quick Start

### Prerequisites
- Local setup requires Python 3.12+ (tested locally on Python 3.14), Node.js 18+ and npm.
- Docker setup requires Docker with Docker Compose v2. The backend uses `python:3.12-slim`.

### Option 1: Using Docker (Recommended)

```bash
# Run from the repository root
docker compose up --build

# Access the application
# Frontend: http://localhost:3000
# Backend API: http://localhost:5000
```

### Option 2: Using Startup Script

```bash
# On Linux/Mac
chmod +x start.sh
./start.sh start

# On Windows
start.bat
```

### Option 3: Manual Setup

#### Backend Setup
```bash
# From the repository root
python -m venv backend/.venv
source backend/.venv/bin/activate  # PowerShell: .\backend\.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
python -m backend.app
```

The API runs at http://localhost:5000. Direct startup with `python backend/app.py` also works because the script resolves the `ml_model` import from the repository root.

`backend/requirements.txt` contains only runtime dependencies. The optional legacy pins in `backend/requirements-ml.txt` require a separate environment. TensorFlow 2.15 supports Python 3.9-3.11 and is unused by the runtime classifier.

#### Frontend Setup
```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm start

# Frontend will open at http://localhost:3000
```

### Environment variables

For local setup, copy `.env.example` to `.env` at the repository root for Flask. Set the React variable in the shell or `frontend/.env` before starting or building the frontend.

| Variable | Local default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///waste_sorting.db` | SQLAlchemy database URL |
| `UPLOAD_FOLDER` | `backend/uploads` | Directory for uploaded images |
| `CORS_ORIGINS` | `*` | Allowed API origins, comma-separated |
| `HOST` | `0.0.0.0` | Flask bind address |
| `PORT` | `5000` | Flask port |
| `FLASK_DEBUG` | `0` (disabled) | Enable debug mode with `1`, `true` or `yes` |
| `REACT_APP_API_URL` | `http://localhost:5000` | Browser-accessible backend URL without `/api` |

## Testing

Run backend and ML tests from the repository root on Windows.

```powershell
backend\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

With the virtual environment active, use `python -m unittest discover -s tests -v`.

Run the frontend build and tests from `frontend/` in Bash.

```bash
CI=true npm run build
CI=true npm test -- --watchAll=false
```

In PowerShell, set `$env:CI = "true"` first and run both npm commands without the `CI=true` prefix.

## 📖 API Documentation

See [API.md](API.md) for detailed API documentation.

### Quick API Examples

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

**Get statistics:**
```bash
curl http://localhost:5000/api/statistics
```

## 🎯 Usage Guide

### 1. Classify Waste
1. Navigate to "Classify Waste" page
2. Upload an image of the waste item
3. (Optional) Enter location and weight
4. Click "Classify Waste"
5. View results with confidence score and recommendations

### 2. View Records
1. Go to "Records" page
2. Search by waste type
3. View detailed information for each record
4. Navigate through paginated results

### 3. Monitor Statistics
1. Visit "Statistics" page
2. Select time range (7, 14, or 30 days)
3. View trends in waste disposal
4. Analyze waste type distribution

### 4. Manage Categories
1. Go to "Categories" page
2. View existing waste categories
3. Add new categories as needed
4. Configure bin capacity and colors

### 5. Dashboard
1. Overview of system metrics
2. Total waste processed
3. Distribution charts
4. Real-time statistics

## 🤖 ML Model Details

The runtime classifier uses deterministic OpenCV and NumPy heuristics. It resizes each image to 224 x 224 pixels and scores categories using HSV color (OpenCV hue 0..179), Laplacian variance for texture and Canny edge density. Confidence is a heuristic score. No pre-trained deep learning model is loaded.

### Supported Categories
- **Organic**: Green/brown tones, rough texture
- **Plastic**: Medium-high saturation, variable color
- **Metal**: High brightness, low saturation
- **Paper**: Light colors, medium saturation
- **Glass**: High value/brightness, transparent appearance
- **Other**: Mixed materials

## 📊 Database Schema

### WasteRecord Table
- id: Primary key
- timestamp: Classification timestamp
- waste_type: Type of waste
- confidence: Classification confidence (0-1)
- image_path: Path to uploaded image
- location: Location of waste item
- weight: Weight in kg
- status: Processing status

### WasteCategory Table
- id: Primary key
- name: Category name
- description: Category description
- color: Hex color code for bin
- bin_capacity: Capacity in kg

### SystemStats Table
- id: Primary key
- timestamp: Statistics timestamp
- total_waste_processed: Total count
- Counters for each waste type

## 🐛 Troubleshooting

### Backend Issues
**Port 5000 already in use:**
```bash
lsof -ti:5000 | xargs kill -9  # Linux/Mac
netstat -ano | findstr :5000    # Windows
```

**Database errors:**
```bash
rm backend/waste_sorting.db
# Restart backend to recreate tables
```

### Frontend Issues
**Port 3000 already in use:**
```bash
PORT=3001 npm start
```

**API connection errors:**
- Ensure backend is running on http://localhost:5000
- Check `CORS_ORIGINS` and `REACT_APP_API_URL`
- Verify firewall settings

### Docker Issues
```bash
docker compose logs -f
docker compose down && docker compose up --build
```

## 📁 Project Structure

See [STRUCTURE.md](STRUCTURE.md) for detailed project structure documentation.

## 📈 Performance Optimization

- Image resizing to 224x224 for faster processing
- Database indexing on frequently queried columns
- Frontend lazy loading for large datasets
- API response pagination
- Static file caching

## 🔐 Security Features

- Input validation on all API endpoints
- File upload restrictions (16MB max, image types only)
- CORS configuration for frontend
- SQL injection protection via SQLAlchemy ORM
- Secure file naming with werkzeug

## 📦 Deployment

### Production Build
```bash
# Frontend
(cd frontend && npm run build)

# Backend with production server
pip install gunicorn
gunicorn -w 4 -b 0.0.0.0:5000 backend.app:app
```

### Cloud Platforms
- AWS (EC2, ECS, Lambda)
- Google Cloud (App Engine, Cloud Run)
- Azure (App Service, Container Instances)
- Heroku
- DigitalOcean

## 📝 Future Enhancements

- [ ] Deep Learning model for improved accuracy
- [ ] Real-time video stream processing
- [ ] Mobile app for waste scanning
- [ ] Integration with IoT sensors
- [ ] Email/SMS notifications
- [ ] Advanced analytics and reporting
- [ ] Multi-language support
- [ ] User authentication and roles
- [ ] Waste collection scheduling
- [ ] Community contribution leaderboard

## 🤝 Contributing

Contributions are welcome! Please follow these steps:
1. Create a new branch for your feature
2. Make your changes
3. Test thoroughly
4. Submit a pull request

## 📄 License

This project is open source and available under the MIT License.

## 👥 Support

For issues, questions, or suggestions:
- Create an issue on GitHub
- Check existing documentation
- Review API documentation

---

**Version**: 1.0.0  
**Last Updated**: January 18, 2026  
**Status**: ✅ Fully Functional