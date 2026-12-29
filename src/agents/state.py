"""
AgentXAI-Health: Multi-Agent State Definition
=============================================
Defines the shared state schema for the LangGraph clinical Multi-Disciplinary Team (MDT)
workflow following Chen et al. (2025) and Collaço et al. (2026).
"""

from typing import Dict, Any, List, Optional
from typing_extensions import TypedDict
from pydantic import BaseModel, Field


class AgentState(TypedDict, total=False):
    """
    Shared state schema across all specialized clinical agents in the MDT workflow.
    
    Fields:
        patient_data: Raw clinical inputs (Age, Sex, RestingBP, Cholesterol, ST_Slope, etc.)
        prediction_results: Quantitative ML model output (Risk probability, Risk category, raw score)
        xai_insights: Local interpretability attributions (Top SHAP positive/negative features, LIME rules)
        cardiologist_notes: Clinical diagnostics, differential assessment, and test recommendations
        lifestyle_advisory: Evidence-grounded non-pharmacological interventions for modifiable metrics
        supervisor_evaluation: Audit of clinical claims against XAI weights and review approval status
        final_consensus_report: Unified Multi-Disciplinary Team (MDT) consensus clinical report
        iteration_count: Counter tracking review cycles (constrained to max 2 iterations)
        intake_summary: Normalized tabular summary prepared by the Intake Agent
        encoded_features: 20-feature binary/continuous representation required by the ML model
        review_approved: Boolean flag denoting whether the lead supervisor approved the recommendations
        discussion_history: Chronological log of agent contributions and deliberations
    """
    patient_data: Dict[str, Any]
    prediction_results: Dict[str, Any]
    xai_insights: Dict[str, Any]
    cardiologist_notes: str
    lifestyle_advisory: str
    supervisor_evaluation: str
    final_consensus_report: str
    iteration_count: int
    intake_summary: Optional[str]
    encoded_features: Optional[Dict[str, float]]
    review_approved: Optional[bool]
    discussion_history: Optional[List[Dict[str, str]]]


class PatientInputSchema(BaseModel):
    """
    Pydantic validation schema for patient demographic and clinical parameters.
    """
    Age: int = Field(..., ge=18, le=120, description="Age in years (18-120)")
    Sex: str = Field(..., description="Biological sex ('M' or 'F')")
    ChestPainType: str = Field(..., description="Chest pain type ('TA', 'ATA', 'NAP', 'ASY')")
    RestingBP: float = Field(..., ge=60, le=240, description="Resting blood pressure (mmHg)")
    Cholesterol: float = Field(..., ge=50, le=650, description="Serum cholesterol (mg/dL)")
    FastingBS: int = Field(..., ge=0, le=1, description="Fasting blood sugar > 120 mg/dL (1=True, 0=False)")
    RestingECG: str = Field(..., description="Resting ECG ('Normal', 'ST', 'LVH')")
    MaxHR: float = Field(..., ge=50, le=230, description="Maximum heart rate achieved (bpm)")
    ExerciseAngina: str = Field(..., description="Exercise-induced angina ('Y' or 'N')")
    Oldpeak: float = Field(..., ge=-3.0, le=7.0, description="ST depression induced by exercise (mm)")
    ST_Slope: str = Field(..., description="Slope of the peak exercise ST segment ('Up', 'Flat', 'Down')")
