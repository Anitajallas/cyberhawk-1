# Case Files Feature - Implementation Summary

## Overview
The Case Files feature allows investigators to organize multiple investigations into cohesive case files. This represents a fundamental change from treating every investigation as a standalone case.

## Key Concepts

### Investigations vs. Case Files
- **Investigations**: Individual intelligence queries (phone lookup, NIN search, etc.)
- **Case Files**: Containers that group related investigations to build evidence against a subject

### Workflow
1. Investigators run individual investigations as before
2. Investigators create case files for specific subjects
3. Relevant investigations are linked to appropriate case files
4. One investigation can be linked to multiple cases if needed

## Database Structure

### New Tables

#### `cases` table
```sql
- id (VARCHAR, PRIMARY KEY)
- case_number (VARCHAR, UNIQUE) - Auto-generated (e.g., NPF-2026-00001)
- title (VARCHAR) - Human-readable case title
- description (TEXT) - Case description
- primary_subject (VARCHAR) - Main person the case is about
- status (VARCHAR) - OPEN, UNDER_INVESTIGATION, CLOSED, ARCHIVED
- created_by (INTEGER) - References users.id
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)
```

#### `case_investigations` table (Junction)
```sql
- id (SERIAL, PRIMARY KEY)
- case_id (VARCHAR) - References cases.id
- investigation_id (VARCHAR) - References investigations.id
- added_at (TIMESTAMP)
- notes (TEXT) - Optional notes about why investigation was linked
- UNIQUE constraint on (case_id, investigation_id)
```

## API Endpoints

### Case Management
- `GET /api/cases` - List all case files (with investigation counts)
- `POST /api/cases` - Create new case file
- `GET /api/cases/{case_id}` - Get case details with linked investigations
- `PUT /api/cases/{case_id}` - Update case details
- `DELETE /api/cases/{case_id}` - Delete case file

### Investigation Linking
- `POST /api/cases/{case_id}/investigations` - Link investigation to case
- `DELETE /api/cases/{case_id}/investigations/{investigation_id}` - Remove link

## Frontend Components

### Cases.jsx (Redesigned)
- No longer shows investigations directly
- Shows actual case files with:
  - Case number and title
  - Primary subject
  - Status badges
  - Investigation count
  - Create new case modal

### CaseDetails.jsx (New)
- Full case file view
- Edit case metadata
- List all linked investigations
- Add/remove investigations from case
- Navigate to individual investigations

### Updates to Existing Components
- `App.jsx`: Added route for `/cases/:id`
- `InvestigationDetails.jsx`: (Future) Will add button to link investigation to case

## User Experience Flow

```
Dashboard → Run Investigation → Investigation Completes

Cases Page → Create Case File
         → View Case Details
         → Add Investigations to Case
         → Manage Case Status (Open/Under Investigation/Closed/Archived)

Case Details → View/Edit Case Info
            → See All Linked Investigations
            → Click Investigation to View Full Report
            → Remove Investigations if Needed
```

## Technical Decisions

1. **Non-Breaking**: Existing investigations functionality remains unchanged
2. **Flexible Linking**: Investigations can exist without cases, and can be added to multiple cases
3. **Cascade Delete**: Deleting a case removes links but preserves investigations
4. **Auto Case Numbers**: Generated as NPF-{YEAR}-{COUNT}
5. **Status States**: OPEN → UNDER_INVESTIGATION → CLOSED → ARCHIVED

## Migration Notes
- All existing investigations remain in the system
- Users can gradually organize old investigations into new case files
- No data loss or breaking changes to existing workflows

## Future Enhancements
1. Add "Link to Case" button on Investigation Details page
2. Case file export (PDF with all linked investigations)
3. Case file sharing between officers
4. Case file templates for common investigation types
5. Timeline view showing all case activities

## Files Modified
- `backend/models.py` - Added Case and CaseInvestigation models
- `backend/main.py` - Added full CRUD endpoints for cases
- `frontend/src/components/Cases.jsx` - Complete rewrite
- `frontend/src/components/CaseDetails.jsx` - New component
- `frontend/src/App.jsx` - Added routes
- `db_scripts/add_cases.sql` - Migration script
