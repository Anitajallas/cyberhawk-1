# Database Models (models.py)
# Python classes that represent our SQL tables.

from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, JSON, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base
from pydantic import BaseModel
import uuid

# --- SQLALCHEMY MODELS (DB Tables) ---

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    role = Column(String, default="analyst")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    last_login = Column(DateTime(timezone=True))
    
    investigations = relationship("Investigation", back_populates="owner")
    cases = relationship("Case", back_populates="creator", foreign_keys="Case.created_by")
    notifications = relationship("Notification", back_populates="user")

class Investigation(Base):
    __tablename__ = "investigations"
    
    # Changed from Integer to String for UUID
    id = Column(String, primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(Integer, ForeignKey("users.id"))
    query_type = Column(String)  # 'phone', 'nin', etc.
    query_value = Column(String)
    status = Column(String, default="PENDING")
    is_suspect = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    owner = relationship("User", back_populates="investigations")
    results = relationship("Result", back_populates="investigation")

class Result(Base):
    __tablename__ = "results"
    
    id = Column(Integer, primary_key=True, index=True)
    investigation_id = Column(String, ForeignKey("investigations.id"))
    raw_data = Column(JSON)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    investigation = relationship("Investigation", back_populates="results")

class Notification(Base):
    __tablename__ = "notifications"
    
    id = Column(String, primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(Integer, ForeignKey("users.id"))
    title = Column(String, nullable=False)
    message = Column(String, nullable=False)
    type = Column(String, default="info") # info, success, warning, error
    is_read = Column(Boolean, default=False)
    link = Column(String)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    user = relationship("User", back_populates="notifications")

class Case(Base):
    """Case files that can contain multiple investigations"""
    __tablename__ = "cases"
    
    id = Column(String, primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    case_number = Column(String, unique=True, nullable=False)
    title = Column(String, nullable=False)
    description = Column(String)
    primary_subject = Column(String, nullable=False)  # Main person/entity the case is about
    status = Column(String, default="OPEN")  # OPEN, UNDER_INVESTIGATION, CLOSED, ARCHIVED
    created_by = Column(Integer, ForeignKey("users.id"))
    assigned_to = Column(Integer, ForeignKey("users.id"), nullable=True)  # Case assignment
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    ai_analysis = Column(JSON, nullable=True)
    ai_analysis_timestamp = Column(DateTime(timezone=True), nullable=True)
    
    creator = relationship("User", back_populates="cases", foreign_keys=[created_by])
    case_investigations = relationship("CaseInvestigation", back_populates="case", cascade="all, delete-orphan")
    ai_analyses = relationship("CaseAIAnalysis", back_populates="case", cascade="all, delete-orphan")
    evidence_items = relationship("Evidence", back_populates="case", cascade="all, delete-orphan")
    notes = relationship("CaseNote", back_populates="case", cascade="all, delete-orphan")

class CaseAIAnalysis(Base):
    """History of AI analyses run on a case"""
    __tablename__ = "case_ai_analyses"
    
    id = Column(Integer, primary_key=True, index=True)
    case_id = Column(String, ForeignKey("cases.id", ondelete="CASCADE"))
    analysis_data = Column(JSON, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    investigation_count = Column(Integer, nullable=False, default=0)
    evidence_count = Column(Integer, default=0)
    # Storing array of strings in postgres requires correct type import or just JSON/String wrapper
    # For simplicity with SQLAlchemy and SQLite compatibility dev, we'll use JSON to store list of IDs
    investigation_ids = Column(JSON, nullable=False, default=[]) 
    status = Column(String, default="COMPLETED") # QUEUED, PROCESSING, COMPLETED, FAILED
    error_message = Column(String, nullable=True)
    
    case = relationship("Case", back_populates="ai_analyses")
    analyst = relationship("User")

class CaseInvestigation(Base):
    """Junction table linking cases to investigations"""
    __tablename__ = "case_investigations"
    
    id = Column(Integer, primary_key=True, index=True)
    case_id = Column(String, ForeignKey("cases.id", ondelete="CASCADE"))
    investigation_id = Column(String, ForeignKey("investigations.id", ondelete="CASCADE"))
    added_at = Column(DateTime(timezone=True), server_default=func.now())
    notes = Column(String)  # Optional notes about why this investigation was added
    
    case = relationship("Case", back_populates="case_investigations")
    investigation = relationship("Investigation")

class Evidence(Base):
    """Evidence items linked to cases"""
    __tablename__ = "evidence"
    
    id = Column(String, primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    case_id = Column(String, ForeignKey("cases.id", ondelete="CASCADE"))
    investigation_id = Column(String, ForeignKey("investigations.id", ondelete="SET NULL"), nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"))
    title = Column(String, nullable=False)
    type = Column(String, default="general") # document, image, link, note, device
    description = Column(String)
    metadata_json = Column(JSON, nullable=True)
    hash_md5 = Column(String(32), nullable=True)
    hash_sha256 = Column(String(64), nullable=True)
    
    # File Attachment Fields
    file_path = Column(String, nullable=True)
    file_filename = Column(String, nullable=True)
    file_size = Column(Integer, nullable=True)
    file_type = Column(String, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    case = relationship("Case", back_populates="evidence_items")
    investigation = relationship("Investigation")
    creator = relationship("User")
    custody_logs = relationship("ChainOfCustody", back_populates="evidence", cascade="all, delete-orphan")

class ChainOfCustody(Base):
    """
    Tracks the sequence of custody, control, transfer, analysis, and disposition of physical or electronic evidence.
    """
    __tablename__ = "chain_of_custody"
    
    id = Column(String, primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    evidence_id = Column(String, ForeignKey("evidence.id", ondelete="CASCADE"))
    
    # Who performed the action (e.g. the officer logging it)
    logged_by = Column(Integer, ForeignKey("users.id"))
    
    # If transferred, who received it? (Optional)
    received_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    action = Column(String, nullable=False) # COLLECTED, TRANSFERRED, STORED, CHECKED_OUT, ANALYZED, RETURNED, DISPOSED
    timestamp = Column(DateTime(timezone=True), server_default=func.now())
    location = Column(String) # e.g. "Create Lab", "Evidence Locker", "Alice's Desk"
    notes = Column(String)
    
    evidence = relationship("Evidence", back_populates="custody_logs")
    logger = relationship("User", foreign_keys=[logged_by])
    receiver = relationship("User", foreign_keys=[received_by])

class CaseNote(Base):
    """
    Collaborative notes on a case timeline.
    """
    __tablename__ = "case_notes"
    
    id = Column(String, primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    case_id = Column(String, ForeignKey("cases.id", ondelete="CASCADE"))
    user_id = Column(Integer, ForeignKey("users.id"))
    content = Column(String, nullable=False)
    timestamp = Column(DateTime(timezone=True), server_default=func.now())
    
    case = relationship("Case", back_populates="notes")
    author = relationship("User")

class WatchlistSubject(Base):
    """
    Subjects (IP, Name, Phone, etc.) to monitor.
    """
    __tablename__ = "watchlist_subjects"
    
    id = Column(String, primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    type = Column(String, nullable=False) # IP, NAME, PHONE, EMAIL, NUBAN, NIN
    value = Column(String, nullable=False, index=True)
    added_by = Column(Integer, ForeignKey("users.id"))
    reason = Column(String)
    added_at = Column(DateTime(timezone=True), server_default=func.now())
    
    creator = relationship("User")

class AuditLog(Base):
    __tablename__ = "audit_logs"
    
    id = Column(String, primary_key=True, index=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(Integer, ForeignKey("users.id"))
    action = Column(String, nullable=False) # LOGIN, LOGOUT, SEARCH, CREATE_CASE, DELETE_EVIDENCE
    resource_type = Column(String) # case, investigation, evidence, user
    resource_id = Column(String)
    ip_address = Column(String)
    details = Column(JSON) # JSON data about the action
    timestamp = Column(DateTime(timezone=True), server_default=func.now())
    
    user = relationship("User")

# --- PYDANTIC MODELS (Data Validation for API) ---

class InvestigationCreate(BaseModel):
    type: str  # must be 'phone', 'nin', 'nuban', etc.
    value: str

class CaseCreate(BaseModel):
    title: str
    description: str = None
    primary_subject: str

class CaseUpdate(BaseModel):
    title: str = None
    description: str = None
    status: str = None

class AddInvestigationToCase(BaseModel):
    investigation_id: str
    notes: str = None

from typing import Optional

# ... (existing code) ...

class EvidenceCreate(BaseModel):
    title: str
    type: str = "general"
    description: Optional[str] = None
    investigation_id: Optional[str] = None
    metadata_json: Optional[dict] = None

class ChainOfCustodyCreate(BaseModel):
    action: str
    location: str
    notes: Optional[str] = None
    received_by_email: Optional[str] = None # Allow passing email to look up user

class CaseNoteCreate(BaseModel):
    content: str

class WatchlistSubjectCreate(BaseModel):
    type: str
    value: str
    reason: Optional[str] = None

