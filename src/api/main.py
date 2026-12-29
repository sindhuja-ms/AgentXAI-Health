"""
AgentXAI-Health: Production FastAPI Backend
===========================================
Exposes REST endpoints for cardiovascular risk assessment, Explainable AI (SHAP & LIME)
attributions, Multi-Disciplinary Team (MDT) LangGraph clinical deliberation, and model
performance telemetry.
"""

import json
import os
import sys
import threading
from pathlib import Path
from typing import Any, Dict, List, Literal

import matplotlib
matplotlib.use("Agg")

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

# Ensure project root is importable regardless of launch directory
PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.agents.graph import agent_workflow
from src.agents.llm_utils import get_llm_mode, reset_llm_mode_tracker
from src.agents.state import AgentState

METADATA_PATH = PROJECT_ROOT / "models" / "model_metadata.json"

# Serialize matplotlib-backed SHAP rendering inside workflow invocations
_WORKFLOW_LOCK = threading.Lock()


# -------------------------------------------------------------------------
# Pydantic Schemas
# -------------------------------------------------------------------------
class PatientInput(BaseModel):
    """Clinical input payload matching raw heart disease dataset schema."""

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "Age": 58,
                "Sex": "M",
                "ChestPainType": "ASY",
                "RestingBP": 140,
                "Cholesterol": 285,
                "FastingBS": 1,
                "RestingECG": "Normal",
                "MaxHR": 128,
                "ExerciseAngina": "Y",
                "Oldpeak": 1.6,
                "ST_Slope": "Flat",
            }
        }
    )

    Age: int = Field(..., ge=18, le=120, description="Patient age in years (18-120)")
    Sex: Literal["M", "F"] = Field(..., description="Biological sex ('M' or 'F')")
    ChestPainType: Literal["TA", "ATA", "NAP", "ASY"] = Field(
        ..., description="Chest pain type ('TA', 'ATA', 'NAP', 'ASY')"
    )
    RestingBP: float = Field(
        ..., ge=60, le=240, description="Resting blood pressure in mmHg (60-240)"
    )
    Cholesterol: float = Field(
        ..., ge=50, le=650, description="Serum cholesterol in mg/dL (50-650)"
    )
    FastingBS: Literal[0, 1] = Field(
        ..., description="Fasting blood sugar > 120 mg/dL (1=True, 0=False)"
    )
    RestingECG: Literal["Normal", "ST", "LVH"] = Field(
        ..., description="Resting electrocardiogram results ('Normal', 'ST', 'LVH')"
    )
    MaxHR: float = Field(
        ..., ge=50, le=230, description="Maximum heart rate achieved in bpm (50-230)"
    )
    ExerciseAngina: Literal["Y", "N"] = Field(
        ..., description="Exercise-induced angina ('Y' or 'N')"
    )
    Oldpeak: float = Field(
        ..., ge=-3.0, le=7.0, description="ST depression induced by exercise in mm (-3.0 to 7.0)"
    )
    ST_Slope: Literal["Up", "Flat", "Down"] = Field(
        ..., description="Slope of peak exercise ST segment ('Up', 'Flat', 'Down')"
    )


class HealthResponse(BaseModel):
    status: str
    service: str
    model_name: str
    metrics: Dict[str, float]


class AssessResponse(BaseModel):
    prediction_results: Dict[str, Any]
    xai_insights: Dict[str, Any]
    cardiologist_notes: str
    lifestyle_advisory: str
    supervisor_evaluation: str
    final_consensus_report: str
    llm_mode: Literal["live", "deterministic_fallback"]


# -------------------------------------------------------------------------
# Helpers
# -------------------------------------------------------------------------
def load_model_metadata() -> Dict[str, Any]:
    """Load persisted model metadata JSON from disk."""
    if not METADATA_PATH.exists():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Model metadata file not found at '{METADATA_PATH}'.",
        )
    try:
        with METADATA_PATH.open("r", encoding="utf-8") as f:
            return json.load(f)
    except json.JSONDecodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to parse model metadata JSON: {exc}",
        ) from exc
    except OSError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unable to read model metadata file: {exc}",
        ) from exc


# -------------------------------------------------------------------------
# FastAPI Application
# -------------------------------------------------------------------------
app = FastAPI(
    title="AgentXAI-Health API",
    description=(
        "Explainable Multi-Agent Cardiovascular Clinical Decision Support API "
        "combining Random Forest risk prediction, TreeSHAP/LIME interpretability, "
        "and a 5-node LangGraph Multi-Disciplinary Team (MDT) workflow."
    ),
    version="1.0.0",
)

_raw_origins = os.getenv("ALLOWED_ORIGINS", "*").strip()
ALLOWED_ORIGINS: List[str] = (
    ["*"]
    if not _raw_origins or _raw_origins == "*"
    else [origin.strip().rstrip("/") for origin in _raw_origins.split(",") if origin.strip()]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=ALLOWED_ORIGINS != ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/v1/health", response_model=HealthResponse, tags=["System"])
def get_health() -> HealthResponse:
    """Return API service health, active model name, and summary metrics."""
    metadata = load_model_metadata()
    return HealthResponse(
        status="healthy",
        service="AgentXAI-Health API",
        model_name=str(metadata.get("best_model", "Unknown")),
        metrics=metadata.get("metrics", {}),
    )


@app.get("/api/v1/model-metrics", tags=["Model Telemetry"])
def get_model_metrics() -> Dict[str, Any]:
    """Return full model evaluation metadata for dashboard performance views."""
    return load_model_metadata()


@app.post("/api/v1/assess", response_model=AssessResponse, tags=["Clinical Assessment"])
def assess_patient(patient: PatientInput) -> AssessResponse:
    """
    Validate a clinical patient profile, execute the ML + XAI + Multi-Agent LangGraph
    MDT workflow, and return quantitative risk, SHAP/LIME attributions, specialist notes,
    and the synthesized consensus report.
    """
    patient_dict = patient.model_dump()
    initial_state: AgentState = {
        "patient_data": patient_dict,
        "prediction_results": {},
        "xai_insights": {},
        "cardiologist_notes": "",
        "lifestyle_advisory": "",
        "supervisor_evaluation": "",
        "final_consensus_report": "",
        "iteration_count": 0,
        "review_approved": False,
        "discussion_history": [],
    }

    try:
        with _WORKFLOW_LOCK:
            reset_llm_mode_tracker()
            final_state = agent_workflow.invoke(initial_state)
            llm_mode = get_llm_mode()
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Required model or dataset artifact is missing: {exc}",
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid clinical feature payload: {exc}",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Clinical assessment workflow failed: {exc}",
        ) from exc

    return AssessResponse(
        prediction_results=final_state.get("prediction_results", {}),
        xai_insights=final_state.get("xai_insights", {}),
        cardiologist_notes=final_state.get("cardiologist_notes", ""),
        lifestyle_advisory=final_state.get("lifestyle_advisory", ""),
        supervisor_evaluation=final_state.get("supervisor_evaluation", ""),
        final_consensus_report=final_state.get("final_consensus_report", ""),
        llm_mode=llm_mode,
    )

