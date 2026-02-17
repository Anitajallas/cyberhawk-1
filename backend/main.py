# Main Application Entrypoint (main.py)
# This is the heart of our Backend API.

from fastapi import FastAPI, Depends, HTTPException, status, BackgroundTasks, Request, File, UploadFile, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import shutil
import os
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, or_
from database import SessionLocal, engine, Base
import models
import auth
import n8n_client
from pydantic import BaseModel
from typing import Optional
import uuid
import json
import logging
import datetime
from datetime import timedelta

# Configure Logging
import re

def detect_investigation_type(value: str) -> Optional[str]:
    if not value:
        return None
    value = value.strip()
    
    # 1. Email
    if re.search(r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}', value):
        return 'email'
        
    # 2. Phone
    digits = re.sub(r'\D', '', value)
    if (value.startswith('0') or value.startswith('+') or value.startswith('234')) and len(digits) >= 10:
        return 'phone'

    # 3. IP Address
    if re.search(r'\b(?:\d{1,3}\.){3}\d{1,3}\b', value):
        return 'ip'

    # 4. 11 Digits (NIN/BVN) - prioritizes NIN for 11 digits
    if re.fullmatch(r'\d{11}', digits):
        return 'nin'

    # 5. 10 Digits (NUBAN)
    if re.fullmatch(r'\d{10}', digits):
        return 'nuban'

    # 6. Fallback: Assume Name/Entity if reasonable length
    if len(value) > 2:
        return 'entity'

    return None

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# 1. Initialize the Database Tables
models.Base.metadata.create_all(bind=engine)

# 2. Create the FastAPI App
app = FastAPI(title="Cyberhawk Pro API", version="1.0.0")

# Create uploads directory if not exists
UPLOAD_DIR = "uploads"
if not os.path.exists(UPLOAD_DIR):
    os.makedirs(UPLOAD_DIR)

# Mount uploads directory to serve files
app.mount("/api/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

# 3. Configure CORS (Cross-Origin Resource Sharing)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Dependency to get a database session per request
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# --- BACKGROUND WORKER ---

def create_notification(db: Session, user_id: int, title: str, message: str, type: str = "info", link: str = None):
    try:
        notif = models.Notification(
            id=str(uuid.uuid4()),
            user_id=user_id,
            title=title,
            message=message,
            type=type,
            link=link
        )
        db.add(notif)
        db.commit()
    except Exception as e:
        logger.error(f"Failed to create notification: {e}")

def log_audit_event(db: Session, user_id: int, action: str, resource_type: str = None, resource_id: str = None, ip_address: str = None, details: dict = None):
    try:
        audit_entry = models.AuditLog(
            user_id=user_id,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            ip_address=ip_address,
            details=details
        )
        db.add(audit_entry)
        db.commit()
    except Exception as e:
        logger.error(f"Failed to create audit log: {e}")

def process_investigation_worker(investigation_id: str, query_type: str, query_value: str):
    """
    Background task to handle n8n communication and result storage.
    """
    logger.info(f"Starting background worker for investigation {investigation_id}")
    db = SessionLocal() # Create a fresh session for the background thread
    
    try:
        # Fetch the investigation
        investigation = db.query(models.Investigation).filter(models.Investigation.id == investigation_id).first()
        if not investigation:
            logger.error(f"Investigation {investigation_id} not found in worker")
            return

        # Update status to PROCESSING
        investigation.status = "PROCESSING"
        db.commit()

        # Trigger n8n
        logger.info(f"Triggering n8n workflow for {investigation_id}...")
        n8n_response = n8n_client.trigger_workflow(
            query_type=query_type,
            query_value=query_value,
            investigation_id=investigation_id
        )
        logger.info(f"n8n response received: Status={n8n_response.get('status')}, Duration={n8n_response.get('duration')}")

        if n8n_response.get("status") == "success":
            investigation.status = "COMPLETED"
            
            # Parse result
            try:
                raw_response_text = n8n_response.get("response", "{}")
                # Parse logic if n8n returns a stringified JSON
                try:
                    parsed_data = json.loads(raw_response_text)
                except json.JSONDecodeError:
                    parsed_data = {"text": raw_response_text}

                # Helper to recursively fix JSON strings if n8n Double Encoded it
                if isinstance(parsed_data, str):
                    try:
                        parsed_data = json.loads(parsed_data)
                    except:
                        pass
                
                # Check if it's a list (n8n usually returns a list of items)
                if isinstance(parsed_data, list) and len(parsed_data) > 0:
                     # If the first item has a 'json' key (n8n standard output format), unwrap it
                    if 'json' in parsed_data[0]:
                         parsed_data = [item.get('json', item) for item in parsed_data]

                # Save Result
                result_entry = models.Result(
                    investigation_id=investigation_id,
                    raw_data=parsed_data
                )
                db.add(result_entry)
                
            except Exception as parse_error:
                logger.error(f"Parse error in worker: {parse_error}")
                investigation.status = "FAILED"
        else:
            investigation.status = "FAILED"
            
        if investigation.status == "COMPLETED":
            create_notification(
                db, 
                investigation.user_id, 
                "Investigation Completed", 
                f"Target: {investigation.query_value}", 
                "success", 
                f"/investigations/{investigation_id}"
            )
        elif investigation.status == "FAILED":
             create_notification(
                db, 
                investigation.user_id, 
                "Investigation Failed", 
                f"Target: {investigation.query_value}", 
                "error",
                f"/investigations/{investigation_id}"
            )

        db.commit()
        logger.info(f"Worker completed for {investigation_id} with final status: {investigation.status}")
        
    except Exception as e:
        logger.error(f"Background worker error for {investigation_id}: {str(e)}")
        investigation.status = "FAILED"
        db.commit()
    finally:
        db.close()

def process_ai_analysis_worker(case_id: str, analysis_id: int):
    """
    Background task to handle AI analysis for a case file.
    Updates the CaseAIAnalysis record and also the main Case record (for latest view).
    """
    logger.info(f"Starting AI analysis worker for case {case_id}, analysis {analysis_id}")
    db = SessionLocal()
    
    try:
        # Get the analysis record
        analysis_record = db.query(models.CaseAIAnalysis).filter(models.CaseAIAnalysis.id == analysis_id).first()
        if not analysis_record:
            logger.error(f"Analysis record {analysis_id} not found")
            return

        # Get the case
        case = db.query(models.Case).filter(models.Case.id == case_id).first()
        if not case:
            logger.error(f"Case {case_id} not found in AI analysis worker")
            analysis_record.status = "FAILED"
            analysis_record.error_message = "Case not found"
            db.commit()
            return
        
        # Update status to PROCESSING
        analysis_record.status = "PROCESSING"
        # Also update legacy fields for backward compatibility
        case.ai_analysis = {"status": "PROCESSING"}
        db.commit()
        
        # Get all linked investigations with their results
        case_investigations = db.query(models.CaseInvestigation).filter(
            models.CaseInvestigation.case_id == case_id
        ).options(
            joinedload(models.CaseInvestigation.investigation).joinedload(models.Investigation.results)
        ).all()
        
        # Get evidence
        case_evidence = db.query(models.Evidence).filter(models.Evidence.case_id == case_id).all()
        evidence_data = []
        for ev in case_evidence:
            evidence_data.append({
                "id": ev.id,
                "title": ev.title,
                "type": ev.type,
                "description": ev.description,
                "investigation_id": ev.investigation_id,
                "created_at": ev.created_at.isoformat() if ev.created_at else None
            })
        
        if not case_investigations and not case_evidence:
            logger.warning(f"No investigations or evidence found for case {case_id}")
            error_msg = "No investigations or evidence linked to this case"
            analysis_record.status = "FAILED"
            analysis_record.error_message = error_msg
            analysis_record.analysis_data = {"status": "FAILED", "error": error_msg}
            case.ai_analysis = {"status": "FAILED", "error": error_msg}
            db.commit()
            return
        
        # Prepare investigation data
        investigations_data = []
        investigation_ids = []
        
        for ci in case_investigations:
            inv = ci.investigation
            investigation_ids.append(inv.id)
            
            # Get the latest result (if any)
            result_data = None
            if inv.results and len(inv.results) > 0:
                latest_result = sorted(inv.results, key=lambda r: r.created_at, reverse=True)[0]
                result_data = latest_result.raw_data
            
            investigations_data.append({
                "id": inv.id,
                "query_type": inv.query_type,
                "query_value": inv.query_value,
                "status": inv.status,
                "created_at": inv.created_at.isoformat() if inv.created_at else None,
                "result_data": result_data
            })
            
        # Update snapshot info in analysis record
        analysis_record.investigation_count = len(investigations_data)
        analysis_record.evidence_count = len(evidence_data)
        analysis_record.investigation_ids = investigation_ids
        db.commit()
        
        # Prepare payload for n8n
        payload = {
            "case_id": case.id,
            "case_number": case.case_number,
            "case_title": case.title,
            "primary_subject": case.primary_subject,
            "aggregated_data": investigations_data,
            "evidence_data": evidence_data
        }
        
        # Call n8n AI analysis workflow
        logger.info(f"Sending case {case_id} to n8n AI analysis with {len(investigations_data)} investigations")
        ai_result = n8n_client.trigger_ai_analysis(payload)
        
        # Store the result in history
        analysis_record.analysis_data = ai_result
        analysis_record.status = "COMPLETED"
        analysis_record.created_at = datetime.datetime.utcnow() 
        
        # Notify User
        create_notification(
            db, 
            case.created_by, 
            "AI Analysis Ready", 
            f"Intelligence analysis for Case {case.case_number} has been generated.", 
            "info", 
            f"/cases/{case_id}"
        )

        db.commit()
        
        # Update latest view on Case
        case.ai_analysis = ai_result
        case.ai_analysis_timestamp = datetime.datetime.utcnow()
        
        db.commit()
        
        logger.info(f"AI analysis worker completed for case {case_id}")
        
    except Exception as e:
        logger.error(f"AI analysis worker error for case {case_id}: {str(e)}")
        # Re-fetch records to ensure we have valid session objects
        analysis_record = db.query(models.CaseAIAnalysis).filter(models.CaseAIAnalysis.id == analysis_id).first()
        case = db.query(models.Case).filter(models.Case.id == case_id).first()
        
        if analysis_record:
            analysis_record.status = "FAILED"
            analysis_record.error_message = str(e)
            analysis_record.analysis_data = {"status": "FAILED", "error": str(e)}
            
        if case:
            case.ai_analysis = {"status": "FAILED", "error": str(e)}
            case.ai_analysis_timestamp = datetime.datetime.utcnow()
            
        db.commit()
    finally:
        db.close()

# --- PYDANTIC MODELS FOR REQUEST/RESPONSE ---

class InvestigationUpdate(BaseModel):
    status: Optional[str] = None
    query_value: Optional[str] = None
    is_suspect: Optional[bool] = None

# --- API ENDPOINTS ---

@app.get("/")
def health_check():
    return {"status": "operational", "service": "Cyberhawk Intelligence Platform"}

# AUTH endpoints
@app.post("/auth/login")
def login(request: Request, credentials: auth.UserLogin, db: Session = Depends(get_db)):
    user = auth.authenticate_user(db, credentials.email, credentials.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password"
        )
    
    
    # Update last login
    user.last_login = datetime.datetime.utcnow()
    # Log Audit
    log_audit_event(
        db, 
        user.id, 
        "LOGIN", 
        ip_address=request.client.host,
        details={"email": user.email}
    )
    db.commit()

    access_token = auth.create_access_token(
        data={
            "sub": user.email, 
            "role": user.role,
            "last_login": user.last_login.isoformat() if user.last_login else None
        },
        expires_delta=timedelta(minutes=auth.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    return {"access_token": access_token, "token_type": "bearer"}

@app.post("/auth/register")
def register(credentials: auth.UserLogin, db: Session = Depends(get_db)):
    # Check if user exists
    existing_user = db.query(models.User).filter(models.User.email == credentials.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create new user
    hashed_password = auth.get_password_hash(credentials.password)
    new_user = models.User(
        email=credentials.email,
        hashed_password=hashed_password,
        role="analyst"
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    # Generate token
    access_token = auth.create_access_token(
        data={"sub": new_user.email, "role": new_user.role},
        expires_delta=timedelta(minutes=auth.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    return {"access_token": access_token, "token_type": "bearer", "message": "User created successfully"}

# --- NOTIFICATION ENDPOINTS ---

@app.get("/api/notifications")
def get_notifications(
    unread_only: bool = False,
    limit: int = 50,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(models.Notification).filter(models.Notification.user_id == current_user.id)
    if unread_only:
        query = query.filter(models.Notification.is_read == False)
    
    notifications = query.order_by(models.Notification.created_at.desc()).limit(limit).all()
    
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "VIEW_NOTIFICATIONS", 
        details={"count": len(notifications), "unread_only": unread_only}
    )
    
    return notifications

# --- AUDIT LOG ENDPOINTS ---

@app.get("/api/admin/audit-logs")
def get_audit_logs(
    limit: int = 100,
    skip: int = 0,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    if not current_user.role or "ADMIN" not in current_user.role.upper():
         raise HTTPException(status_code=403, detail="Admin privilege required")
    
    logs = db.query(models.AuditLog)\
        .order_by(models.AuditLog.timestamp.desc())\
        .offset(skip).limit(limit).all()
        
    # Enrich with user info
    result = []
    for log in logs:
        user = db.query(models.User).filter(models.User.id == log.user_id).first()
        log_dict = {
            "id": log.id,
            "user_email": user.email if user else "Unknown",
            "action": log.action,
            "resource_type": log.resource_type,
            "resource_id": log.resource_id,
            "ip_address": log.ip_address,
            "details": log.details,
            "timestamp": log.timestamp
        }
        result.append(log_dict)
        
    return result

@app.put("/api/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    notif = db.query(models.Notification).filter(
        models.Notification.id == notification_id,
        models.Notification.user_id == current_user.id
    ).first()
    if notif:
        notif.is_read = True
        db.commit()
    return {"message": "Marked as read"}

@app.post("/api/notifications/mark-all-read")
def mark_all_notifications_read(
     current_user: models.User = Depends(auth.get_current_user),
     db: Session = Depends(get_db)
):
    db.query(models.Notification).filter(
        models.Notification.user_id == current_user.id,
        models.Notification.is_read == False
    ).update({"is_read": True})
    db.commit()
    return {"message": "All marked as read"}

# --- INVESTIGATION ENDPOINTS ---

@app.post("/api/investigate")
def create_investigation(
    request: Request,
    payload: models.InvestigationCreate, 
    background_tasks: BackgroundTasks,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    investigation_id = str(uuid.uuid4())
    is_suspect = False

    # Normalize search parameters for matching
    search_type = payload.type.strip().lower()
    search_value = payload.value.strip().lower()

    # Check Watchlist with fuzzy/normalized matching
    # We bridge 'social' search type to 'NAME' watchlist type
    type_filters = [func.lower(models.WatchlistSubject.type) == search_type]
    if search_type == 'social':
        type_filters.append(func.lower(models.WatchlistSubject.type) == 'name')

    watchlist_hit = db.query(models.WatchlistSubject).filter(
        or_(*type_filters),
        func.lower(models.WatchlistSubject.value) == search_value
    ).first()

    if watchlist_hit:
        is_suspect = True
        logger.warning(f"WATCHLIST HIT: {payload.value} (Type: {payload.type}) matches watchlist item {watchlist_hit.id} ({watchlist_hit.value})")
        
        # Notify the user who added it (if different from current)
        if watchlist_hit.added_by != current_user.id:
            db.add(models.Notification(
                user_id=watchlist_hit.added_by,
                title="Watchlist Alert",
                message=f"A new investigation has been started for your watched subject: {payload.value}",
                type="warning",
                link=f"/investigations/{investigation_id}"
            ))
        
        # Notify current user
        db.add(models.Notification(
            user_id=current_user.id,
            title="Watchlist Hit",
            message=f"The subject you are investigating ({payload.value}) is on the watchlist.",
            type="warning",
            link=f"/investigations/{investigation_id}"
        ))

    new_investigation = models.Investigation(
        id=investigation_id,
        user_id=current_user.id,
        query_type=payload.type,
        query_value=payload.value,
        status="PENDING",
        is_suspect=is_suspect
    )
    db.add(new_investigation)
    
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "START_INVESTIGATION", 
        resource_type="investigation", 
        resource_id=investigation_id,
        ip_address=request.client.host,
        details={
            "query_type": payload.type, 
            "query_value": payload.value,
            "watchlist_hit": bool(watchlist_hit)
        }
    )
    
    db.commit()
    db.refresh(new_investigation)
    
    # Queue background task
    background_tasks.add_task(
        process_investigation_worker,
        investigation_id,
        payload.type,
        payload.value
    )
    
    logger.info(f"Investigation {investigation_id} created and queued")
    return {"id": investigation_id, "status": "PENDING", "message": "Investigation queued", "watchlist_hit": bool(watchlist_hit)}


class InvestigationSearch(BaseModel):
    query: str

@app.post("/api/investigations/search")
def search_investigations(
    payload: InvestigationSearch,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    # Find existing COMPLETED investigations for this query value (case-insensitive)
    existing = db.query(models.Investigation)\
        .filter(
            func.lower(models.Investigation.query_value) == payload.query.strip().lower(),
            models.Investigation.user_id == current_user.id
        )\
        .order_by(models.Investigation.created_at.desc())\
        .first()
        
    if existing:
        return {
            "found": True, 
            "id": existing.id, 
            "created_at": existing.created_at,
            "status": existing.status
        }
    return {"found": False}



@app.get("/api/history")
def get_history(
    skip: int = 0, 
    limit: int = 20, 
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    history = db.query(models.Investigation)\
        .filter(models.Investigation.user_id == current_user.id)\
        .order_by(models.Investigation.created_at.desc())\
        .offset(skip).limit(limit).all()
        
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "VIEW_HISTORY", 
        details={"skip": skip, "limit": limit, "count": len(history)}
    )
    
    return history

@app.get("/api/investigations/{investigation_id}")
def get_investigation(
    investigation_id: str,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    # Eager load results
    item = db.query(models.Investigation)\
        .options(joinedload(models.Investigation.results))\
        .filter(
            models.Investigation.id == investigation_id,
            models.Investigation.user_id == current_user.id
        ).first()
        
    if not item:
        raise HTTPException(status_code=404, detail="Investigation not found")
        
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "VIEW_INVESTIGATION", 
        resource_type="investigation", 
        resource_id=investigation_id,
        details={"query_value": item.query_value, "status": item.status}
    )
    
    return item

@app.put("/api/investigations/{investigation_id}")
def update_investigation(
    investigation_id: str,
    update_data: InvestigationUpdate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    item = db.query(models.Investigation).filter(
        models.Investigation.id == investigation_id,
        models.Investigation.user_id == current_user.id
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Investigation not found")
    
    if update_data.status:
        item.status = update_data.status
    if update_data.query_value:
        item.query_value = update_data.query_value
    if update_data.is_suspect is not None:
        item.is_suspect = update_data.is_suspect
        
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "UPDATE_INVESTIGATION", 
        resource_type="investigation", 
        resource_id=investigation_id,
        details={"updated_fields": update_data.dict(exclude_unset=True)}
    )
    
    db.commit()
    db.refresh(item)
    return item

@app.delete("/api/investigations/{investigation_id}")
def delete_investigation(
    request: Request,
    investigation_id: str,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    item = db.query(models.Investigation).filter(
        models.Investigation.id == investigation_id,
        models.Investigation.user_id == current_user.id
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Investigation not found")
    
    db.delete(item)
    
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "DELETE_INVESTIGATION", 
        resource_type="investigation", 
        resource_id=investigation_id,
        ip_address=request.client.host,
        details={"query_value": item.query_value}
    )
    
    db.commit()
    return {"message": "Investigation securely deleted"}

# --- CASE FILE ENDPOINTS ---

@app.get("/api/cases")
def get_cases(
    skip: int = 0,
    limit: int = 50,
    status: Optional[str] = None,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """List all case files for the current user (created by them OR assigned to them)"""
    # Show cases user created OR cases assigned to them
    query = db.query(models.Case).filter(
        (models.Case.created_by == current_user.id) | 
        (models.Case.assigned_to == current_user.id)
    )
    
    if status:
        query = query.filter(models.Case.status == status)
    
    cases = query.order_by(models.Case.created_at.desc()).offset(skip).limit(limit).all()
    
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "VIEW_CASES", 
        details={"status_filter": status, "count": len(cases)}
    )
    
    # Enrich with investigation count
    result = []
    for case in cases:
        investigation_count = db.query(func.count(models.CaseInvestigation.id))\
            .filter(models.CaseInvestigation.case_id == case.id).scalar()
        
        case_dict = {
            "id": case.id,
            "case_number": case.case_number,
            "title": case.title,
            "description": case.description,
            "primary_subject": case.primary_subject,
            "status": case.status,
            "created_at": case.created_at,
            "updated_at": case.updated_at,
            "investigation_count": investigation_count
        }
        result.append(case_dict)
    
    return result

@app.post("/api/cases")
def create_case(
    request: Request,
    payload: models.CaseCreate,
    background_tasks: BackgroundTasks,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """Create a new case file"""
    # Generate unique case number
    year = datetime.datetime.now().year
    case_count = db.query(func.count(models.Case.id))\
        .filter(models.Case.created_by == current_user.id).scalar()
    case_number = f"NPF-{year}-{case_count + 1:05d}"
    
    new_case = models.Case(
        id=str(uuid.uuid4()),
        case_number=case_number,
        title=payload.title,
        description=payload.description,
        primary_subject=payload.primary_subject,
        created_by=current_user.id
    )
    
    db.add(new_case)
    
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "CREATE_CASE", 
        resource_type="case", 
        resource_id=new_case.id,
        ip_address=request.client.host,
        details={"case_number": case_number, "title": payload.title}
    )
    
    db.commit()
    db.refresh(new_case)
    
    # Auto-investigate primary subject if it's a valid identifier
    inv_type = detect_investigation_type(payload.primary_subject)
    if inv_type:
        logger.info(f"Auto-triggering investigation for primary subject: {payload.primary_subject} ({inv_type})")
        
        investigation_id = str(uuid.uuid4())
        new_investigation = models.Investigation(
            id=investigation_id,
            user_id=current_user.id,
            query_type=inv_type,
            query_value=payload.primary_subject,
            status="PENDING"
        )
        db.add(new_investigation)
        
        # Link to case
        link = models.CaseInvestigation(
            case_id=new_case.id,
            investigation_id=investigation_id,
            notes="Auto-generated from Primary Subject"
        )
        db.add(link)
        
        # Update case timestamp
        new_case.updated_at = func.now()
        
        db.commit()
        
        # Queue background task
        background_tasks.add_task(
            process_investigation_worker,
            investigation_id,
            inv_type,
            payload.primary_subject
        )
    
    return {
        "id": new_case.id,
        "case_number": new_case.case_number,
        "title": new_case.title,
        "status": new_case.status,
        "message": "Case file created successfully" + (" (Investigation started)" if inv_type else "")
    }

@app.get("/api/cases/{case_id}")
def get_case_details(
    case_id: str,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """Get detailed information about a case including all linked investigations"""
    case = db.query(models.Case).filter(
        models.Case.id == case_id
    ).first()
    
    if not case:
        raise HTTPException(status_code=404, detail="Case file not found")
    
    # Get linked investigations
    case_invs = db.query(models.CaseInvestigation)\
        .filter(models.CaseInvestigation.case_id == case_id)\
        .options(joinedload(models.CaseInvestigation.investigation))\
        .all()
    
    investigations = []
    for ci in case_invs:
        inv = ci.investigation
        investigations.append({
            "id": inv.id,
            "query_type": inv.query_type,
            "query_value": inv.query_value,
            "status": inv.status,
            "is_suspect": inv.is_suspect,
            "created_at": inv.created_at,
            "added_to_case_at": ci.added_at,
            "notes": ci.notes
        })

    # Get evidence
    evidence_items = db.query(models.Evidence).filter(models.Evidence.case_id == case_id).all()
    evidence_list = []
    for ev in evidence_items:
        evidence_list.append({
            "id": ev.id,
            "title": ev.title,
            "type": ev.type,
            "description": ev.description,
            "investigation_id": ev.investigation_id,
            "created_at": ev.created_at,
            "created_by": ev.created_by,
            # Return file info
            "file_path": ev.file_path,
            "file_filename": ev.file_filename,
            "file_size": ev.file_size,
            "file_type": ev.file_type
        })
    
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "VIEW_CASE_DETAILS", 
        resource_type="case", 
        resource_id=case_id,
        details={"case_number": case.case_number, "title": case.title}
    )
    
    # Enrich with creator info
    creator = db.query(models.User).filter(models.User.id == case.created_by).first()
    creator_email = creator.email if creator else None
    creator_role = creator.role if creator else None
    
    # Enrich with assignee info if assigned
    assignee_email = None
    assignee_role = None
    if case.assigned_to:
        assignee = db.query(models.User).filter(models.User.id == case.assigned_to).first()
        if assignee:
            assignee_email = assignee.email
            assignee_role = assignee.role
    
    return {
        "id": case.id,
        "case_number": case.case_number,
        "title": case.title,
        "description": case.description,
        "primary_subject": case.primary_subject,
        "status": case.status,
        "created_at": case.created_at,
        "updated_at": case.updated_at,
        "created_by": case.created_by,
        "assigned_to": case.assigned_to,
        "creator_email": creator_email,
        "creator_role": creator_role,
        "assignee_email": assignee_email,
        "assignee_role": assignee_role,
        "investigations": investigations,
        "evidence": evidence_list
    }

@app.put("/api/cases/{case_id}")
def update_case(
    case_id: str,
    payload: models.CaseUpdate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """Update case file details"""
    case = db.query(models.Case).filter(
        models.Case.id == case_id,
        models.Case.created_by == current_user.id
    ).first()
    
    if not case:
        raise HTTPException(status_code=404, detail="Case file not found")
    
    if payload.title:
        case.title = payload.title
    if payload.description is not None:
        case.description = payload.description
    if payload.status:
        case.status = payload.status
    
    case.updated_at = func.now()
    db.commit()
    db.refresh(case)
    
    return {"message": "Case updated successfully", "case": case}

@app.post("/api/cases/{case_id}/investigations")
def add_investigation_to_case(
    case_id: str,
    payload: models.AddInvestigationToCase,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """Link an investigation to a case file"""
    # Verify case exists and belongs to user
    case = db.query(models.Case).filter(
        models.Case.id == case_id,
        models.Case.created_by == current_user.id
    ).first()
    
    if not case:
        raise HTTPException(status_code=404, detail="Case file not found")
    
    # Verify investigation exists and belongs to user
    investigation = db.query(models.Investigation).filter(
        models.Investigation.id == payload.investigation_id,
        models.Investigation.user_id == current_user.id
    ).first()
    
    if not investigation:
        raise HTTPException(status_code=404, detail="Investigation not found")
    
    # Check if already linked
    existing = db.query(models.CaseInvestigation).filter(
        models.CaseInvestigation.case_id == case_id,
        models.CaseInvestigation.investigation_id == payload.investigation_id
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Investigation already linked to this case")
    
    # Create link
    link = models.CaseInvestigation(
        case_id=case_id,
        investigation_id=payload.investigation_id,
        notes=payload.notes
    )
    
    db.add(link)
    case.updated_at = func.now()
    
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "LINK_INVESTIGATION_TO_CASE", 
        resource_type="case", 
        resource_id=case_id,
        details={"investigation_id": payload.investigation_id, "case_number": case.case_number}
    )
    
    db.commit()
    
    return {"message": "Investigation added to case successfully"}

@app.delete("/api/cases/{case_id}/investigations/{investigation_id}")
def remove_investigation_from_case(
    case_id: str,
    investigation_id: str,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """Remove an investigation from a case file"""
    # Verify case belongs to user
    case = db.query(models.Case).filter(
        models.Case.id == case_id,
        models.Case.created_by == current_user.id
    ).first()
    
    if not case:
        raise HTTPException(status_code=404, detail="Case file not found")
    
    # Find the link
    link = db.query(models.CaseInvestigation).filter(
        models.CaseInvestigation.case_id == case_id,
        models.CaseInvestigation.investigation_id == investigation_id
    ).first()
    
    if not link:
        raise HTTPException(status_code=404, detail="Investigation not linked to this case")
    
    db.delete(link)
    case.updated_at = func.now()
    db.commit()
    
    return {"message": "Investigation removed from case"}

@app.delete("/api/cases/{case_id}")
def delete_case(
    request: Request,
    case_id: str,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a case file (investigations remain but are unlinked)"""
    case = db.query(models.Case).filter(
        models.Case.id == case_id,
        models.Case.created_by == current_user.id
    ).first()
    
    if not case:
        raise HTTPException(status_code=404, detail="Case file not found")
    
    # Save details before deletion for audit
    case_title = case.title
    
    db.delete(case)
    
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "DELETE_CASE", 
        resource_type="case", 
        resource_id=case_id,
        ip_address=request.client.host,
        details={"title": case_title}
    )
    
    db.commit()
    
    return {"message": "Case file deleted successfully"}

# --- EVIDENCE ENDPOINTS ---

@app.post("/api/cases/{case_id}/evidence/upload")
def upload_evidence(
    request: Request,
    case_id: str,
    title: str = Form(...),
    type: str = Form("general"),
    description: str = Form(None),
    investigation_id: str = Form(None),
    file: UploadFile = File(None),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """
    Create evidence with optional file attachment.
    Using Form data allows uploading files + metadata in one request.
    """
    # Verify case exists
    case = db.query(models.Case).filter(models.Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    file_path = None
    file_filename = None
    file_size = None
    file_type = None

    if file:
        file_filename = file.filename
        file_type = file.content_type
        # Create unique filename
        filename = f"{uuid.uuid4()}_{file.filename}"
        server_path = os.path.join(UPLOAD_DIR, filename)
        
        with open(server_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        file_size = os.path.getsize(server_path)
        # Store relative path for serving (API relative)
        file_path = f"api/uploads/{filename}"

    new_evidence = models.Evidence(
        case_id=case_id,
        created_by=current_user.id,
        title=title,
        type=type,
        investigation_id=investigation_id, # Optional link
        description=description,
        file_path=file_path,
        file_filename=file_filename,
        file_size=file_size,
        file_type=file_type
    )
    db.add(new_evidence)
    
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "ADD_EVIDENCE_FILE", 
        resource_type="evidence", 
        resource_id=new_evidence.id,
        ip_address=request.client.host,
        details={"title": title, "case_id": case_id, "has_file": bool(file)}
    )
    
    case.updated_at = func.now()
    db.commit()
    db.refresh(new_evidence)
    return new_evidence

@app.get("/api/evidence/{evidence_id}/custody")
def get_custody_logs(
    evidence_id: str,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    # Verify evidence exists
    evidence = db.query(models.Evidence).filter(models.Evidence.id == evidence_id).first()
    if not evidence:
         raise HTTPException(status_code=404, detail="Evidence not found")

    logs = db.query(models.ChainOfCustody)\
        .filter(models.ChainOfCustody.evidence_id == evidence_id)\
        .options(joinedload(models.ChainOfCustody.logger), joinedload(models.ChainOfCustody.receiver))\
        .order_by(models.ChainOfCustody.timestamp.desc())\
        .all()
    
    # Format response to include user details
    result = []
    for log in logs:
        result.append({
            "id": log.id,
            "action": log.action,
            "timestamp": log.timestamp,
            "location": log.location,
            "notes": log.notes,
            "logged_by": {
                "email": log.logger.email if log.logger else "Unknown"
            },
            "received_by": {
                "email": log.receiver.email if log.receiver else None
            } if log.received_by else None
        })
        
    return result

@app.post("/api/evidence/{evidence_id}/custody")
def add_custody_log(
    evidence_id: str,
    payload: models.ChainOfCustodyCreate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    # Verify evidence exists
    evidence = db.query(models.Evidence).filter(models.Evidence.id == evidence_id).first()
    if not evidence:
         raise HTTPException(status_code=404, detail="Evidence not found")
         
    # Resolve received_by if email provided
    received_by_id = None
    if payload.received_by_email:
        receiver = db.query(models.User).filter(models.User.email == payload.received_by_email).first()
        if not receiver:
             raise HTTPException(status_code=400, detail="Receiver email not found")
        received_by_id = receiver.id

    new_log = models.ChainOfCustody(
        evidence_id=evidence_id,
        logged_by=current_user.id,
        received_by=received_by_id,
        action=payload.action,
        location=payload.location,
        notes=payload.notes
    )
    db.add(new_log)
    
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "LOG_CUSTODY", 
        resource_type="evidence", 
        resource_id=evidence_id,
        details={"action": payload.action, "location": payload.location}
    )

    db.commit()
    db.refresh(new_log)
    
    return new_log

@app.post("/api/cases/{case_id}/evidence")
def add_evidence(
    request: Request,
    case_id: str,
    payload: models.EvidenceCreate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    case = db.query(models.Case).filter(models.Case.id == case_id, models.Case.created_by == current_user.id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    new_evidence = models.Evidence(
        case_id=case_id,
        created_by=current_user.id,
        title=payload.title,
        type=payload.type,
        description=payload.description,
        investigation_id=payload.investigation_id,
        metadata_json=payload.metadata_json
    )
    db.add(new_evidence)
    
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "ADD_EVIDENCE", 
        resource_type="evidence", 
        resource_id=new_evidence.id,
        ip_address=request.client.host,
        details={"title": payload.title, "case_id": case_id, "type": payload.type}
    )
    
    # Update case timestamp
    case.updated_at = func.now()
    
    db.commit()
    db.refresh(new_evidence)
    return new_evidence

@app.get("/api/evidence/recent")
def get_recent_evidence(
    limit: int = 50,
    current_user: models.User = Depends(auth.get_current_user), # Any auth user can see recent evidence? Ideally restricted but for lab use okay.
    db: Session = Depends(get_db)
):
    """
    Get recent evidence items globally for the Forensics Lab queue.
    """
    # Verify permission - maybe restrict to admin or forensic role? for now all analysts have access.
    evidence_items = db.query(models.Evidence).order_by(models.Evidence.created_at.desc()).limit(limit).all()
    
    # We might want to join with Case to get case number?
    results = []
    for ev in evidence_items:
        # manual join for simplicity or use joinedload if relationship set up
        # ev.case is available but lazy loaded.
        case_ref = ev.case
        results.append({
            "id": ev.id,
            "title": ev.title,
            "type": ev.type,
            "description": ev.description,
            "created_at": ev.created_at,
            "case_id": ev.case_id,
            "case_number": case_ref.case_number if case_ref else "UNKNOWN",
            "metadata_json": ev.metadata_json,
            "status": "PROCESSED" if (ev.hash_md5 or ev.metadata_json) else "PENDING"
        })
        
    return results

@app.delete("/api/cases/{case_id}/evidence/{evidence_id}")
def delete_evidence(
    request: Request,
    case_id: str,
    evidence_id: str,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    case = db.query(models.Case).filter(models.Case.id == case_id, models.Case.created_by == current_user.id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
        
    evidence = db.query(models.Evidence).filter(
        models.Evidence.id == evidence_id,
        models.Evidence.case_id == case_id
    ).first()
    
    if not evidence:
         raise HTTPException(status_code=404, detail="Evidence not found")

    # Save title for audit
    evidence_title = evidence.title
    
    db.delete(evidence)
    
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "DELETE_EVIDENCE", 
        resource_type="evidence", 
        resource_id=evidence_id,
        ip_address=request.client.host,
        details={"title": evidence_title, "case_id": case_id}
    )
    
    # Update case timestamp
    case.updated_at = func.now()
    
    db.commit()
    return {"message": "Evidence deleted"}

@app.post("/api/evidence/{evidence_id}/analyze")
def analyze_evidence(
    evidence_id: str,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """
    Simulate value-added forensic analysis (Deep Scan).
    Generates cryptographic hashes and updates the record.
    """
    evidence = db.query(models.Evidence).filter(models.Evidence.id == evidence_id).first()
    if not evidence:
        raise HTTPException(status_code=404, detail="Evidence not found")

    # Simulate processing time or logic
    # In a real app, this would hash the actual file on disk/S3
    import hashlib
    
    # Generate deterministic mock hashes based on ID/Title if actual file not present
    mock_content = f"{evidence.title}{evidence.id}{evidence.created_at}".encode('utf-8')
    md5_hash = hashlib.md5(mock_content).hexdigest()
    sha256_hash = hashlib.sha256(mock_content).hexdigest()
    
    # Update DB
    evidence.hash_md5 = md5_hash
    evidence.hash_sha256 = sha256_hash
    
    # Update metadata with analysis info
    if evidence.metadata_json is None:
        evidence.metadata_json = {}
    
    # Ensure it's a dict (SQLAlchemy might return None or dict)
    if isinstance(evidence.metadata_json, dict):
        new_meta = evidence.metadata_json.copy()
    else:
        new_meta = {}
        
    new_meta['analysis_timestamp'] = str(datetime.datetime.now())
    new_meta['analyzed_by'] = current_user.email
    new_meta['encryption_detected'] = False # Mock result
    
    evidence.metadata_json = new_meta
    
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "FORENSIC_ANALYSIS", 
        resource_type="evidence", 
        resource_id=evidence_id,
        details={"hashes_generated": True}
    )
    
    db.commit()
    db.refresh(evidence)
    
    return evidence

# --- AI ANALYSIS ENDPOINTS ---

@app.post("/api/cases/{case_id}/ai-analysis")
def trigger_ai_analysis_endpoint(
    case_id: str, 
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db), 
    current_user: models.User = Depends(auth.get_current_user)
):
    """
    Trigger AI analysis for a case by queuing a background task.
    Creates a new history record and returns immediately.
    """
    # 1. Verify the case exists and user has access
    case = db.query(models.Case).filter(
        models.Case.id == case_id,
        models.Case.created_by == current_user.id
    ).first()
    
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    # 2. Check if there are investigations
    case_investigations_count = db.query(func.count(models.CaseInvestigation.id)).filter(
        models.CaseInvestigation.case_id == case_id
    ).scalar()

    evidence_count = db.query(func.count(models.Evidence.id)).filter(
        models.Evidence.case_id == case_id
    ).scalar()
    
    if case_investigations_count == 0 and evidence_count == 0:
        raise HTTPException(status_code=400, detail="No investigations or evidence linked to this case")
    
    # 3. Create history record
    new_analysis = models.CaseAIAnalysis(
        case_id=case_id,
        created_by=current_user.id,
        analysis_data={"status": "QUEUED"},
        status="QUEUED",
        investigation_count=case_investigations_count,
        evidence_count=evidence_count,
        # investigations_ids will be populated by worker to ensure accuracy at run time
        investigation_ids=[] 
    )
    db.add(new_analysis)
    
    # 4. Update case status
    case.ai_analysis = {"status": "QUEUED"}
    case.ai_analysis_timestamp = datetime.datetime.utcnow()
    
    db.commit()
    db.refresh(new_analysis)
    
    # 5. Queue background task
    background_tasks.add_task(process_ai_analysis_worker, case_id, new_analysis.id)
    
    # Audit log
    log_audit_event(
        db, 
        current_user.id, 
        "TRIGGER_AI_ANALYSIS", 
        resource_type="case", 
        resource_id=case_id,
        details={"analysis_id": new_analysis.id, "case_number": case.case_number}
    )
    
    logger.info(f"AI analysis queued for case {case_id}, analysis id {new_analysis.id}")
    
    return {
        "message": "AI analysis started",
        "status": "QUEUED",
        "case_id": case_id,
        "analysis_id": new_analysis.id
    }

@app.get("/api/cases/{case_id}/ai-analyses")
def get_ai_analysis_history(
    case_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """List all AI analyses for a case with per-case version numbers"""
    # Verify access
    case = db.query(models.Case).filter(
        models.Case.id == case_id,
        models.Case.created_by == current_user.id
    ).first()
    
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    history = db.query(models.CaseAIAnalysis)\
        .filter(models.CaseAIAnalysis.case_id == case_id)\
        .order_by(models.CaseAIAnalysis.created_at.desc())\
        .all()
    
    # Calculate per-case version numbers (newest = highest version)
    total = len(history)
    result = []
    for index, item in enumerate(history):
        # Convert to dict and add version number
        # Latest item (index 0) gets highest version number
        version = total - index
        result.append({
            "id": item.id,
            "case_id": item.case_id,
            "analysis_data": item.analysis_data,
            "created_by": item.created_by,
            "created_at": item.created_at,
            "investigation_count": item.investigation_count,
            "evidence_count": item.evidence_count,
            "investigation_ids": item.investigation_ids,
            "status": item.analysis_data.get("status", "COMPLETED") if item.analysis_data else "COMPLETED",
            "version": version  # Per-case version number
        })
        
    return result

@app.get("/api/cases/{case_id}/ai-analysis")
def get_latest_ai_analysis(case_id: str, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    """
    Get the latest AI analysis for a case.
    """
    case = db.query(models.Case).filter(models.Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    # Try to get from history table first (more reliable)
    latest = db.query(models.CaseAIAnalysis)\
        .filter(models.CaseAIAnalysis.case_id == case_id)\
        .order_by(models.CaseAIAnalysis.created_at.desc())\
        .first()
        
    if latest:
        return {
            "analysis": latest.analysis_data,
            "timestamp": latest.created_at.isoformat() if latest.created_at else None,
            "analysis_id": latest.id
        }
    
    # Fallback to legacy field
    if not case.ai_analysis:
        raise HTTPException(status_code=404, detail="No AI analysis available for this case")
    
    return {
        "analysis": case.ai_analysis,
        "timestamp": case.ai_analysis_timestamp.isoformat() if case.ai_analysis_timestamp else None
    }

@app.get("/api/admin/audit-logs")
def get_audit_logs(
    limit: int = 100,
    current_user: models.User = Depends(auth.require_admin),
    db: Session = Depends(get_db)
):
    """
    Retrieve system audit logs. Admin only.
    """
    logs = db.query(models.AuditLog).order_by(models.AuditLog.timestamp.desc()).limit(limit).all()
    
    # Enrich with user email for display
    # Note: efficient way is to join, but for simplicity we can do a quick lookup or just let frontend handle if user object is embedded
    # The frontend expects 'user_email' in the response. A join is better.
    
    results = db.query(
        models.AuditLog, 
        models.User.email
    ).join(models.User, models.AuditLog.user_id == models.User.id).order_by(models.AuditLog.timestamp.desc()).limit(limit).all()
    
    # Format for frontend
    response = []
    for log, email in results:
        log_dict = {
            "id": log.id,
            "user_id": log.user_id,
            "user_email": email,
            "action": log.action,
            "resource_type": log.resource_type,
            "resource_id": log.resource_id,
            "ip_address": log.ip_address,
            "details": log.details,
            "timestamp": log.timestamp
        }
        response.append(log_dict)
        
    return response

# --- ADMIN CASE ASSIGNMENT ENDPOINTS ---

@app.get("/api/admin/cases")
def get_all_cases_admin(
    skip: int = 0,
    limit: int = 100,
    status: Optional[str] = None,
    current_user: models.User = Depends(auth.require_admin),
    db: Session = Depends(get_db)
):
    """List ALL cases in the system (Admin only)"""
    query = db.query(models.Case)
    
    if status:
        query = query.filter(models.Case.status == status)
    
    cases = query.order_by(models.Case.created_at.desc()).offset(skip).limit(limit).all()
    
    # Enrich with creator and assignee info
    result = []
    for case in cases:
        creator = db.query(models.User).filter(models.User.id == case.created_by).first()
        assignee = db.query(models.User).filter(models.User.id == case.assigned_to).first() if case.assigned_to else None
        
        investigation_count = db.query(func.count(models.CaseInvestigation.id))\
            .filter(models.CaseInvestigation.case_id == case.id).scalar()
        
        case_dict = {
            "id": case.id,
            "case_number": case.case_number,
            "title": case.title,
            "description": case.description,
            "primary_subject": case.primary_subject,
            "status": case.status,
            "created_at": case.created_at,
            "updated_at": case.updated_at,
            "created_by": case.created_by,
            "creator_email": creator.email if creator else "Unknown",
            "assigned_to": case.assigned_to,
            "assignee_email": assignee.email if assignee else None,
            "investigation_count": investigation_count
        }
        result.append(case_dict)
    
    return result

@app.patch("/api/admin/cases/{case_id}/assign")
def assign_case(
    case_id: str,
    payload: dict,  # {"assigned_to": user_id or null}
    current_user: models.User = Depends(auth.require_admin),
    db: Session = Depends(get_db)
):
    """Assign or unassign a case to a user (Admin only)"""
    case = db.query(models.Case).filter(models.Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    assigned_to = payload.get("assigned_to")
    
    # Validate user exists if assigning
    if assigned_to:
        user = db.query(models.User).filter(models.User.id == assigned_to).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        case.assigned_to = assigned_to
        message = f"Case assigned to {user.email}"
    else:
        case.assigned_to = None
        message = "Case unassigned"
    
    case.updated_at = func.now()
    
    # Audit log
    log_audit_event(
        db,
        current_user.id,
        "ASSIGN_CASE",
        resource_type="case",
        resource_id=case_id,
        details={"assigned_to": assigned_to, "case_number": case.case_number}
    )
    
    db.commit()
    db.refresh(case)
    
    return {"message": message, "case_id": case.id, "assigned_to": case.assigned_to}

@app.get("/api/admin/users")
def get_all_users(
    current_user: models.User = Depends(auth.require_admin),
    db: Session = Depends(get_db)
):
    """List all users for assignment dropdown (Admin only)"""
    users = db.query(models.User).order_by(models.User.email).all()
    
    return [
        {
            "id": user.id,
            "email": user.email,
            "role": user.role
        }
        for user in users
    ]

# --- CASE NOTES & TIMELINE ---

@app.get("/api/cases/{case_id}/notes")
def get_case_notes(
    case_id: str,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """Get all collaborative notes for a case"""
    notes = db.query(models.CaseNote)\
        .filter(models.CaseNote.case_id == case_id)\
        .order_by(models.CaseNote.timestamp.desc())\
        .all()
    
    # Enrich with user info
    result = []
    for note in notes:
        author = db.query(models.User).filter(models.User.id == note.user_id).first()
        result.append({
            "id": note.id,
            "content": note.content,
            "timestamp": note.timestamp,
            "user_id": note.user_id,
            "author_email": author.email if author else "Unknown",
            "author_role": author.role if author else "analyst"
        })
        
    return result

@app.post("/api/cases/{case_id}/notes")
def add_case_note(
    case_id: str,
    payload: models.CaseNoteCreate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """Add a collaborative note to a case"""
    # Verify case exists
    case = db.query(models.Case).filter(models.Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
        
    new_note = models.CaseNote(
        case_id=case_id,
        user_id=current_user.id,
        content=payload.content
    )
    db.add(new_note)
    
    # Audit log
    log_audit_event(
        db,
        current_user.id,
        "ADD_CASE_NOTE",
        resource_type="case",
        resource_id=case_id,
        details={"note_snippet": payload.content[:50]}
    )
    
    case.updated_at = func.now()
    db.commit()
    db.refresh(new_note)
    
    return new_note

# --- WATCHLIST & MONITORING ---

@app.get("/api/watchlist")
def get_watchlist(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """Get all monitored subjects"""
    subjects = db.query(models.WatchlistSubject).order_by(models.WatchlistSubject.added_at.desc()).all()
    
    result = []
    for sub in subjects:
        creator = db.query(models.User).filter(models.User.id == sub.added_by).first()
        result.append({
            "id": sub.id,
            "type": sub.type,
            "value": sub.value,
            "reason": sub.reason,
            "added_at": sub.added_at,
            "added_by_email": creator.email if creator else "Unknown"
        })
    return result

@app.post("/api/watchlist")
def add_to_watchlist(
    payload: models.WatchlistSubjectCreate,
    current_user: models.User = Depends(auth.get_current_user), # Any user can add for now, or restrict to admin?
    db: Session = Depends(get_db)
):
    """Add a subject to the watchlist"""
    # Check if already exists
    existing = db.query(models.WatchlistSubject).filter(
        models.WatchlistSubject.value == payload.value
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Subject is already on the watchlist")
        
    new_subject = models.WatchlistSubject(
        type=payload.type,
        value=payload.value,
        reason=payload.reason,
        added_by=current_user.id
    )
    db.add(new_subject)
    
    log_audit_event(
        db,
        current_user.id,
        "ADD_WATCHLIST",
        details={"value": payload.value, "type": payload.type}
    )
    
    db.commit()
    db.refresh(new_subject)
    return new_subject

@app.delete("/api/watchlist/{subject_id}")
def remove_from_watchlist(
    subject_id: str,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """Remove a subject from the watchlist"""
    subject = db.query(models.WatchlistSubject).filter(models.WatchlistSubject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Watchlist subject not found")
        
    db.delete(subject)
    
    log_audit_event(
        db,
        current_user.id,
        "REMOVE_WATCHLIST",
        details={"value": subject.value}
    )
    
    db.commit()
    return {"message": "Subject removed from watchlist"}

# --- ANALYTICS ENDPOINTS ---

@app.get("/api/analytics/overview")
def get_analytics_overview(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """Get analytics overview for dashboard charts"""
    
    # Investigation counts by type
    inv_counts = db.query(
        models.Investigation.query_type,
        func.count(models.Investigation.id).label('count')
    ).group_by(models.Investigation.query_type).all()
    
    request_types = {inv_type: count for inv_type, count in inv_counts}
    
    # Trend data - investigations per day for last 30 days
    from datetime import datetime, timedelta
    thirty_days_ago = datetime.utcnow() - timedelta(days=30)
    
    trend_data = db.query(
        func.date(models.Investigation.created_at).label('date'),
        models.Investigation.query_type,
        func.count(models.Investigation.id).label('count')
    ).filter(
        models.Investigation.created_at >= thirty_days_ago
    ).group_by(
        func.date(models.Investigation.created_at),
        models.Investigation.query_type
    ).all()
    
    # Format trend data
    trends = {}
    for date, inv_type, count in trend_data:
        date_str = str(date)
        if date_str not in trends:
            trends[date_str] = {}
        trends[date_str][inv_type] = count
    
    # Mock location data based on common investigation origins
    # In production, this could be derived from IP geolocation
    location_data = {
        "Lagos": 45,
        "Abuja": 32,
        "Kano": 18,
        "Rivers": 15,
        "Oyo": 12,
        "Delta": 10,
        "Kaduna": 8,
        "Enugu": 7,
        "Edo": 6,
        "Plateau": 5
    }
    
    return {
        "request_types": request_types,
        "trends": trends,
        "location_data": location_data,
        "total_investigations": db.query(func.count(models.Investigation.id)).scalar(),
        "total_cases": db.query(func.count(models.Case.id)).scalar(),
        "active_cases": db.query(func.count(models.Case.id)).filter(models.Case.status == 'OPEN').scalar()
    }

@app.get("/api/search")
def global_search(
    query: str,
    limit: int = 20,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    """
    Shadow Search: Global search across Cases, Investigations, and Evidence.
    Returns a unified list of results.
    """
    if not query or len(query) < 2:
        return []

    # Use % for wildcard matching in SQL LIKE
    like_query = f"%{query}%"
    results = []

    # 1. Search Cases
    # Search by Title, Description, Primary Subject, Case Number
    cases = db.query(models.Case).filter(
        (models.Case.title.ilike(like_query)) |
        (models.Case.description.ilike(like_query)) |
        (models.Case.primary_subject.ilike(like_query)) |
        (models.Case.case_number.ilike(like_query))
    ).limit(limit).all()

    for case in cases:
        results.append({
            "type": "case",
            "id": case.id,
            "title": f"Case #{case.case_number}: {case.title}",
            "subtitle": f"Subject: {case.primary_subject}",
            "details": case.description[:100] + "..." if case.description else "",
            "link": f"/cases/{case.id}",
            "status": case.status,
            "date": case.updated_at
        })

    # 2. Search Investigations
    # Search by Query Value (e.g. phone number)
    investigations = db.query(models.Investigation).filter(
        (models.Investigation.query_value.ilike(like_query))
    ).limit(limit).all()

    for inv in investigations:
        results.append({
            "type": "investigation",
            "id": inv.id,
            "title": f"Inv: {inv.query_value}",
            "subtitle": f"Type: {inv.query_type.upper()}",
            "details": f"Status: {inv.status}",
            "link": f"/investigations/{inv.id}",
            "status": inv.status,
            "date": inv.created_at
        })

    # 3. Search Evidence
    # Search by Title, Description
    evidence_items = db.query(models.Evidence).filter(
        (models.Evidence.title.ilike(like_query)) |
        (models.Evidence.description.ilike(like_query))
    ).limit(limit).all()

    for ev in evidence_items:
        results.append({
            "type": "evidence",
            "id": ev.id,
            "title": f"Evidence: {ev.title}",
            "subtitle": f"Type: {ev.type.upper()}",
            "details": ev.description[:100] + "..." if ev.description else "",
            "link": f"/cases/{ev.case_id}", # Deep link to case containing evidence
            "status": "LOGGED",
            "date": ev.created_at
        })

    # Log Search to Audit Log
    log_audit_event(
        db, 
        current_user.id, 
        "SHADOW_SEARCH", 
        details={"query": query, "results_count": len(results)}
    )

    return results
