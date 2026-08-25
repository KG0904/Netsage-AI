"""
Pydantic schemas for NetSage AI backend.
Defines data models for cases, diagnosis requests/results, and reviews.
"""

from pydantic import BaseModel, Field
from typing import Optional, List, Literal
from datetime import datetime
from enum import Enum


class SeverityEnum(str, Enum):
    low = "Low"
    medium = "Medium"
    high = "High"
    critical = "Critical"


class CategoryEnum(str, Enum):
    vlan = "VLAN"
    default_gateway = "Default Gateway"
    dhcp = "DHCP"
    dns = "DNS"
    routing = "Routing"
    acl = "ACL"
    nat = "NAT"
    wireless = "Wireless"


class OSILayerEnum(str, Enum):
    layer1 = "Layer 1"
    layer2 = "Layer 2"
    layer3 = "Layer 3"
    layer4 = "Layer 4"
    layer7 = "Layer 7"


class Case(BaseModel):
    """Represents a single Cisco network troubleshooting case."""
    case_id: str
    title: str
    category: str
    symptom: str
    topology_note: str
    show_command_outputs: str
    expected_fault: str
    osi_layer: str
    concept_tag: str
    severity: str
    expected_next_command: str
    expected_fix: str


class DiagnosisRequest(BaseModel):
    """Request body for AI + rule-checker diagnosis."""
    case_id: Optional[str] = None          # If using a pre-loaded case
    symptom: str
    topology_note: str
    show_command_outputs: str
    config_info: Optional[str] = ""        # Optional additional config


class RuleCheckResult(BaseModel):
    """Result from the deterministic rule checker."""
    rule: str
    status: Literal["PASS", "FAIL", "WARN", "INFO"]
    severity: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL", "INFO"]
    evidence: str
    recommendation: str


class AIdiagnosisResult(BaseModel):
    """Structured AI diagnosis output (mirrors prompt JSON schema)."""
    root_cause: str
    confidence: Literal["low", "medium", "high"]
    evidence: List[str]
    missing_evidence: List[str] = []
    osi_layer: str
    concept: str
    next_command: str
    fix_steps: List[str]
    alternative_causes: List[str] = []
    human_review_required: bool = True
    mode: Literal["AI", "DEMO"] = "DEMO"  # Indicates whether real AI or fallback demo


class DiagnosisResponse(BaseModel):
    """Combined response containing both AI diagnosis and rule checker results."""
    case_id: Optional[str] = None
    ai_diagnosis: AIdiagnosisResult
    rule_checker_results: List[RuleCheckResult]
    timestamp: str
    diagnosis_id: str  # Unique ID for this diagnosis session


class ReviewDecision(str, Enum):
    accepted = "Accepted"
    edited = "Edited"
    rejected = "Rejected"


class ReviewRequest(BaseModel):
    """Human review submission for a diagnosis."""
    diagnosis_id: str
    case_id: Optional[str] = None
    ai_root_cause: str
    ai_confidence: str
    decision: ReviewDecision
    corrected_root_cause: Optional[str] = None
    corrected_explanation: Optional[str] = None
    corrected_fix: Optional[str] = None
    reviewer_notes: Optional[str] = None
    rejection_reason: Optional[str] = None
    reviewer_id: Optional[str] = "anonymous"


class ReviewRecord(BaseModel):
    """Stored review record."""
    id: Optional[int] = None
    diagnosis_id: str
    case_id: Optional[str] = None
    ai_root_cause: str
    ai_confidence: str
    decision: str
    corrected_root_cause: Optional[str] = None
    corrected_explanation: Optional[str] = None
    corrected_fix: Optional[str] = None
    reviewer_notes: Optional[str] = None
    rejection_reason: Optional[str] = None
    reviewer_id: str = "anonymous"
    timestamp: str


class DashboardStats(BaseModel):
    """Statistics for the dashboard."""
    total_cases: int
    total_reviews: int
    accepted_count: int
    edited_count: int
    rejected_count: int
    agreement_rate: float  # Percentage of Accepted out of total reviews
    cases_by_category: dict
    cases_by_severity: dict
    cases_by_osi_layer: dict
    reviews_by_decision: dict
    high_critical_cases: int
    recent_reviews: List[ReviewRecord] = []
