#!/bin/bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
echo "Smart Waste Sorting System - Startup"

setup_backend() {
    if [[ ! -f backend/requirements.txt ]]; then
        echo "Error: backend/requirements.txt not found." >&2
        exit 1
    fi

    if [[ -f /.dockerenv ]]; then
        backend_python=python3
    else
        case "$OSTYPE" in
            msys*|cygwin*) python_cmd=python; backend_python=backend/venv/Scripts/python.exe ;;
            *) python_cmd=python3; backend_python=backend/venv/bin/python ;;
        esac
        if [[ ! -x "$backend_python" ]]; then
            echo "Creating virtual environment..."
            "$python_cmd" -m venv backend/venv
        fi
    fi

    echo "Installing Python dependencies..."
    "$backend_python" -m pip install -r backend/requirements.txt
    mkdir -p backend/uploads
}

setup_frontend() {
    if [[ ! -f frontend/package.json ]]; then
        echo "Error: frontend/package.json not found." >&2
        exit 1
    fi
    if [[ ! -d frontend/node_modules ]]; then
        echo "Installing Node dependencies..."
        (cd frontend && npm install)
    fi
}

cleanup() {
    trap - EXIT INT TERM
    # Stop each service's process group, including npm's child processes.
    if [[ -n "${backend_pid:-}" ]]; then
        kill -TERM -- "-$backend_pid" 2>/dev/null || true
    fi
    if [[ -n "${frontend_pid:-}" ]]; then
        kill -TERM -- "-$frontend_pid" 2>/dev/null || true
    fi
    wait || true
}

case "${1:-start}" in
    setup)
        setup_backend
        setup_frontend
        echo "Setup complete!"
        ;;
    start)
        setup_backend
        setup_frontend
        # Give each background service its own process group.
        set -m
        trap cleanup EXIT
        trap 'exit 130' INT
        trap 'exit 143' TERM
        "$backend_python" -m backend.app &
        backend_pid=$!
        (cd frontend && exec npm start) &
        frontend_pid=$!

        echo "Frontend:     http://localhost:3000"
        echo "Backend:      http://localhost:5000"
        echo "Health Check: http://localhost:5000/api/health"
        echo "Press Ctrl+C to stop services"
        wait -n
        ;;
    backend)
        setup_backend
        exec "$backend_python" -m backend.app
        ;;
    frontend)
        setup_frontend
        cd frontend
        exec npm start
        ;;
    docker)
        if docker compose version >/dev/null 2>&1; then
            exec docker compose up --build
        fi
        exec docker-compose up --build
        ;;
    *)
        echo "Usage: $0 {setup|start|backend|frontend|docker}" >&2
        exit 1
        ;;
esac
