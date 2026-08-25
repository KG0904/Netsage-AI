"""
NetSage AI – FastAPI Backend
==============================
Main application entry point. Provides REST API for:
- Case library management
- AI + rule-checker diagnosis
- Human review submission and retrieval
- Dashboard statistics
- Demo workflow
"""

import json
import os
import uuid
from datetime import datetime
from typing import List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

# Local imports
import sys
sys.path.insert(0, os.path.dirname(__file__))

from models.schemas import (
    Case, DiagnosisRequest, DiagnosisResponse,
    AIdiagnosisResult, RuleCheckResult,
    ReviewRequest, ReviewRecord, DashboardStats
)
from ai.diagnosis import diagnose_with_ai
from rules.checker import run_all_checks
from db.database import init_db, save_review, get_all_reviews, get_review_stats


# ─────────────────────────────────────────────
# Load Cases from JSON
# ─────────────────────────────────────────────

CASES_FILE = os.path.join(os.path.dirname(__file__), "data", "cases.json")
REVIEW_LOG_FILE = os.path.join(os.path.dirname(__file__), "..", "responsible_ai", "review_log.csv")

def load_cases() -> List[Case]:
    """Load all troubleshooting cases from the JSON data file."""
    with open(CASES_FILE, "r", encoding="utf-8") as f:
        data = json.load(f)
    return [Case(**item) for item in data]

CASES: List[Case] = load_cases()
CASES_BY_ID: dict = {c.case_id: c for c in CASES}


# ─────────────────────────────────────────────
# App Lifecycle
# ─────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize database on startup."""
    await init_db()
    yield

app = FastAPI(
    title="NetSage AI",
    description="AI-Assisted Cisco Network Troubleshooting System",
    version="1.0.0",
    lifespan=lifespan
)

# CORS: Allow React frontend (typically port 5173 or 3000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─────────────────────────────────────────────
# Health Check
# ─────────────────────────────────────────────

@app.get("/health")
async def health_check():
    """Simple health check endpoint."""
    from ai.diagnosis import _is_ai_available
    return {
        "status": "ok",
        "version": "1.0.0",
        "total_cases": len(CASES),
        "ai_mode": "AI" if _is_ai_available() else "DEMO",
        "timestamp": datetime.utcnow().isoformat()
    }


# ─────────────────────────────────────────────
# Case Library Endpoints
# ─────────────────────────────────────────────

@app.get("/cases", response_model=List[Case])
async def get_all_cases(
    category: Optional[str] = Query(None, description="Filter by category"),
    severity: Optional[str] = Query(None, description="Filter by severity"),
    osi_layer: Optional[str] = Query(None, description="Filter by OSI layer"),
    concept: Optional[str] = Query(None, description="Filter by concept tag")
):
    """Retrieve all cases, with optional filtering."""
    cases = CASES
    if category:
        cases = [c for c in cases if c.category.lower() == category.lower()]
    if severity:
        cases = [c for c in cases if c.severity.lower() == severity.lower()]
    if osi_layer:
        cases = [c for c in cases if osi_layer.lower() in c.osi_layer.lower()]
    if concept:
        cases = [c for c in cases if concept.lower() in c.concept_tag.lower()]
    return cases


@app.get("/cases/{case_id}", response_model=Case)
async def get_case(case_id: str):
    """Retrieve a single case by ID."""
    case = CASES_BY_ID.get(case_id)
    if not case:
        raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found")
    return case


@app.get("/cases/meta/categories")
async def get_categories():
    """Get all available case categories."""
    return sorted(set(c.category for c in CASES))


@app.get("/cases/meta/filters")
async def get_filter_options():
    """Get all filter option values for the case library."""
    return {
        "categories": sorted(set(c.category for c in CASES)),
        "severities": sorted(set(c.severity for c in CASES)),
        "osi_layers": sorted(set(c.osi_layer for c in CASES)),
        "concept_tags": sorted(set(c.concept_tag for c in CASES))
    }


# ─────────────────────────────────────────────
# Diagnosis Endpoint
# ─────────────────────────────────────────────

@app.post("/diagnose", response_model=DiagnosisResponse)
async def diagnose(request: DiagnosisRequest):
    """
    Main diagnosis endpoint.
    
    Workflow:
    1. If case_id provided, load case data
    2. Run deterministic Python rule checker (independent of AI)
    3. Run AI diagnosis (or demo fallback)
    4. Return combined results with a unique diagnosis_id
    """
    # Step 1: Load case if case_id provided
    if request.case_id and request.case_id in CASES_BY_ID:
        case = CASES_BY_ID[request.case_id]
        symptom = case.symptom
        topology_note = case.topology_note
        show_output = case.show_command_outputs
    else:
        symptom = request.symptom
        topology_note = request.topology_note
        show_output = request.show_command_outputs
    
    # Step 2: Run deterministic rule checks (no AI involved)
    rule_results_raw = run_all_checks(show_output, topology_note, symptom)
    rule_results = [RuleCheckResult(**r) for r in rule_results_raw]
    
    # Step 3: AI diagnosis
    ai_raw = await diagnose_with_ai(
        symptom=symptom,
        topology_note=topology_note,
        show_command_outputs=show_output,
        config_info=request.config_info
    )
    
    ai_result = AIdiagnosisResult(
        root_cause=ai_raw.get("root_cause", "Unable to determine"),
        confidence=ai_raw.get("confidence", "low"),
        evidence=ai_raw.get("evidence", []),
        missing_evidence=ai_raw.get("missing_evidence", []),
        osi_layer=ai_raw.get("osi_layer", "Unknown"),
        concept=ai_raw.get("concept", "Unknown"),
        next_command=ai_raw.get("next_command", "show ip interface brief"),
        fix_steps=ai_raw.get("fix_steps", []),
        alternative_causes=ai_raw.get("alternative_causes", []),
        human_review_required=True,  # Always enforced
        mode=ai_raw.get("mode", "DEMO")
    )
    
    # Step 4: Build response
    diagnosis_id = str(uuid.uuid4())
    
    return DiagnosisResponse(
        case_id=request.case_id,
        ai_diagnosis=ai_result,
        rule_checker_results=rule_results,
        timestamp=datetime.utcnow().isoformat(),
        diagnosis_id=diagnosis_id
    )


# ─────────────────────────────────────────────
# Human Review Endpoints
# ─────────────────────────────────────────────

@app.post("/review", response_model=dict)
async def submit_review(review: ReviewRequest):
    """
    Submit a human review decision for an AI diagnosis.
    
    Decisions: Accepted | Edited | Rejected
    If Edited: corrected fields must be provided.
    If Rejected: rejection_reason must be provided.
    """
    # Validate business rules
    if review.decision.value == "Edited":
        if not review.corrected_root_cause:
            raise HTTPException(
                status_code=400,
                detail="corrected_root_cause is required when decision is 'Edited'"
            )
    
    if review.decision.value == "Rejected":
        if not review.rejection_reason:
            raise HTTPException(
                status_code=400,
                detail="rejection_reason is required when decision is 'Rejected'"
            )
    
    review_id = await save_review(review)
    return {
        "status": "success",
        "review_id": review_id,
        "decision": review.decision.value,
        "message": f"Review submitted successfully. Decision: {review.decision.value}"
    }


@app.get("/reviews", response_model=List[ReviewRecord])
async def get_reviews(limit: int = Query(50, le=200)):
    """Retrieve all human review records, most recent first."""
    return await get_all_reviews(limit=limit)


# ─────────────────────────────────────────────
# Dashboard Statistics Endpoint
# ─────────────────────────────────────────────

@app.get("/dashboard/stats", response_model=DashboardStats)
async def get_dashboard_stats():
    """
    Compute and return dashboard statistics.
    Combines case metadata with review records.
    """
    review_stats = await get_review_stats()
    recent_reviews = await get_all_reviews(limit=10)
    
    # Cases by category
    by_category = {}
    for c in CASES:
        by_category[c.category] = by_category.get(c.category, 0) + 1
    
    # Cases by severity
    by_severity = {}
    for c in CASES:
        by_severity[c.severity] = by_severity.get(c.severity, 0) + 1
    
    # Cases by OSI layer
    by_osi = {}
    for c in CASES:
        by_osi[c.osi_layer] = by_osi.get(c.osi_layer, 0) + 1
    
    # High + Critical count
    high_critical = sum(
        1 for c in CASES if c.severity.lower() in ("high", "critical")
    )
    
    return DashboardStats(
        total_cases=len(CASES),
        total_reviews=review_stats["total_reviews"],
        accepted_count=review_stats["accepted_count"],
        edited_count=review_stats["edited_count"],
        rejected_count=review_stats["rejected_count"],
        agreement_rate=review_stats["agreement_rate"],
        cases_by_category=by_category,
        cases_by_severity=by_severity,
        cases_by_osi_layer=by_osi,
        reviews_by_decision=review_stats["reviews_by_decision"],
        high_critical_cases=high_critical,
        recent_reviews=recent_reviews
    )


# ─────────────────────────────────────────────
# Responsible AI Endpoint
# ─────────────────────────────────────────────

@app.get("/responsible-ai/log")
async def get_responsible_ai_log():
    """Return the pre-seeded responsible AI review log showing AI errors."""
    import csv
    log_entries = []
    try:
        with open(REVIEW_LOG_FILE, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                log_entries.append(dict(row))
    except FileNotFoundError:
        pass
    return {"log": log_entries, "count": len(log_entries)}


# ─────────────────────────────────────────────
# Demo Workflow Endpoint
# ─────────────────────────────────────────────

@app.get("/demo/case")
async def get_demo_case():
    """
    Return the featured demo case with full workflow data.
    Uses ROUTE-001 (Missing Static Route) as the showcase case.
    """
    demo_case_id = "VLAN-001"
    case = CASES_BY_ID.get(demo_case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Demo case not found")
    
    return {
        "case": case,
        "demo_workflow": {
            "step1": {
                "title": "Broken Network",
                "description": "PC-A and PC-B cannot communicate despite being on the same IP subnet (192.168.10.0/24).",
                "observation": "ping 192.168.10.20 – Request timeout"
            },
            "step2": {
                "title": "Gather Evidence",
                "description": "Run 'show vlan brief' and 'show interfaces switchport' to collect evidence.",
                "commands": ["show vlan brief", "show interfaces Fa0/2 switchport"]
            },
            "step3": {
                "title": "Python Rule Checker",
                "description": "Deterministic checks identify VLAN assignment discrepancy automatically.",
                "finding": "Port Fa0/2 assigned to VLAN 1 (default) instead of VLAN 10"
            },
            "step4": {
                "title": "AI Diagnosis",
                "description": "AI analyzes evidence and identifies root cause with confidence level.",
                "finding": "Access port VLAN mismatch – Fa0/2 in wrong VLAN"
            },
            "step5": {
                "title": "Human Review",
                "description": "Engineer reviews AI diagnosis and rule checker findings before accepting.",
                "note": "Human reviewer confirms diagnosis matches evidence and accepts."
            },
            "step6": {
                "title": "Apply Fix",
                "fix_commands": [
                    "SW1(config)# interface FastEthernet0/2",
                    "SW1(config-if)# switchport mode access",
                    "SW1(config-if)# switchport access vlan 10"
                ]
            },
            "step7": {
                "title": "Verification",
                "before": "show vlan brief: Fa0/2 in VLAN 1",
                "after": "show vlan brief: Fa0/2 in VLAN 10\nping 192.168.10.20: Reply from 192.168.10.20"
            }
        }
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
