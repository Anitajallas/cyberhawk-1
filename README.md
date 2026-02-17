# Cyberhawk Pro: Deployment Guide

This folder contains the complete source code for the Cyberhawk Intelligence Platform.

## Architecture
- **Frontend**: React + Vite + Tailwind (Premium Dark UI)
- **Backend**: Python FastAPI (API Gateway & Authenitcation)
- **Database**: PostgreSQL 16
- **Intelligence Engine**: n8n (External connection)

## How to Run locally

1.  **Prerequisites**: Ensure Docker Desktop is installed and running.

2.  **Navigate to the project directory**:
    ```powershell
    cd C:\Users\iyanu\.gemini\antigravity\scratch\cyberhawk
    ```

3.  **Start the Application**:
    ```powershell
    docker-compose up --build
    ```
    *This may take a few minutes the first time as it downloads images.*

4.  **Access the App**:
    -   **Frontend (Login)**: [http://localhost:3000](http://localhost:3000)
    -   **Backend API Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)

## Default Credentials
-   **Email**: `anitajallas+24@gmail.com`
-   **Password**: `Jallas@1234`

## Connecting to n8n
To fully enable the intelligence features:
1.  Open `docker-compose.yml`.
2.  Update `N8N_WEBHOOK_URL` to point to your running n8n instance's webhook URL.
    -   If n8n is on your host machine, use `http://host.docker.internal:5678/...`
