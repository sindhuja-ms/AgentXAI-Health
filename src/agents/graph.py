"""
AgentXAI-Health: Multi-Agent LangGraph Workflow
===============================================
Constructs the clinical Multi-Disciplinary Team (MDT) graph using LangGraph,
integrating quantitative ML risk predictions, local XAI (SHAP & LIME),
and specialized clinical agents (Intake, Cardiologist, Lifestyle, Supervisor)
grounded in Chen et al. (2025) and Collaço et al. (2026).
"""

import os
from pathlib import Path
from typing import Dict, Any, List, Literal
import pandas as pd
from langgraph.graph import StateGraph, START, END

PROJECT_ROOT = Path(__file__).resolve().parents[2]

from .state import AgentState, PatientInputSchema
from .prompts import (
    INTAKE_SYSTEM_PROMPT,
    CARDIOLOGIST_SYSTEM_PROMPT,
    LIFESTYLE_SYSTEM_PROMPT,
    SUPERVISOR_SYSTEM_PROMPT,
)
from .llm_utils import call_clinical_llm

try:
    from src.explainers import HeartXAIExplainer
except ImportError:
    from explainers import HeartXAIExplainer


# Global singleton explainer instance to optimize graph execution
_EXPLAINER_INSTANCE = None


def get_explainer() -> HeartXAIExplainer:
    """Lazy-load the HeartXAIExplainer instance."""
    global _EXPLAINER_INSTANCE
    if _EXPLAINER_INSTANCE is None:
        _EXPLAINER_INSTANCE = HeartXAIExplainer(
            model_path=str(PROJECT_ROOT / "models" / "best_model.pkl"),
            train_path=str(PROJECT_ROOT / "data" / "train.csv"),
        )
    return _EXPLAINER_INSTANCE


def encode_raw_patient(raw: Dict[str, Any]) -> Dict[str, float]:
    """
    Encode raw patient demographic and clinical dictionary into the exact
    20-feature one-hot encoded representation required by the trained model.
    """
    # If already encoded with 20 features, return as is
    if "ST_Slope_Flat" in raw and "Sex_M" in raw:
        return {k: float(v) for k, v in raw.items() if k != 'HeartDisease'}

    sex = str(raw.get('Sex', 'M')).upper()
    cp = str(raw.get('ChestPainType', 'ASY')).upper()
    ecg = str(raw.get('RestingECG', 'Normal')).title()
    angina = str(raw.get('ExerciseAngina', 'N')).upper()
    slope = str(raw.get('ST_Slope', 'Flat')).title()

    encoded = {
        'Age': float(raw.get('Age', 50)),
        'RestingBP': float(raw.get('RestingBP', 120)),
        'Cholesterol': float(raw.get('Cholesterol', 200)),
        'FastingBS': float(raw.get('FastingBS', 0)),
        'MaxHR': float(raw.get('MaxHR', 140)),
        'Oldpeak': float(raw.get('Oldpeak', 0.0)),
        'Sex_F': 1.0 if sex == 'F' else 0.0,
        'Sex_M': 1.0 if sex == 'M' else 0.0,
        'ChestPainType_ASY': 1.0 if cp == 'ASY' else 0.0,
        'ChestPainType_ATA': 1.0 if cp == 'ATA' else 0.0,
        'ChestPainType_NAP': 1.0 if cp == 'NAP' else 0.0,
        'ChestPainType_TA': 1.0 if cp == 'TA' else 0.0,
        'RestingECG_LVH': 1.0 if ecg == 'Lvh' or ecg == 'LVH' else 0.0,
        'RestingECG_Normal': 1.0 if ecg == 'Normal' else 0.0,
        'RestingECG_ST': 1.0 if ecg == 'St' or ecg == 'ST' else 0.0,
        'ExerciseAngina_N': 1.0 if angina == 'N' else 0.0,
        'ExerciseAngina_Y': 1.0 if angina == 'Y' else 0.0,
        'ST_Slope_Down': 1.0 if slope == 'Down' else 0.0,
        'ST_Slope_Flat': 1.0 if slope == 'Flat' else 0.0,
        'ST_Slope_Up': 1.0 if slope == 'Up' else 0.0,
    }
    return encoded


# -------------------------------------------------------------------------
# Node 1: Intake Agent Node
# -------------------------------------------------------------------------
def intake_node(state: AgentState) -> Dict[str, Any]:
    """
    Validates incoming patient vitals, verifies physiological sanity limits,
    and encodes the clinical profile for downstream predictive and MDT nodes.
    """
    patient = state.get("patient_data", {})
    history = state.get("discussion_history", [])

    # Validate using Pydantic schema if raw keys exist
    try:
        if "Age" in patient and "Sex" in patient:
            PatientInputSchema(**patient)
            validation_msg = "Passed clinical sanity validation (ACC/AHA physiological constraints)."
        else:
            validation_msg = "Pre-encoded feature dictionary provided; format validated."
    except Exception as err:
        validation_msg = f"Clinical Intake Warning: {err}"

    encoded = encode_raw_patient(patient)
    
    age = patient.get("Age", encoded.get("Age", "Unknown"))
    sex = patient.get("Sex", "M" if encoded.get("Sex_M", 0) == 1 else "F")
    bp = patient.get("RestingBP", encoded.get("RestingBP", "Unknown"))
    chol = patient.get("Cholesterol", encoded.get("Cholesterol", "Unknown"))
    cp = patient.get("ChestPainType", "ASY" if encoded.get("ChestPainType_ASY", 0) == 1 else "Non-ASY")
    slope = patient.get("ST_Slope", "Flat" if encoded.get("ST_Slope_Flat", 0) == 1 else "Non-Flat")

    summary = (
        f"[Intake Agent Summary]\n"
        f"Patient Demographics: {age}-year-old {sex} | Resting BP: {bp} mmHg | Cholesterol: {chol} mg/dL\n"
        f"Electrocardiogram: ST-Slope: {slope} | Oldpeak: {encoded.get('Oldpeak', 0.0)} mm | MaxHR: {encoded.get('MaxHR', 0.0)} bpm\n"
        f"Symptom Presentation: Chest Pain Type = {cp} | Exercise-Induced Angina = {'Yes' if encoded.get('ExerciseAngina_Y', 0) == 1 else 'No'}\n"
        f"Validation Status: {validation_msg}"
    )

    return {
        "intake_summary": summary,
        "encoded_features": encoded,
        "iteration_count": 0,
        "discussion_history": history + [{"agent": "Intake Agent", "content": summary}]
    }


# -------------------------------------------------------------------------
# Node 2: ML & XAI Engine Node
# -------------------------------------------------------------------------
def ml_xai_node(state: AgentState) -> Dict[str, Any]:
    """
    Invokes the trained Random Forest model and TreeSHAP/LIME explainers
    to calculate cardiovascular risk probability and granular local feature attributions.
    """
    encoded = state.get("encoded_features", {})
    history = state.get("discussion_history", [])
    explainer = get_explainer()

    patient_series = pd.Series(encoded)
    
    # 1. SHAP local attribution (skip disk PNG write on read-only Vercel serverless FS)
    shap_plot_path = (
        None
        if os.getenv("VERCEL")
        else str(PROJECT_ROOT / "reports" / "figures" / "patient_mdt_shap.png")
    )
    shap_results = explainer.get_patient_shap_explanation(
        patient_data=patient_series,
        output_plot_path=shap_plot_path,
        top_k=5
    )

    # 2. LIME local surrogate rules
    lime_rules = explainer.get_patient_lime_explanation(
        patient_data=patient_series,
        num_features=5
    )

    risk_prob = shap_results["predicted_risk_probability"]
    
    # Stratify risk category
    if risk_prob >= 0.70:
        risk_category = "High Risk"
    elif risk_prob >= 0.40:
        risk_category = "Moderate Risk"
    else:
        risk_category = "Low Risk"

    pred_results = {
        "risk_probability": risk_prob,
        "risk_category": risk_category,
        "predicted_class": shap_results["predicted_class"],
        "predicted_class_label": shap_results["predicted_class_label"],
        "base_expected_value": shap_results["base_expected_value"],
        "plot_path": shap_results.get("plot_path")
    }

    xai_insights = {
        "top_positive_features": shap_results["top_positive_contributors"],
        "top_negative_features": shap_results["top_negative_contributors"],
        "lime_rules": lime_rules
    }

    top_pos_names = [f"{item['feature']} (+{item['shap_value']:.3f})" for item in shap_results["top_positive_contributors"][:3]]
    top_pos_str = ", ".join(top_pos_names)

    ml_summary = (
        f"[ML & XAI Engine Output]\n"
        f"Calculated Heart Disease Probability: {risk_prob:.2%} | Category: {risk_category}\n"
        f"Base Population Expectation E[f(X)]: {shap_results['base_expected_value']:.2%}\n"
        f"Primary SHAP Risk Drivers: {top_pos_str}\n"
        f"Top LIME Decision Rule: {lime_rules[0]['rule'] if lime_rules else 'N/A'}"
    )

    return {
        "prediction_results": pred_results,
        "xai_insights": xai_insights,
        "discussion_history": history + [{"agent": "ML & XAI Engine", "content": ml_summary}]
    }


# -------------------------------------------------------------------------
# Node 3: Attending Cardiologist Node
# -------------------------------------------------------------------------
def cardiologist_node(state: AgentState) -> Dict[str, Any]:
    """
    Specialized Cardiologist Agent reviewing high-risk predictors (ST-Slope, Oldpeak, Chest Pain),
    providing pathophysiological clinical interpretations and diagnostic recommendations.
    """
    history = state.get("discussion_history", [])
    patient = state.get("patient_data", {})
    preds = state.get("prediction_results", {})
    xai = state.get("xai_insights", {})
    iteration = state.get("iteration_count", 0)

    context = (
        f"Patient Information: {patient}\n"
        f"ML Risk Prediction: Probability={preds.get('risk_probability'):.4f}, Category={preds.get('risk_category')}\n"
        f"SHAP Positive Risk Drivers: {xai.get('top_positive_features')}\n"
        f"SHAP Protective Factors: {xai.get('top_negative_features')}\n"
        f"LIME Decision Rules: {xai.get('lime_rules')}\n"
        f"Review Cycle: {iteration}\n"
    )

    if state.get("supervisor_evaluation"):
        context += f"\nPrevious Supervisor Feedback to Address: {state['supervisor_evaluation']}\n"

    notes = call_clinical_llm(
        role="cardiologist",
        system_prompt=CARDIOLOGIST_SYSTEM_PROMPT,
        context_prompt=context,
        state=state
    )

    return {
        "cardiologist_notes": notes,
        "discussion_history": history + [{"agent": "Attending Cardiologist", "content": notes}]
    }


# -------------------------------------------------------------------------
# Node 4: Lifestyle Advisory Node
# -------------------------------------------------------------------------
def lifestyle_node(state: AgentState) -> Dict[str, Any]:
    """
    Specialized Lifestyle Agent targeting modifiable metrics (Cholesterol, Resting BP, MaxHR)
    and formulating evidence-based non-pharmacological interventions aligned with cardiologist alerts.
    """
    history = state.get("discussion_history", [])
    patient = state.get("patient_data", {})
    preds = state.get("prediction_results", {})
    xai = state.get("xai_insights", {})
    cardio_notes = state.get("cardiologist_notes", "")

    context = (
        f"Patient Modifiable Metrics: Cholesterol={patient.get('Cholesterol')} mg/dL, "
        f"RestingBP={patient.get('RestingBP')} mmHg, MaxHR={patient.get('MaxHR')} bpm, "
        f"FastingBS={patient.get('FastingBS')}\n"
        f"Risk Level: {preds.get('risk_category')} ({preds.get('risk_probability'):.2%})\n"
        f"Attending Cardiologist Notes: {cardio_notes}\n"
        f"Top Risk Drivers from XAI: {xai.get('top_positive_features')}\n"
        "Please provide targeted non-pharmacological interventions (Diet, Exercise precautions, Sodium, Stress)."
    )

    advisory = call_clinical_llm(
        role="lifestyle",
        system_prompt=LIFESTYLE_SYSTEM_PROMPT,
        context_prompt=context,
        state=state
    )

    return {
        "lifestyle_advisory": advisory,
        "discussion_history": history + [{"agent": "Lifestyle Specialist", "content": advisory}]
    }


# -------------------------------------------------------------------------
# Node 5: Lead Physician Supervisor Node
# -------------------------------------------------------------------------
def supervisor_node(state: AgentState) -> Dict[str, Any]:
    """
    Lead Physician Supervisor auditing recommendations against SHAP feature weights,
    verifying factual grounding, ensuring clinical safety, and synthesizing the final MDT consensus report.
    """
    history = state.get("discussion_history", [])
    patient = state.get("patient_data", {})
    preds = state.get("prediction_results", {})
    xai = state.get("xai_insights", {})
    cardio_notes = state.get("cardiologist_notes", "")
    life_notes = state.get("lifestyle_advisory", "")
    current_iter = state.get("iteration_count", 0) + 1

    context = (
        f"Review Cycle: {current_iter} (Maximum allowable: 2)\n"
        f"Patient Profile: {patient}\n"
        f"Quantitative Prediction: {preds.get('risk_probability'):.4f} ({preds.get('risk_category')})\n"
        f"Ground-Truth SHAP Drivers: {xai.get('top_positive_features')}\n"
        f"Ground-Truth SHAP Protective: {xai.get('top_negative_features')}\n"
        f"Ground-Truth LIME Rules: {xai.get('lime_rules')}\n\n"
        f"Cardiologist Evaluation:\n{cardio_notes}\n\n"
        f"Lifestyle Advisory:\n{life_notes}\n\n"
        "Audit instructions:\n"
        "1. Check if Cardiologist claims are 100% corroborated by SHAP positive weights.\n"
        "2. Check if Lifestyle plan honors cardiac safety constraints (e.g. no intense workouts if silent ischemia).\n"
        "3. If sound, output 'STATUS: APPROVED' and compile the FINAL MULTI-DISCIPLINARY TEAM CONSENSUS REPORT.\n"
        "4. If unaligned and cycle < 2, output 'STATUS: REVISE' with critiques."
    )

    eval_report = call_clinical_llm(
        role="supervisor",
        system_prompt=SUPERVISOR_SYSTEM_PROMPT,
        context_prompt=context,
        state=state
    )

    # Determine approval status
    approved = ("STATUS: APPROVED" in eval_report) or (current_iter >= 2)

    return {
        "supervisor_evaluation": eval_report,
        "final_consensus_report": eval_report,
        "iteration_count": current_iter,
        "review_approved": approved,
        "discussion_history": history + [{"agent": "Lead Physician Supervisor", "content": eval_report}]
    }


# -------------------------------------------------------------------------
# Conditional Routing
# -------------------------------------------------------------------------
def should_continue(state: AgentState) -> Literal["revise", "end"]:
    """
    Evaluates whether the clinical deliberation requires refinement or has achieved consensus.
    Enforces maximum of 2 review iterations per Chen et al. (2025).
    """
    iteration = state.get("iteration_count", 1)
    approved = state.get("review_approved", False)

    if approved or iteration >= 2:
        return "end"
    return "revise"


# -------------------------------------------------------------------------
# LangGraph Workflow Construction
# -------------------------------------------------------------------------
def build_agent_graph() -> StateGraph:
    """
    Constructs and compiles the StateGraph for the clinical Multi-Disciplinary Team (MDT).
    """
    workflow = StateGraph(AgentState)

    # Add specialized agent nodes
    workflow.add_node("intake_node", intake_node)
    workflow.add_node("ml_xai_node", ml_xai_node)
    workflow.add_node("cardiologist_node", cardiologist_node)
    workflow.add_node("lifestyle_node", lifestyle_node)
    workflow.add_node("supervisor_node", supervisor_node)

    # Define linear execution flow
    workflow.add_edge(START, "intake_node")
    workflow.add_edge("intake_node", "ml_xai_node")
    workflow.add_edge("ml_xai_node", "cardiologist_node")
    workflow.add_edge("cardiologist_node", "lifestyle_node")
    workflow.add_edge("lifestyle_node", "supervisor_node")

    # Define conditional supervisor routing
    workflow.add_conditional_edges(
        "supervisor_node",
        should_continue,
        {
            "revise": "cardiologist_node",
            "end": END
        }
    )

    return workflow.compile()


# Export compiled workflow instance
agent_workflow = build_agent_graph()
