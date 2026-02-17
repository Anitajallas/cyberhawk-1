# --- AI ANALYSIS ENDPOINTS ---

@app.post("/api/cases/{case_id}/ai-analysis")
async def trigger_ai_analysis(case_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    """
    Trigger AI analysis for a case by sending all linked investigation data to n8n.
    The n8n workflow will analyze the case and return JSON insights.
    """
    # 1. Get the case
    case = db.query(models.Case).filter(models.Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    # 2. Get all linked investigations with their full result data
    case_investigations = db.query(models.CaseInvestigation).filter(
        models.CaseInvestigation.case_id == case_id
    ).options(joinedload(models.CaseInvestigation.investigation)).all()
    
    if not case_investigations:
        raise HTTPException(status_code=400, detail="No investigations linked to this case")
    
    # 3. Prepare payload for n8n
    investigations_data = []
    for ci in case_investigations:
        inv = ci.investigation
        investigations_data.append({
            "id": inv.id,
            "query_type": inv.query_type,
            "query_value": inv.query_value,
            "status": inv.status,
            "created_at": inv.created_at.isoformat() if inv.created_at else None,
            "result_data": inv.result_data  # Full investigation result JSON
        })
    
    payload = {
        "case_id": case.id,
        "case_number": case.case_number,
        "case_title": case.title,
        "primary_subject": case.primary_subject,
        "investigations": investigations_data
    }
    
    # 4. Send to n8n AI analysis workflow
    try:
        logger.info(f"Triggering AI analysis for case {case_id} with {len(investigations_data)} investigations")
        ai_result = await n8n_client.trigger_ai_analysis(payload)
        
        # 5. Store AI analysis result in database
        case.ai_analysis = ai_result
        case.ai_analysis_timestamp = datetime.datetime.utcnow()
        db.commit()
        db.refresh(case)
        
        logger.info(f"AI analysis completed for case {case_id}")
        return {
            "message": "AI analysis completed",
            "analysis": ai_result,
            "timestamp": case.ai_analysis_timestamp.isoformat()
        }
    except Exception as e:
        logger.error(f"AI analysis failed for case {case_id}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"AI analysis failed: {str(e)}")


@app.get("/api/cases/{case_id}/ai-analysis")
async def get_ai_analysis(case_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    """
    Get the stored AI analysis for a case.
    """
    case = db.query(models.Case).filter(models.Case.id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    
    if not case.ai_analysis:
        raise HTTPException(status_code=404, detail="No AI analysis available for this case")
    
    return {
        "analysis": case.ai_analysis,
        "timestamp": case.ai_analysis_timestamp.isoformat() if case.ai_analysis_timestamp else None
    }
