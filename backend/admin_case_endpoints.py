# Admin Case Assignment Endpoints
# Add to main.py after audit log endpoints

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
