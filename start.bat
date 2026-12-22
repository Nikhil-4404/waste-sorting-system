@echo off
setlocal
cd /d "%~dp0" || exit /b 1
echo Smart Waste Sorting System - Startup

if "%~1"=="" goto start
if "%~1"=="setup" goto setup
if "%~1"=="start" goto start
if "%~1"=="backend" goto backend
if "%~1"=="frontend" goto frontend
if "%~1"=="docker" goto docker
echo Usage: %~nx0 {setup^|start^|backend^|frontend^|docker}
exit /b 1

:setup_backend
if not exist "backend\requirements.txt" (
    echo Error: backend\requirements.txt not found. 1>&2
    exit /b 1
)
if not exist "backend\venv\Scripts\python.exe" (
    echo Creating virtual environment...
    python -m venv backend\venv
    if errorlevel 1 (
        echo Error: failed to create backend\venv. 1>&2
        exit /b 1
    )
)
echo Installing Python dependencies...
"backend\venv\Scripts\python.exe" -m pip install -r backend\requirements.txt
if errorlevel 1 (
    echo Error: pip install failed. 1>&2
    exit /b 1
)
if not exist "backend\uploads\" (
    mkdir "backend\uploads" || exit /b 1
)
exit /b 0

:setup_frontend
if not exist "frontend\package.json" (
    echo Error: frontend\package.json not found. 1>&2
    exit /b 1
)
if not exist "frontend\node_modules\" (
    echo Installing Node dependencies...
    call npm --prefix frontend install
    if errorlevel 1 (
        echo Error: npm install failed. 1>&2
        exit /b 1
    )
)
exit /b 0

:setup
call :setup_backend || exit /b 1
call :setup_frontend || exit /b 1
echo Setup complete!
exit /b 0

:start
call :setup || exit /b 1
start "Smart Waste Backend" "backend\venv\Scripts\python.exe" -m backend.app || exit /b 1
start "Smart Waste Frontend" /d "frontend" cmd /k "npm start" || exit /b 1
echo Frontend:     http://localhost:3000
echo Backend:      http://localhost:5000
echo Health Check: http://localhost:5000/api/health
exit /b 0

:backend
call :setup_backend || exit /b 1
"backend\venv\Scripts\python.exe" -m backend.app
exit /b %errorlevel%

:frontend
call :setup_frontend || exit /b 1
call npm --prefix frontend start
exit /b %errorlevel%

:docker
call docker compose version >nul 2>&1
if errorlevel 1 (
    call docker-compose up --build
) else (
    call docker compose up --build
)
exit /b %errorlevel%
