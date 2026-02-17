# Backend Dockerfile
# This file tells Docker how to build the Python Backend environment.

# 1. Start with a slim (lightweight) version of Python 3.11
FROM python:3.11-slim

# 2. Set the working directory inside the container to /app
WORKDIR /app

# 3. Prevent Python from generating .pyc files (bytecode) and buffering output
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# 4. Install system dependencies required for building some Python packages (like psycopg2 for Postgres)
RUN apt-get update && apt-get install -y \
    gcc \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# 5. Copy the requirements file into the container
COPY requirements.txt .

# 6. Install the Python libraries listed in requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# 7. Copy the rest of the backend code into the container
COPY . .

# 8. Command to run the application is defined in docker-compose.yml
