# CyberHawk Deployment Guide

## SSH Key Location
**Always use:** `cyberhawk\dev_key` 

**Current working directory:** `C:\Users\iyanu\.gemini\antigravity\scratch`

## Standard Deployment Commands

### Backend Deployment
```powershell
scp -i cyberhawk\dev_key -o StrictHostKeyChecking=no cyberhawk\backend\main.py dev@192.168.223.167:~/cyberhawk/backend/
ssh -i cyberhawk\dev_key -o StrictHostKeyChecking=no dev@192.168.223.167 "docker restart cyberhawk-backend"
```

### Frontend Deployment
```powershell
scp -i cyberhawk\dev_key -o StrictHostKeyChecking=no cyberhawk\frontend\src\components\[COMPONENT].jsx dev@192.168.223.167:~/cyberhawk/frontend/src/components/
ssh -i cyberhawk\dev_key -o StrictHostKeyChecking=no dev@192.168.223.167 "docker restart cyberhawk-frontend"
```

### Database Scripts
```powershell
scp -i cyberhawk\dev_key -o StrictHostKeyChecking=no cyberhawk\db_scripts\[SCRIPT].sql dev@192.168.223.167:~/
ssh -i cyberhawk\dev_key -o StrictHostKeyChecking=no dev@192.168.223.167 "docker exec cyberhawk-db psql -U cyberhawk -d cyberhawk -f ~/[SCRIPT].sql"
```

## Server Information
- **Host:** 192.168.223.167
- **User:** dev
- **Backend Container:** cyberhawk-backend
- **Frontend Container:** cyberhawk-frontend
- **Database Container:** cyberhawk-db

## AI Analysis Versioning (Updated)

### Implementation
- **Per-Case Versioning**: Each case file maintains its own version sequence (v1, v2, v3...)
- **Backend Calculation**: Version numbers are calculated dynamically in `GET /api/cases/{case_id}/ai-analyses`
- **Formula**: `version = total_analyses - index` (newest analysis gets highest version)

### Example
- Case A: v1, v2, v3, v4
- Case B: v1, v2, v3 (independent from Case A)
- Case C: v1, v2, v3, v4, v5, v6 (independent from others)
