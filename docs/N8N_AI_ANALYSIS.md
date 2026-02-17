# AI Analysis Integration - n8n Payload Structure

## Overview
The AI Analysis feature processes case files in the background using a worker pattern (similar to investigations). When triggered, it sends complete investigation data from all linked investigations to your n8n workflow for analysis.

## Background Processing
The AI analysis runs asynchronously:
1. User clicks "Generate Analysis" → Endpoint returns immediately with `QUEUED` status
2. Background worker prepares data and sends to n8n
3. Worker updates case with analysis result or error
4. Frontend polls to detect when analysis completes

## Webhook Endpoint
The backend sends data to: `N8N_AI_ANALYSIS_WEBHOOK_URL` (configured in `.env`)

Current default: `https://pentest-hub.smartcomply.com:5000/webhook/cyberhawk/case-analysis`

## Payload Structure

### Request (Sent to n8n)
```json
{
  "case_id": "uuid-string",
  "case_number": "NPF-2026-00001",
  "case_title": "Investigation Title",
  "primary_subject": "Subject Name",
  "aggregated_data": [
    {
      "id": "investigation-uuid",
      "query_type": "phone|nuban|email|nin|ip|social",
      "query_value": "08012345678",
      "status": "COMPLETED|PENDING|FAILED",
      "created_at": "2026-02-14T17:30:00",
      "result_data": {
        // FULL INVESTIGATION RESULTS
        // This contains ALL the data returned from the investigation workflow
        // Retrieved from the latest Result record in the results table
        // Including identity, physical, digital, financial, social, and case_summary
        "identity": { ... },
        "physical": { ... },
        "digital": { ... },
        "financial": { ... },
        "social": { ... },
        "case_summary": { ... }
      }
    },
    // ... more investigations
  ]
}
```

### Response (Expected from n8n)
Your n8n workflow should return JSON in one of these formats:

**Option 1: Structured JSON**
```json
{
  "summary": "Brief overview of the case analysis...",
  "key_findings": [
    "Finding 1",
    "Finding 2",
    "Finding 3"
  ],
  "recommendations": [
    "Recommendation 1",
    "Recommendation 2"
  ]
}
```

**Option 2: Markdown String**
```json
"# Intelligence Report\n\n## Summary\n...\n\n## Key Findings\n- Finding 1\n- Finding 2"
```

The frontend component `CaseAIAnalysis` handles both formats automatically.

## Key Changes Made

### 1. Backend (main.py)
- Changed payload parameter from `investigations` to `aggregated_data`
- Sends complete `result_data` for each investigation (not just metadata)
- Each investigation in the list contains the FULL investigation results

### 2. Frontend (Dashboard.jsx)
- Fixed query type detection logic
- **CRITICAL FIX**: Bank account numbers (11 digits) are now correctly classified as `nuban` instead of `nin`
- Detection order:
  1. Email
  2. Phone (Nigerian format)
  3. 10-digit NUBAN (bank account)
  4. 11-digit NUBAN (bank account) - **Changed from NIN**
  5. IP Address
  6. Social (fallback)

### 3. Query Type Classification Fix
**Before:**
- 11-digit numbers → Classified as NIN
- 10-digit numbers → Classified as NUBAN

**After:**
- 10-digit numbers → Classified as NUBAN
- 11-digit numbers → Classified as NUBAN (since bank accounts are more common in investigations)

**Note:** Nigerian bank accounts (NUBAN) are typically 10 digits, but some banks use 11 digits. For investigation purposes, we prioritize bank account classification over NIN.

## Testing Your n8n Workflow

1. Create a case file with multiple investigations
2. Click "Generate Analysis" in the case details view
3. Your n8n workflow receives the payload with `aggregated_data` containing all investigation details
4. Process the data with your AI model
5. Return the analysis in JSON format
6. The frontend displays the analysis in the case file

## Environment Variable
Ensure this is set in `backend/.env`:
```
N8N_AI_ANALYSIS_WEBHOOK_URL=https://pentest-hub.smartcomply.com:5000/webhook/cyberhawk/case-analysis
```

## API Workflow

### Trigger Analysis
**POST** `/api/cases/{case_id}/ai-analysis`

Response (immediate):
```json
{
  "message": "AI analysis started",
  "status": "QUEUED",
  "case_id": "uuid-string"
}
```

### Check Status/Results
**GET** `/api/cases/{case_id}/ai-analysis`

Response formats:

**While Processing:**
```json
{
  "analysis": {"status": "PROCESSING"},
  "timestamp": "2026-02-14T17:30:00"
}
```

**After Completion:**
```json
{
  "analysis": {
    "summary": "...",
    "key_findings": [...],
    "recommendations": [...]
  },
  "timestamp": "2026-02-14T17:35:00"
}
```

**On Failure:**
```json
{
  "analysis": {
    "status": "FAILED",
    "error": "Error message here"
  },
  "timestamp": "2026-02-14T17:32:00"
}
```
