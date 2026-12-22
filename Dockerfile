FROM python:3.12-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    libsm6 \
    libxext6 \
    libxrender1 \
    libglib2.0-0 \
    libgl1 \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

# Copy application code
COPY backend/ ./backend/
COPY ml_model/ ./ml_model/

RUN mkdir -p /app/uploads /app/data
ENV PYTHONPATH=/app
ENV UPLOAD_FOLDER=/app/uploads
ENV DATABASE_URL=sqlite:////app/data/waste_sorting.db

# Expose port
EXPOSE 5000

# Run the application
CMD ["python", "-m", "backend.app"]
