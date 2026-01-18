@echo off
REM Smart Waste Sorting System - Startup Script for Windows
REM This script starts both backend and frontend services

echo.
echo 🗑️  Smart Waste Sorting System - Startup
echo ========================================
echo.

REM Check if running in Docker
if exist "/.dockerenv" (
    echo Running inside Docker container
    set DOCKER_MODE=true
) else (
    echo Running locally
    set DOCKER_MODE=false
)

REM Check Python version
echo Checking Python version...
python --version

REM Check Node version
echo Checking Node version...
node --version
npm --version

REM Function to setup backend
setlocal enabledelayedexpansion

if "%1"=="setup" (
    echo Setting up Smart Waste Sorting System...
    
    echo Setting up Backend...
    if not exist "backend" (
        echo Error: backend directory not found
        exit /b 1
    )
    
    cd backend
    
    REM Create virtual environment if not exists
    if not exist "venv" (
        echo Creating virtual environment...
        python -m venv venv
    )
    
    REM Activate virtual environment
    call venv\Scripts\activate.bat
    
    REM Install requirements
    echo Installing Python dependencies...
    pip install -r requirements.txt
    
    REM Create uploads directory
    if not exist "uploads" mkdir uploads
    
    cd ..
    
    echo Setting up Frontend...
    cd frontend
    
    REM Install npm dependencies
    if not exist "node_modules" (
        echo Installing Node dependencies...
        call npm install
    )
    
    cd ..
    
    echo Setup complete!
    exit /b 0
)

if "%1"=="start" (
    echo Starting Smart Waste Sorting System...
    
    REM Setup first
    call %0 setup
    
    REM Start backend
    echo Starting Backend on http://localhost:5000
    start "Smart Waste Backend" cmd /k "cd backend && venv\Scripts\activate.bat && python app.py"
    
    timeout /t 2 /nobreak
    
    REM Start frontend
    echo Starting Frontend on http://localhost:3000
    start "Smart Waste Frontend" cmd /k "cd frontend && npm start"
    
    echo.
    echo 📱 Access the application:
    echo    Frontend:  http://localhost:3000
    echo    Backend:   http://localhost:5000
    echo    API Docs:  http://localhost:5000/api/health
    echo.
    exit /b 0
)

if "%1"=="backend" (
    echo Starting only Backend...
    
    cd backend
    
    REM Create virtual environment if not exists
    if not exist "venv" (
        echo Creating virtual environment...
        python -m venv venv
    )
    
    call venv\Scripts\activate.bat
    pip install -r requirements.txt
    mkdir uploads
    
    echo Starting Backend on http://localhost:5000
    python app.py
    exit /b 0
)

if "%1"=="frontend" (
    echo Starting only Frontend...
    
    cd frontend
    
    if not exist "node_modules" (
        echo Installing Node dependencies...
        call npm install
    )
    
    echo Starting Frontend on http://localhost:3000
    call npm start
    exit /b 0
)

if "%1"=="docker" (
    echo Starting with Docker Compose...
    docker-compose up --build
    exit /b 0
)

REM Default: start both
if "%1%"=="" (
    call %0 start
    exit /b 0
)

REM Unknown command
echo Usage: %0 {setup^|start^|backend^|frontend^|docker}
echo.
echo Commands:
echo   setup     - Setup dependencies only
echo   start     - Start both backend and frontend
echo   backend   - Start only backend server
echo   frontend  - Start only frontend server
echo   docker    - Start using Docker Compose
exit /b 1
