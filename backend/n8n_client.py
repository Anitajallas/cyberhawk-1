import requests
import os
import time
import logging

logger = logging.getLogger(__name__)

# User-provided Webhook URL
N8N_WEBHOOK_URL = os.getenv("N8N_WEBHOOK_URL", "https://pentest-hub.smartcomply.com:5000/webhook/cyberhawk/investigate")

def trigger_workflow(query_type: str, query_value: str, investigation_id: int):
    """
    Sends a formatted payload to n8n to start the investigation workflow.
    Matches the expected format:
    {
        "query": "Investigate [value]...",
        "sessionId": "NPF-CASE-[ID]"
    }
    """
    # Constructing natural language query string based on input type
    # e.g. "Investigate phone 080123... and resolve linked identities"
    formatted_query = f"Investigate {query_value} and resolve linked identities"
    
    # Constructing Session ID format
    session_id = f"NPF-CASE-{time.strftime('%Y')}-{investigation_id}"

    payload = {
        "query": formatted_query,
        "sessionId": session_id
    }
    
    start_time = time.time()
    try:
        # Increased timeout to 120s to accommodate long-running n8n workflows
        response = requests.post(N8N_WEBHOOK_URL, json=payload, timeout=120)
        duration = time.time() - start_time
        
        return {
            "status": "success" if response.ok else "failed",
            "http_code": response.status_code,
            "response": response.text,
            "duration": duration
        }
    except requests.exceptions.RequestException as e:
        duration = time.time() - start_time
        print(f"Error calling n8n after {duration:.2f}s: {e}")
        return {"status": "error", "message": f"{str(e)} (Duration: {duration:.2f}s)"}



def trigger_ai_analysis(case_data: dict) -> dict:
    """
    Send case investigation data to n8n AI analysis workflow.
    Expects case_data to contain:
    - case_id, case_number, case_title, primary_subject
    - aggregated_data: list of investigation objects with full result_data
    """
    ai_webhook_url = os.getenv("N8N_AI_ANALYSIS_WEBHOOK_URL")
    
    if not ai_webhook_url:
        raise Exception("N8N_AI_ANALYSIS_WEBHOOK_URL not configured in environment")
    
    try:
        logger.info(f"Sending case {case_data.get('case_id')} to AI analysis workflow")
        
        response = requests.post(ai_webhook_url, json=case_data, timeout=300)  # 5 min timeout for AI
        response.raise_for_status()
        
        ai_result = response.json()
        logger.info(f"AI analysis completed for case {case_data.get('case_id')}")
        
        return ai_result
        
    except requests.exceptions.Timeout:
        logger.error("AI analysis request timed out")
        raise Exception("AI analysis timed out - please try again")
    except requests.exceptions.RequestException as e:
        logger.error(f"AI analysis request failed: {e}")
        raise Exception(f"AI analysis failed: {str(e)}")
