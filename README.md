# 🦅 Cyberhawk Pro: Advanced Intelligence & Investigations Platform

[![License: Proprietary](https://img.shields.io/badge/License-Proprietary-red.svg)](LICENSE)
[![Frontend: React](https://img.shields.io/badge/Frontend-React-blue.svg)](https://reactjs.org/)
[![Backend: FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688.svg)](https://fastapi.tiangolo.com/)
[![Database: PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-336791.svg)](https://www.postgresql.org/)
[![Security: Nginx](https://img.shields.io/badge/Security-Nginx_Protected-brightgreen.svg)](https://nginx.org/)

**Cyberhawk Pro** is a high-performance intelligence platform designed for tactical investigations, open-source intelligence (OSINT), and collaborative case management. It provides field analysts and intelligence officers with a centralized interface to monitor targets, automate digital footprints, and perform AI-driven analysis.

---

## 🚀 Key Features

### 📡 Real-Time Dashboard
*   **Tactical Map**: Monitor investigation activity across Nigeria with interactive heatmap visualization.
*   **Activity Monitoring**: Real-time ticker of investigation statuses and hits.
*   **Quick Search**: Instant extraction and classification of targets (Email, Phone, IP, Social Media).

### ⚖️ Collaborative Case Management
*   **Case Folders**: Group multiple investigations into comprehensive dossiers.
*   **Versioned AI Analysis**: Generate and track multiple iterations of automated intelligence reports.
*   **Notes & Collaboration**: Integrated case notes for shared intelligence gathering.

### 🛡️ Global Watchlist
*   **Target Monitoring**: Add high-value subjects to a persistent monitor list.
*   **Intelligent Alerts**: Automated system-wide notifications and "WATCHLIST HIT" warnings if a monitored subject appears in any new investigation.
*   **Case-Insensitive Matching**: Robust fuzzy matching for names, social handles, and contact details.

### 🤖 Intelligence Engine
*   **Automated OSINT**: Integrated with n8n workers for deep-web and social intelligence harvesting.
*   **Forensic Evidence**: Detailed result viewing including metadata, signal intelligence (SIGINT), and physical mapping.

---

## 🛠️ Technology Stack

### Frontend
- **React 18** (Vite-powered)
- **Tailwind CSS** (Premium Tactical UI)
- **Framer Motion** (Subtle micro-animations)
- **Lucide-React** (Tactical iconography)
- **Chart.js & React-Simple-Maps** (Data visualization)

### Backend
- **Python 3.10+ / FastAPI**
- **SQLAlchemy** (ORM)
- **PostgreSQL 16** (Relational Database)
- **JWT Authentication** (Secure session management)

### Infrastructure & Security
- **Docker & Docker Compose** (Containerization)
- **Multi-stage Production Build** (Frontend minification)
- **Nginx Reverse Proxy**:
    - CSP (Content Security Policy)
    - HSTS (HTTP Strict Transport Security)
    - X-Frame-Options (Clickjacking protection)
    - XSS & Content-Sniffing protection

---

## 📦 Installation & Setup

### Local Development (Development Mode)
1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd cyberhawk
   ```
2. **Start the containers**:
   ```bash
   docker-compose up --build
   ```
3. **Access the environment**:
   - **Frontend**: [http://localhost:3000](http://localhost:3000)
   - **Backend API**: [http://localhost:8000/docs](http://localhost:8000/docs)

### Production Deployment (Optimized)
The production build uses a multi-stage Docker build to minify assets and serve them via Nginx on port 80.

1. **Configure Environment**: Update `docker-compose.yml` with your `SECRET_KEY` and target webhook URLs.
2. **Deploy**:
   ```bash
   docker-compose up -d --build
   ```
3. **Access**: [http://your-server-ip](http://your-server-ip) (Port 80)

---

## 📂 Project Structure

```text
cyberhawk/
├── backend/            # Python FastAPI Source
│   ├── main.py         # API Gateway & Logic
│   ├── auth.py         # JWT & Security Logic
│   ├── models.py       # Database Schemas
│   └── Dockerfile      # Backend Container Config
├── frontend/           # React Source
│   ├── src/            # Components & Logic
│   ├── nginx.conf      # Production Security Config
│   └── Dockerfile      # Production Multi-stage Build
├── db_scripts/         # Initial SQL Migrations
├── docker-compose.yml  # System Orchestration
└── DEPLOYMENT.md       # Detailed Deployment Guide
```

---

## 🔒 Security Policy
Cyberhawk is built with a "Security-First" approach.
- **Production Minification**: All frontend source maps are disabled in production.
- **JWT Protection**: Strong 256-bit encryption for all identity tokens.
- **Header Hardening**: Nginx prevents the site from being embedded or sniffed.
- **Audit Logs**: Every investigation and case modification is logged to the `audit_logs` table for compliance.

---

## ⚖️ License
Proprietary Platform. Unauthorized copying or redistribution of this software is strictly prohibited.
Created for the **Nigeria Police Force / Intelligence Command**.
