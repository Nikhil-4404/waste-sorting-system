#!/bin/bash

# Smart Waste Sorting System - Startup Script
# This script starts both backend and frontend services

set -e

echo "🗑️  Smart Waste Sorting System - Startup"
echo "========================================"

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if running in Docker or locally
if [ -f "/.dockerenv" ]; then
    echo -e "${YELLOW}Running inside Docker container${NC}"
    DOCKER_MODE=true
else
    echo -e "${YELLOW}Running locally${NC}"
    DOCKER_MODE=false
fi

# Check Python version
echo -e "${BLUE}Checking Python version...${NC}"
python3 --version

# Check Node version
echo -e "${BLUE}Checking Node version...${NC}"
node --version
npm --version

# Function to setup backend
setup_backend() {
    echo -e "${BLUE}Setting up Backend...${NC}"
    
    if [ ! -d "backend" ]; then
        echo "Error: backend directory not found"
        exit 1
    fi
    
    cd backend
    
    # Create virtual environment if not exists
    if [ ! -d "venv" ] && [ "$DOCKER_MODE" = false ]; then
        echo "Creating virtual environment..."
        python3 -m venv venv
    fi
    
    # Activate virtual environment (local mode only)
    if [ "$DOCKER_MODE" = false ]; then
        source venv/bin/activate || . venv/Scripts/activate
    fi
    
    # Install requirements
    echo "Installing Python dependencies..."
    pip install -r requirements.txt
    
    # Create uploads directory
    mkdir -p uploads
    
    cd ..
}

# Function to setup frontend
setup_frontend() {
    echo -e "${BLUE}Setting up Frontend...${NC}"
    
    if [ ! -d "frontend" ]; then
        echo "Error: frontend directory not found"
        exit 1
    fi
    
    cd frontend
    
    # Install npm dependencies
    if [ ! -d "node_modules" ]; then
        echo "Installing Node dependencies..."
        npm install
    fi
    
    cd ..
}

# Function to start backend
start_backend() {
    echo -e "${GREEN}Starting Backend on http://localhost:5000${NC}"
    
    if [ "$DOCKER_MODE" = false ]; then
        cd backend
        source venv/bin/activate || . venv/Scripts/activate
        python app.py &
        BACKEND_PID=$!
        cd ..
    else
        cd backend
        python app.py &
        BACKEND_PID=$!
        cd ..
    fi
}

# Function to start frontend
start_frontend() {
    echo -e "${GREEN}Starting Frontend on http://localhost:3000${NC}"
    
    cd frontend
    npm start &
    FRONTEND_PID=$!
    cd ..
}

# Main execution
case "${1:-start}" in
    setup)
        echo "Setting up Smart Waste Sorting System..."
        setup_backend
        setup_frontend
        echo -e "${GREEN}Setup complete!${NC}"
        ;;
    
    start)
        echo "Starting Smart Waste Sorting System..."
        setup_backend
        setup_frontend
        
        # Create uploads directory
        mkdir -p backend/uploads
        
        # Start services
        start_backend
        start_frontend
        
        echo -e "${GREEN}✓ Backend started (PID: $BACKEND_PID)${NC}"
        echo -e "${GREEN}✓ Frontend started (PID: $FRONTEND_PID)${NC}"
        echo ""
        echo "📱 Access the application:"
        echo "   Frontend:  http://localhost:3000"
        echo "   Backend:   http://localhost:5000"
        echo "   API Docs:  http://localhost:5000/api/health"
        echo ""
        echo "Press Ctrl+C to stop services"
        
        # Wait for processes
        wait
        ;;
    
    backend)
        echo "Starting only Backend..."
        setup_backend
        mkdir -p backend/uploads
        start_backend
        echo -e "${GREEN}Backend started (PID: $BACKEND_PID)${NC}"
        echo "Access at: http://localhost:5000"
        wait
        ;;
    
    frontend)
        echo "Starting only Frontend..."
        setup_frontend
        start_frontend
        echo -e "${GREEN}Frontend started (PID: $FRONTEND_PID)${NC}"
        echo "Access at: http://localhost:3000"
        wait
        ;;
    
    docker)
        echo "Starting with Docker Compose..."
        docker-compose up --build
        ;;
    
    *)
        echo "Usage: $0 {setup|start|backend|frontend|docker}"
        echo ""
        echo "Commands:"
        echo "  setup     - Setup dependencies only"
        echo "  start     - Start both backend and frontend"
        echo "  backend   - Start only backend server"
        echo "  frontend  - Start only frontend server"
        echo "  docker    - Start using Docker Compose"
        exit 1
        ;;
esac
