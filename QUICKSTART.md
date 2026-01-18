# Getting Started - Smart Waste Sorting System

## ⚡ 5-Minute Quick Start

### Using Docker (Easiest)
```bash
cd /workspaces/waste-sorting-system
docker-compose up --build
```
Then open:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000

### Using Startup Script

**Linux/Mac:**
```bash
chmod +x start.sh
./start.sh start
```

**Windows:**
```bash
start.bat
```

## 📋 System Requirements

- **Docker Method**: Docker & Docker Compose
- **Manual Method**: 
  - Python 3.9+
  - Node.js 18+
  - npm or yarn

## 📝 Manual Setup Step-by-Step

### 1. Backend Setup

```bash
# Navigate to backend directory
cd backend

# Create Python virtual environment
python3 -m venv venv

# Activate virtual environment
# On Linux/Mac:
source venv/bin/activate

# On Windows:
venv\Scripts\activate

# Install Python dependencies
pip install -r requirements.txt

# Start the backend server
python app.py
```

Backend will start on **http://localhost:5000**

### 2. Frontend Setup

Open a new terminal window:

```bash
# Navigate to frontend directory
cd frontend

# Install Node dependencies
npm install

# Start the development server
npm start
```

Frontend will open at **http://localhost:3000**

## ✅ Verification

Check that everything is working:

1. **Backend Health Check**
   ```bash
   curl http://localhost:5000/api/health
   ```
   Should return: `{"status": "healthy", ...}`

2. **Frontend Loading**
   Visit http://localhost:3000
   Should see the dashboard with all navigation items

3. **Database Creation**
   Check that `backend/waste_sorting.db` was created

## 🚀 First Steps

1. **Navigate to "Classify Waste"**
   - Click on "Classify Waste" in the sidebar
   - Upload a test image (any image will work)
   - Click "Classify Waste"
   - View the classification results

2. **Check Records**
   - Go to "Records" page
   - See your classified waste item
   - View details and confidence scores

3. **View Statistics**
   - Click "Statistics"
   - See the dashboard with waste distribution charts
   - Monitor system metrics

4. **Manage Categories**
   - Go to "Categories"
   - View default waste categories
   - Add custom categories if needed

## 🎯 Key Features to Try

- **Image Classification**: Upload different waste images to test
- **Real-time Stats**: Dashboard updates automatically
- **Record Management**: Search and filter waste records
- **Category Management**: Create and configure waste types
- **Analytics**: View trends and distributions

## 🔧 Configuration

### Backend Configuration

Edit or create `.env` file in `backend/` directory:

```env
FLASK_ENV=development
DATABASE_URL=sqlite:///waste_sorting.db
UPLOAD_FOLDER=uploads
MAX_CONTENT_LENGTH=16777216
```

### Frontend Configuration

Edit or create `.env` file in `frontend/` directory:

```env
REACT_APP_API_URL=http://localhost:5000
```

## 📂 Project Structure

```
waste-sorting-system/
├── backend/                    # Flask API
│   ├── app.py                 # Main application
│   ├── requirements.txt        # Dependencies
│   └── waste_sorting.db        # SQLite database (created on first run)
│
├── frontend/                   # React Application
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   └── App.js
│   └── package.json
│
├── ml_model/                   # ML Classifier
│   └── classifier.py          # Classification logic
│
├── docker-compose.yml          # Docker configuration
├── Dockerfile                  # Backend Docker image
├── README.md                   # Full documentation
├── API.md                      # API reference
├── STRUCTURE.md                # Detailed structure
├── start.sh                    # Linux/Mac startup script
└── start.bat                   # Windows startup script
```

## 🌐 API Endpoints

See [API.md](./API.md) for complete API documentation.

### Quick Reference

- `GET /api/health` - Health check
- `POST /api/classify` - Classify waste image
- `GET /api/records` - Get all records
- `GET /api/categories` - Get all categories
- `GET /api/statistics` - Get system stats

## 🐛 Common Issues & Solutions

### Port Already in Use

**Port 5000 (Backend):**
```bash
# Linux/Mac
lsof -ti:5000 | xargs kill -9

# Windows
netstat -ano | findstr :5000
taskkill /PID <PID> /F
```

**Port 3000 (Frontend):**
```bash
# Set different port
PORT=3001 npm start
```

### Database Issues

```bash
# Remove old database to reset
rm backend/waste_sorting.db

# Restart backend to recreate
cd backend
python app.py
```

### Dependencies Not Installing

```bash
# Clear pip cache
pip cache purge

# Reinstall from scratch
pip install -r requirements.txt --no-cache-dir
```

### CORS Errors

The backend has CORS enabled. If you still get errors:
1. Ensure backend is running
2. Check frontend API URL in .env
3. Verify no network issues between frontend and backend

## 📚 Documentation

- **[README.md](./README.md)** - Complete project overview
- **[API.md](./API.md)** - Detailed API documentation
- **[STRUCTURE.md](./STRUCTURE.md)** - Project structure and file descriptions

## 🚀 Next Steps

### Local Development

1. Make changes to source files
2. Frontend auto-refreshes on file save
3. Backend requires manual restart on Python file changes

### Testing

Test the API with:
```bash
# Test classification endpoint
curl -X POST http://localhost:5000/api/classify \
  -F "image=@test_image.jpg" \
  -F "location=Kitchen"

# Test get records
curl http://localhost:5000/api/records

# Test statistics
curl http://localhost:5000/api/statistics
```

### Production Deployment

1. Build optimized frontend: `cd frontend && npm run build`
2. Use production WSGI server: `gunicorn app:app`
3. Set `FLASK_ENV=production`
4. Deploy to cloud platform (AWS, Google Cloud, Azure, etc.)

## 💡 Tips & Tricks

- Use developer tools (F12) to inspect API calls
- Check browser console for frontend errors
- Check terminal output for backend logs
- Database is auto-created on first run
- Default categories are auto-loaded

## ❓ Getting Help

1. Check the [README.md](./README.md) for detailed documentation
2. Review [API.md](./API.md) for API details
3. See [STRUCTURE.md](./STRUCTURE.md) for project organization
4. Check error messages in browser console and terminal

## 📦 What's Included

✅ Full-stack web application
✅ AI-powered waste classification
✅ Real-time dashboard
✅ RESTful API
✅ SQLite database
✅ Docker support
✅ Complete documentation
✅ Startup scripts

## 🎉 You're Ready!

Your Smart Waste Sorting System is now ready to use. Start with:

1. Backend: `python app.py` (or use Docker)
2. Frontend: `npm start`
3. Access: http://localhost:3000

Enjoy sorting waste intelligently! ♻️

---

For more information, see the full [README.md](./README.md)
