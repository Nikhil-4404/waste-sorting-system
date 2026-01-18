# Smart Waste Sorting System - Project Structure

## Directory Organization

```
waste-sorting-system/
│
├── backend/                    # Flask REST API Server
│   ├── app.py                 # Main Flask application
│   ├── requirements.txt        # Python dependencies
│   ├── waste_sorting.db        # SQLite database (auto-created)
│   └── uploads/               # Directory for uploaded images
│
├── frontend/                   # React Web Application
│   ├── public/
│   │   ├── index.html         # HTML entry point
│   │   └── favicon.ico        # App icon
│   ├── src/
│   │   ├── components/
│   │   │   ├── Header.js      # Top navigation bar
│   │   │   └── Sidebar.js     # Side navigation
│   │   ├── pages/
│   │   │   ├── Dashboard.js   # Main dashboard
│   │   │   ├── Classifier.js  # Waste classification interface
│   │   │   ├── Records.js     # View waste records
│   │   │   ├── Statistics.js  # Analytics and charts
│   │   │   └── Categories.js  # Manage waste categories
│   │   ├── App.js             # Main app component
│   │   ├── App.css            # Global styles
│   │   ├── index.js           # React entry point
│   │   └── index.css          # Base styles
│   ├── package.json           # Node dependencies
│   ├── Dockerfile             # Docker configuration
│   └── .env                   # Environment variables
│
├── ml_model/                   # Machine Learning Model
│   ├── __init__.py
│   └── classifier.py          # Waste classification logic
│
├── data/                       # Data directory (for datasets, exports)
│
├── Dockerfile                  # Backend Docker configuration
├── docker-compose.yml          # Multi-container orchestration
├── .gitignore                  # Git ignore rules
├── start.sh                    # Linux/Mac startup script
├── start.bat                   # Windows startup script
└── README.md                   # Project documentation
```

## File Descriptions

### Backend Files

**app.py** - Main Flask application containing:
- Route handlers for API endpoints
- Database models (WasteRecord, WasteCategory, SystemStats)
- Statistics calculation functions
- Integration with ML classifier
- Error handling and logging

**classifier.py** - ML classifier containing:
- Image preprocessing and feature extraction
- Classification logic based on color and texture
- Confidence scoring
- Support for 6 waste categories

### Frontend Files

**App.js** - Main application component:
- Router setup
- API health checking
- Sidebar state management
- Route definitions

**Dashboard.js** - Dashboard page:
- Statistics overview cards
- Waste distribution charts
- System summary table
- Real-time data refresh

**Classifier.js** - Classification interface:
- Image upload and preview
- Form for location and weight input
- Classification result display
- Recommendations UI

**Records.js** - Records management:
- Table of all waste records
- Search and filter functionality
- Pagination
- Record details

**Statistics.js** - Analytics page:
- Historical data charts
- Time range selection
- Waste type distribution over time
- Summary statistics table

**Categories.js** - Category management:
- Display all waste categories
- Add new categories
- Category details display
- Color and capacity configuration

### Configuration Files

**docker-compose.yml**:
- Defines backend and frontend services
- Port mappings
- Volume mounts
- Network configuration

**Dockerfile**:
- Backend image with Python dependencies
- Image for frontend with Node

**package.json**:
- Frontend dependencies list
- Build and start scripts

**requirements.txt**:
- Python package dependencies
- Version specifications

## Database Schema

### WasteRecord
- Stores classification results
- Links images to categories
- Tracks processing status

### WasteCategory
- Defines waste types
- Stores bin colors and capacities
- Maintains category metadata

### SystemStats
- Aggregated statistics
- Daily/hourly snapshots
- Trend tracking

## Environment Structure

### Backend Environment
- `FLASK_ENV`: development/production
- `DATABASE_URL`: SQLite path
- `UPLOAD_FOLDER`: Image storage location
- `MAX_CONTENT_LENGTH`: File size limit

### Frontend Environment
- `REACT_APP_API_URL`: Backend API endpoint
- `REACT_APP_ENV`: development/production

## Startup Scripts

### Linux/Mac (start.sh)
- Bash script for easy startup
- Supports setup, start, backend-only, frontend-only modes
- Handles virtual environment activation
- Supports Docker mode

### Windows (start.bat)
- Batch script for Windows systems
- Same functionality as shell script
- Adapted for Windows command syntax

## Data Flow

1. **Image Upload** → Frontend sends image to backend
2. **Preprocessing** → Backend resizes and extracts features
3. **Classification** → ML model analyzes image
4. **Storage** → Result saved to database
5. **Display** → Frontend shows results with recommendations
6. **Analytics** → Statistics updated for dashboard

## API Communication

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:5000`
- API Endpoints: `/api/*`
- CORS enabled for cross-origin requests

## File Upload Flow

1. User selects image in Classifier
2. Browser creates FormData with image
3. POST request sent to `/api/classify`
4. Backend validates file (type, size)
5. Image saved with timestamp prefix
6. ML classifier analyzes image
7. Results stored in database
8. Response sent to frontend with record ID
9. Frontend displays classification result

## Development Workflow

1. **Setup**: Run startup script to install dependencies
2. **Develop**: Edit source files in src/ directories
3. **Test**: Use browser dev tools and API testing tools
4. **Debug**: Check console logs and API responses
5. **Deploy**: Build production bundles and deploy
