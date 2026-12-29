"""
AgentXAI-Health: Clinical Decision Support Dashboard
====================================================
Faculty-ready Streamlit web interface for explainable cardiovascular risk
assessment and Multi-Disciplinary Team (MDT) clinical deliberation.

Supports Smart Dual Mode:
1. FastAPI Backend Mode: Calls `API_URL/api/v1/assess` (default http://localhost:8000)
2. Standalone In-Process Mode: Automatically invokes the compiled LangGraph
   `agent_workflow` directly when the FastAPI service is not reachable
   (ideal for Streamlit Community Cloud or single-command local demos).
"""

import json
import os
import re
import sys
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Tuple

import pandas as pd
import plotly.graph_objects as go
import requests
import streamlit as st

# -------------------------------------------------------------------------
# Page Configuration (must be the first Streamlit call)
# -------------------------------------------------------------------------
st.set_page_config(
    page_title="AgentXAI-Health | Cardiac Risk Decision Support",
    page_icon="❤️",
    layout="wide",
    initial_sidebar_state="expanded",
)

# -------------------------------------------------------------------------
# Project Paths & Environment
# -------------------------------------------------------------------------
PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

API_URL = os.getenv("API_URL", "http://localhost:8000").rstrip("/")
METADATA_PATH = PROJECT_ROOT / "models" / "model_metadata.json"
FIGURES_DIR = PROJECT_ROOT / "reports" / "figures"

# -------------------------------------------------------------------------
# Clinical Dictionaries & Demo Presets
# -------------------------------------------------------------------------
SEX_LABELS = {
    "M": "Male",
    "F": "Female",
}

CHEST_PAIN_LABELS = {
    "ASY": "Asymptomatic (Silent / No Chest Pain)",
    "ATA": "Atypical Angina (Non-classic chest discomfort)",
    "NAP": "Non-Anginal Pain (Unlikely cardiac origin)",
    "TA": "Typical Angina (Classic exertional chest pain)",
}

RESTING_ECG_LABELS = {
    "Normal": "Normal Sinus Rhythm",
    "ST": "ST-T Wave Abnormality",
    "LVH": "Left Ventricular Hypertrophy (LVH)",
}

FASTING_BS_LABELS = {
    0: "No (≤ 120 mg/dL)",
    1: "Yes (> 120 mg/dL)",
}

EXERCISE_ANGINA_LABELS = {
    "N": "No",
    "Y": "Yes",
}

ST_SLOPE_LABELS = {
    "Up": "Upsloping (Normal exercise response)",
    "Flat": "Flat (Possible myocardial ischemia)",
    "Down": "Downsloping (High ischemic concern)",
}

FEATURE_DISPLAY_NAMES = {
    "Age": "Patient Age",
    "RestingBP": "Resting Blood Pressure",
    "Cholesterol": "Serum Cholesterol",
    "FastingBS": "Elevated Fasting Blood Sugar (>120 mg/dL)",
    "MaxHR": "Maximum Heart Rate Achieved",
    "Oldpeak": "ST Depression (Oldpeak)",
    "Sex_M": "Sex: Male",
    "Sex_F": "Sex: Female",
    "ChestPainType_ASY": "Chest Pain: Asymptomatic (Silent)",
    "ChestPainType_ATA": "Chest Pain: Atypical Angina",
    "ChestPainType_NAP": "Chest Pain: Non-Anginal",
    "ChestPainType_TA": "Chest Pain: Typical Angina",
    "RestingECG_Normal": "Resting ECG: Normal",
    "RestingECG_ST": "Resting ECG: ST-T Abnormality",
    "RestingECG_LVH": "Resting ECG: LVH",
    "ExerciseAngina_Y": "Exercise-Induced Angina: Yes",
    "ExerciseAngina_N": "Exercise-Induced Angina: No",
    "ST_Slope_Up": "ST Slope: Upsloping",
    "ST_Slope_Flat": "ST Slope: Flat",
    "ST_Slope_Down": "ST Slope: Downsloping",
}

HIGH_RISK_PRESET = {
    "Age": 58,
    "Sex": "M",
    "ChestPainType": "ASY",
    "RestingBP": 140,
    "Cholesterol": 280,
    "FastingBS": 1,
    "RestingECG": "Normal",
    "MaxHR": 125,
    "ExerciseAngina": "Y",
    "Oldpeak": 2.2,
    "ST_Slope": "Flat",
}

LOW_RISK_PRESET = {
    "Age": 38,
    "Sex": "F",
    "ChestPainType": "ATA",
    "RestingBP": 114,
    "Cholesterol": 185,
    "FastingBS": 0,
    "RestingECG": "Normal",
    "MaxHR": 176,
    "ExerciseAngina": "N",
    "Oldpeak": 0.0,
    "ST_Slope": "Up",
}

# -------------------------------------------------------------------------
# Custom Clinical Dashboard Styling
# -------------------------------------------------------------------------
st.markdown(
    """
    <style>
    /* Clean page spacing and typography */
    .block-container {
        padding-top: 1.4rem;
        padding-bottom: 2rem;
    }

    /* Header banner */
    .clinical-header {
        background: linear-gradient(135deg, #0F2942 0%, #174B7A 100%);
        color: #FFFFFF;
        padding: 1.35rem 1.75rem;
        border-radius: 14px;
        margin-bottom: 1.25rem;
        box-shadow: 0 4px 14px rgba(15, 41, 66, 0.14);
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.75rem;
    }
    .clinical-header h1 {
        margin: 0;
        font-size: 1.7rem;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #FFFFFF;
    }
    .clinical-header p {
        margin: 0.3rem 0 0 0;
        font-size: 0.94rem;
        color: #D8E9F8;
    }
    .header-pill {
        background: rgba(255, 255, 255, 0.15);
        border: 1px solid rgba(255, 255, 255, 0.28);
        color: #FFFFFF;
        padding: 0.35rem 0.85rem;
        border-radius: 999px;
        font-size: 0.8rem;
        font-weight: 600;
        white-space: nowrap;
    }

    /* Metric & status cards */
    .kpi-card {
        background: #FFFFFF;
        border: 1px solid #E2E8F0;
        border-radius: 12px;
        padding: 1.15rem 1.25rem;
        box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
        height: 100%;
    }
    .kpi-label {
        font-size: 0.78rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #64748B;
        margin-bottom: 0.45rem;
    }
    .kpi-value {
        font-size: 1.75rem;
        font-weight: 700;
        color: #0F172A;
        line-height: 1.2;
    }
    .kpi-sub {
        font-size: 0.84rem;
        color: #475569;
        margin-top: 0.45rem;
        line-height: 1.4;
    }

    /* Risk badges */
    .risk-badge {
        display: inline-block;
        padding: 0.4rem 0.95rem;
        border-radius: 999px;
        font-weight: 700;
        font-size: 1.05rem;
        letter-spacing: 0.01em;
        margin-top: 0.15rem;
    }
    .risk-low {
        background-color: #DCFCE7;
        color: #166534;
        border: 1px solid #86EFAC;
    }
    .risk-moderate {
        background-color: #FEF3C7;
        color: #92400E;
        border: 1px solid #FCD34D;
    }
    .risk-high {
        background-color: #FEE2E2;
        color: #991B1B;
        border: 1px solid #FCA5A5;
    }

    /* Mode badges */
    .mode-badge {
        display: inline-block;
        padding: 0.35rem 0.85rem;
        border-radius: 999px;
        font-weight: 600;
        font-size: 0.92rem;
        margin-top: 0.2rem;
    }
    .mode-live {
        background-color: #DBEAFE;
        color: #1E40AF;
        border: 1px solid #93C5FD;
    }
    .mode-fallback {
        background-color: #F1F5F9;
        color: #334155;
        border: 1px solid #CBD5E1;
    }

    /* MDT pipeline strip */
    .mdt-pipeline {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.45rem;
        background: #F8FAFC;
        border: 1px solid #E2E8F0;
        border-radius: 10px;
        padding: 0.75rem 1rem;
        margin-bottom: 1.1rem;
        font-size: 0.86rem;
        color: #1E293B;
    }
    .mdt-step {
        background: #FFFFFF;
        border: 1px solid #CBD5E1;
        border-radius: 8px;
        padding: 0.3rem 0.7rem;
        font-weight: 600;
        color: #0F2942;
    }
    .mdt-arrow {
        color: #64748B;
        font-weight: 700;
    }

    /* Consensus container */
    .consensus-box {
        background: #F8FAFC;
        border: 1px solid #CBD5E1;
        border-left: 5px solid #0F4C81;
        border-radius: 10px;
        padding: 1.25rem 1.4rem;
        color: #0F172A;
        margin-top: 0.5rem;
        margin-bottom: 1rem;
    }

    /* Clinical disclaimer banner */
    .disclaimer-banner {
        background: #FFFBEB;
        border: 1px solid #FDE68A;
        border-left: 4px solid #D97706;
        border-radius: 10px;
        padding: 0.85rem 1.1rem;
        margin-top: 1.75rem;
        font-size: 0.84rem;
        color: #78350F;
        line-height: 1.45;
    }

    /* Model metric cards */
    .model-kpi {
        background: #FFFFFF;
        border: 1px solid #E2E8F0;
        border-top: 3px solid #174B7A;
        border-radius: 10px;
        padding: 0.9rem 1rem;
        text-align: center;
        box-shadow: 0 2px 5px rgba(15, 23, 42, 0.03);
    }
    .model-kpi.highlight {
        border-top: 3px solid #0D9488;
        background: #F0FDFA;
    }
    .model-kpi-title {
        font-size: 0.76rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #64748B;
    }
    .model-kpi-num {
        font-size: 1.55rem;
        font-weight: 700;
        color: #0F172A;
        margin-top: 0.25rem;
    }
    .model-kpi-note {
        font-size: 0.73rem;
        color: #0F766E;
        font-weight: 600;
        margin-top: 0.15rem;
    }
    </style>
    """,
    unsafe_allow_html=True,
)


# -------------------------------------------------------------------------
# Helper Functions: Data Loading, Dual-Mode Assessment & Formatting
# -------------------------------------------------------------------------
@st.cache_data(show_spinner=False)
def load_model_metadata() -> Dict[str, Any]:
    """Load model evaluation metadata from disk (with FastAPI fallback)."""
    if METADATA_PATH.exists():
        with METADATA_PATH.open("r", encoding="utf-8") as f:
            return json.load(f)
    try:
        resp = requests.get(f"{API_URL}/api/v1/model-metrics", timeout=(1.5, 5))
        if resp.status_code == 200:
            return resp.json()
    except requests.exceptions.RequestException:
        pass
    return {}


def _run_in_process_assessment(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Execute the compiled LangGraph MDT workflow directly in-process."""
    import matplotlib
    matplotlib.use("Agg")

    # Ensure relative paths inside src/agents/graph.py resolve cleanly
    if not (Path.cwd() / "models" / "best_model.pkl").exists():
        os.chdir(PROJECT_ROOT)

    from src.agents.graph import agent_workflow
    from src.agents.llm_utils import get_llm_mode, reset_llm_mode_tracker
    from src.agents.state import AgentState

    initial_state: AgentState = {
        "patient_data": payload,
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

    reset_llm_mode_tracker()
    final_state = agent_workflow.invoke(initial_state)
    llm_mode = get_llm_mode()

    return {
        "prediction_results": final_state.get("prediction_results", {}),
        "xai_insights": final_state.get("xai_insights", {}),
        "cardiologist_notes": final_state.get("cardiologist_notes", ""),
        "lifestyle_advisory": final_state.get("lifestyle_advisory", ""),
        "supervisor_evaluation": final_state.get("supervisor_evaluation", ""),
        "final_consensus_report": final_state.get("final_consensus_report", ""),
        "llm_mode": llm_mode,
    }


def run_dual_mode_assessment(payload: Dict[str, Any]) -> Tuple[Dict[str, Any], str]:
    """
    Smart Dual Mode:
    1. Attempt POST to FastAPI backend at `{API_URL}/api/v1/assess`.
    2. If unreachable (e.g., standalone Streamlit deployment), seamlessly
       execute `agent_workflow` in-process.
    """
    try:
        response = requests.post(
            f"{API_URL}/api/v1/assess",
            json=payload,
            timeout=(1.5, 60),
        )
        if response.status_code == 200:
            return response.json(), "FastAPI Backend"
        if response.status_code == 422:
            detail = response.json().get("detail", "Invalid clinical input values.")
            raise ValueError(f"Clinical validation error: {detail}")
    except requests.exceptions.RequestException:
        pass

    result = _run_in_process_assessment(payload)
    return result, "Standalone In-Process Engine"


def humanize_feature_name(raw_feature: str) -> str:
    """Convert raw model feature column names to plain-English clinical labels."""
    return FEATURE_DISPLAY_NAMES.get(raw_feature, raw_feature.replace("_", " "))


def humanize_lime_rule(rule: str) -> str:
    """Translate raw LIME tabular decision rules into clinician-friendly phrasing."""
    translated = rule
    # Replace known feature tokens cleanly (longest names first to prevent partial overlap)
    for raw_key in sorted(FEATURE_DISPLAY_NAMES.keys(), key=len, reverse=True):
        if raw_key in translated:
            label = FEATURE_DISPLAY_NAMES[raw_key]
            # Handle binary indicator inequalities like "ST_Slope_Up <= 0.00" or "0.00 < ST_Slope_Flat <= 1.00"
            if "_" in raw_key or raw_key == "FastingBS":
                if re.fullmatch(rf"{re.escape(raw_key)}\s*<=\s*0(\.0+)?", translated.strip()):
                    return f"Absent: {label}"
                if re.fullmatch(
                    rf"(0(\.0+)?\s*<\s*)?{re.escape(raw_key)}\s*(>|<=|>=)\s*(0(\.0+)?|1(\.0+)?)",
                    translated.strip(),
                ):
                    if "<= 0" in translated:
                        return f"Absent: {label}"
                    return f"Present: {label}"
            translated = translated.replace(raw_key, label)
    return translated


def clean_report_markdown(text: str) -> str:
    """Format ASCII divider bars into clean Markdown horizontal rules."""
    if not text:
        return "_No report generated._"
    cleaned = re.sub(r"={10,}", "\n---\n", text)
    return cleaned.strip()


def split_supervisor_sections(supervisor_text: str) -> Tuple[str, str]:
    """
    Separate the Supervisor's audit commentary from the Final Consensus Report
    when both appear in the same response block.
    """
    marker = "FINAL MULTI-DISCIPLINARY TEAM"
    if marker in supervisor_text:
        idx = supervisor_text.find(marker)
        audit_part = re.sub(r"={10,}\s*$", "", supervisor_text[:idx]).strip()
        consensus_part = re.sub(r"^={10,}\s*", "", supervisor_text[idx:]).strip()
        consensus_part = re.sub(r"={10,}", "\n---\n", consensus_part)
        return clean_report_markdown(audit_part), consensus_part
    return clean_report_markdown(supervisor_text), clean_report_markdown(supervisor_text)


def build_downloadable_markdown(patient: Dict[str, Any], result: Dict[str, Any], engine_source: str) -> str:
    """Compose a complete, clinician-ready Markdown report for download."""
    preds = result.get("prediction_results", {})
    xai = result.get("xai_insights", {})
    risk_prob = float(preds.get("risk_probability", 0.0))
    risk_cat = preds.get("risk_category", "Unknown")
    base_val = float(preds.get("base_expected_value", 0.5521))
    llm_mode_label = "Live Gemini" if result.get("llm_mode") == "live" else "Clinical Fallback"
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M")

    lines = [
        "# AgentXAI-Health — Clinical Risk & Multi-Agent Consensus Report",
        "",
        f"- **Generated:** {timestamp}",
        f"- **Predicted Cardiovascular Risk:** **{risk_prob * 100:.1f}% ({risk_cat})**",
        f"- **Population Baseline Expectation:** {base_val * 100:.1f}%",
        f"- **AI Reasoning Mode:** {llm_mode_label} ({engine_source})",
        "",
        "---",
        "",
        "## 1. Patient Clinical Profile",
        "",
        "| Clinical Parameter | Recorded Value |",
        "|---|---|",
        f"| Age | {patient['Age']} years |",
        f"| Sex | {SEX_LABELS.get(patient['Sex'], patient['Sex'])} |",
        f"| Chest Pain Type | {CHEST_PAIN_LABELS.get(patient['ChestPainType'], patient['ChestPainType'])} |",
        f"| Resting Blood Pressure | {patient['RestingBP']} mm Hg |",
        f"| Serum Cholesterol | {patient['Cholesterol']} mg/dL |",
        f"| Fasting Blood Sugar > 120 mg/dL | {FASTING_BS_LABELS.get(patient['FastingBS'], patient['FastingBS'])} |",
        f"| Resting ECG | {RESTING_ECG_LABELS.get(patient['RestingECG'], patient['RestingECG'])} |",
        f"| Maximum Heart Rate | {patient['MaxHR']} bpm |",
        f"| Exercise-Induced Angina | {EXERCISE_ANGINA_LABELS.get(patient['ExerciseAngina'], patient['ExerciseAngina'])} |",
        f"| ST Depression (Oldpeak) | {patient['Oldpeak']} mm |",
        f"| ST Slope | {ST_SLOPE_LABELS.get(patient['ST_Slope'], patient['ST_Slope'])} |",
        "",
        "## 2. Explainable AI (SHAP & LIME) Attribution Summary",
        "",
        "### Top Risk-Increasing Drivers (TreeSHAP)",
    ]
    for item in xai.get("top_positive_features", []):
        lines.append(
            f"- **{humanize_feature_name(item['feature'])}** (Value: {item['value']}): `+{item['shap_value']:.4f}`"
        )

    lines.append("")
    lines.append("### Top Protective / Risk-Lowering Factors (TreeSHAP)")
    for item in xai.get("top_negative_features", []):
        lines.append(
            f"- **{humanize_feature_name(item['feature'])}** (Value: {item['value']}): `{item['shap_value']:.4f}`"
        )

    lines.append("")
    lines.append("### Local Surrogate Rules (LIME)")
    for rule in xai.get("lime_rules", []):
        sign = "+" if rule["weight"] > 0 else ""
        direction = "Increases Risk" if rule["weight"] > 0 else "Protective"
        lines.append(
            f"- **{humanize_lime_rule(rule['rule'])}** (`{sign}{rule['weight']:.4f}` — {direction})"
        )

    lines.extend(
        [
            "",
            "---",
            "",
            "## 3. Multi-Disciplinary Team (MDT) Specialist Evaluations",
            "",
            "### Cardiologist Specialist Agent",
            result.get("cardiologist_notes", ""),
            "",
            "### Preventive & Lifestyle Advisory Agent",
            result.get("lifestyle_advisory", ""),
            "",
            "### Supervisor / Lead Physician Audit & Final Consensus",
            clean_report_markdown(result.get("final_consensus_report", "")),
            "",
            "---",
            "",
            "> **Clinical Disclaimer:** AgentXAI-Health is an academic clinical decision-support prototype created for educational and research evaluation. It is not a certified medical device and must not be used as a substitute for professional medical advice, diagnosis, or treatment.",
        ]
    )
    return "\n".join(lines)


# -------------------------------------------------------------------------
# Interactive Plotly Chart Builders
# -------------------------------------------------------------------------
def build_risk_gauge(risk_prob: float, base_prob: float, risk_category: str) -> go.Figure:
    """Create a Plotly gauge indicator for predicted cardiovascular risk."""
    pct = round(risk_prob * 100, 1)
    base_pct = round(base_prob * 100, 1)

    if risk_category == "High Risk":
        bar_color = "#DC2626"
    elif risk_category == "Moderate Risk":
        bar_color = "#D97706"
    else:
        bar_color = "#16A34A"

    fig = go.Figure(
        go.Indicator(
            mode="gauge+number+delta",
            value=pct,
            number={"suffix": "%", "font": {"size": 34, "color": "#0F172A"}},
            delta={
                "reference": base_pct,
                "suffix": "% vs baseline",
                "increasing": {"color": "#DC2626"},
                "decreasing": {"color": "#16A34A"},
                "font": {"size": 13},
            },
            title={"text": "Predicted Risk Probability", "font": {"size": 14, "color": "#475569"}},
            gauge={
                "axis": {"range": [0, 100], "tickwidth": 1, "tickcolor": "#94A3B8"},
                "bar": {"color": bar_color, "thickness": 0.3},
                "bgcolor": "#FFFFFF",
                "borderwidth": 1,
                "bordercolor": "#E2E8F0",
                "steps": [
                    {"range": [0, 40], "color": "#DCFCE7"},
                    {"range": [40, 70], "color": "#FEF3C7"},
                    {"range": [70, 100], "color": "#FEE2E2"},
                ],
                "threshold": {
                    "line": {"color": "#0F2942", "width": 3},
                    "thickness": 0.8,
                    "value": base_pct,
                },
            },
        )
    )
    fig.update_layout(
        height=230,
        margin=dict(l=20, r=20, t=42, b=10),
        paper_bgcolor="rgba(0,0,0,0)",
        font={"family": "sans-serif"},
    )
    return fig


def build_shap_bar_chart(
    top_pos: List[Dict[str, Any]], top_neg: List[Dict[str, Any]]
) -> go.Figure:
    """Interactive diverging horizontal bar chart for local SHAP feature impacts."""
    combined = []
    for item in top_pos:
        combined.append(
            {
                "label": humanize_feature_name(item["feature"]),
                "shap_value": float(item["shap_value"]),
                "value": item["value"],
                "direction": "Increases Risk",
            }
        )
    for item in top_neg:
        combined.append(
            {
                "label": humanize_feature_name(item["feature"]),
                "shap_value": float(item["shap_value"]),
                "value": item["value"],
                "direction": "Protective (Lowers Risk)",
            }
        )

    # Sort by absolute magnitude ascending so largest drivers sit at top of horizontal bar chart
    combined.sort(key=lambda x: abs(x["shap_value"]))

    labels = [c["label"] for c in combined]
    values = [c["shap_value"] for c in combined]
    colors = ["#DC2626" if v > 0 else "#0D9488" for v in values]
    hover_texts = [
        f"<b>{c['label']}</b><br>Recorded Value: {c['value']}<br>"
        f"SHAP Impact: {c['shap_value']:+.4f}<br>Effect: {c['direction']}"
        for c in combined
    ]
    bar_text = [f"{v:+.3f}" for v in values]

    fig = go.Figure(
        go.Bar(
            x=values,
            y=labels,
            orientation="h",
            marker=dict(color=colors, line=dict(width=0)),
            text=bar_text,
            textposition="outside",
            hovertext=hover_texts,
            hoverinfo="text",
        )
    )
    fig.add_vline(x=0, line_width=1.5, line_color="#64748B")
    fig.update_layout(
        title=dict(
            text="Local Feature Impact (TreeSHAP)",
            font=dict(size=15, color="#0F172A"),
            x=0,
        ),
        xaxis_title="SHAP Contribution to Heart Disease Risk (← Protective | Risk-Increasing →)",
        yaxis_title="",
        height=390,
        margin=dict(l=10, r=45, t=48, b=45),
        plot_bgcolor="#FFFFFF",
        paper_bgcolor="rgba(0,0,0,0)",
        xaxis=dict(gridcolor="#F1F5F9", zeroline=False),
        yaxis=dict(tickfont=dict(size=12, color="#1E293B")),
        showlegend=False,
    )
    return fig


def build_lime_rules_chart(lime_rules: List[Dict[str, Any]]) -> go.Figure:
    """Interactive horizontal bar chart for top 5 LIME local decision rules."""
    top_rules = lime_rules[:5]
    items = [
        {
            "label": humanize_lime_rule(r["rule"]),
            "raw_rule": r["rule"],
            "weight": float(r["weight"]),
            "direction": "Increases Risk" if float(r["weight"]) > 0 else "Protective (Lowers Risk)",
        }
        for r in top_rules
    ]
    items.sort(key=lambda x: abs(x["weight"]))

    labels = [i["label"] for i in items]
    weights = [i["weight"] for i in items]
    colors = ["#DC2626" if w > 0 else "#0D9488" for w in weights]
    hover_texts = [
        f"<b>{i['label']}</b><br>Model Condition: {i['raw_rule']}<br>"
        f"LIME Weight: {i['weight']:+.4f}<br>Effect: {i['direction']}"
        for i in items
    ]
    bar_text = [f"{w:+.3f}" for w in weights]

    fig = go.Figure(
        go.Bar(
            x=weights,
            y=labels,
            orientation="h",
            marker=dict(color=colors, line=dict(width=0)),
            text=bar_text,
            textposition="outside",
            hovertext=hover_texts,
            hoverinfo="text",
        )
    )
    fig.add_vline(x=0, line_width=1.5, line_color="#64748B")
    fig.update_layout(
        title=dict(
            text="Top 5 Local Decision Rules (LIME Surrogate)",
            font=dict(size=15, color="#0F172A"),
            x=0,
        ),
        xaxis_title="Local Rule Weight (← Protective | Risk-Increasing →)",
        yaxis_title="",
        height=390,
        margin=dict(l=10, r=45, t=48, b=45),
        plot_bgcolor="#FFFFFF",
        paper_bgcolor="rgba(0,0,0,0)",
        xaxis=dict(gridcolor="#F1F5F9", zeroline=False),
        yaxis=dict(tickfont=dict(size=12, color="#1E293B")),
        showlegend=False,
    )
    return fig


# -------------------------------------------------------------------------
# Session State Initialization & Preset Callbacks
# -------------------------------------------------------------------------
def _init_form_state() -> None:
    """Initialize patient intake fields in session state once."""
    for key, default_val in HIGH_RISK_PRESET.items():
        state_key = f"input_{key}"
        if state_key not in st.session_state:
            st.session_state[state_key] = default_val


def _apply_preset(preset: Dict[str, Any], preset_name: str) -> None:
    """Callback to populate sidebar clinical widgets from a preset case."""
    for key, val in preset.items():
        st.session_state[f"input_{key}"] = val
    st.session_state["active_preset_notice"] = preset_name


_init_form_state()


# -------------------------------------------------------------------------
# Sidebar — Patient Clinical Intake Form
# -------------------------------------------------------------------------
with st.sidebar:
    st.markdown("### 🩺 Patient Clinical Intake")
    st.caption("Load a preset evaluation case or adjust clinical vitals below.")

    preset_col1, preset_col2 = st.columns(2)
    with preset_col1:
        st.button(
            "Load High-Risk Demo Patient",
            on_click=_apply_preset,
            args=(HIGH_RISK_PRESET, "High-Risk Demo Patient (58yo Male)"),
            width="stretch",
        )
    with preset_col2:
        st.button(
            "Load Low-Risk Demo Patient",
            on_click=_apply_preset,
            args=(LOW_RISK_PRESET, "Low-Risk Demo Patient (38yo Female)"),
            width="stretch",
        )

    if st.session_state.get("active_preset_notice"):
        st.info(f"Loaded preset: **{st.session_state['active_preset_notice']}**")

    st.divider()

    st.markdown("**Demographics & Symptoms**")
    age = st.slider("Age (years)", min_value=20, max_value=100, key="input_Age")
    sex = st.selectbox(
        "Biological Sex",
        options=["M", "F"],
        format_func=lambda x: SEX_LABELS[x],
        key="input_Sex",
    )
    chest_pain = st.selectbox(
        "Chest Pain Type",
        options=["ASY", "ATA", "NAP", "TA"],
        format_func=lambda x: CHEST_PAIN_LABELS[x],
        key="input_ChestPainType",
    )

    st.markdown("**Vitals & Metabolic Labs**")
    resting_bp = st.slider(
        "Resting Blood Pressure (mm Hg)",
        min_value=80,
        max_value=220,
        key="input_RestingBP",
    )
    cholesterol = st.slider(
        "Serum Cholesterol (mg/dL)",
        min_value=100,
        max_value=600,
        key="input_Cholesterol",
    )
    fasting_bs = st.radio(
        "Fasting Blood Sugar > 120 mg/dL",
        options=[0, 1],
        format_func=lambda x: FASTING_BS_LABELS[x],
        horizontal=True,
        key="input_FastingBS",
    )

    st.markdown("**ECG & Exercise Stress Metrics**")
    resting_ecg = st.selectbox(
        "Resting ECG",
        options=["Normal", "ST", "LVH"],
        format_func=lambda x: RESTING_ECG_LABELS[x],
        key="input_RestingECG",
    )
    max_hr = st.slider(
        "Max Heart Rate Achieved (bpm)",
        min_value=60,
        max_value=220,
        key="input_MaxHR",
    )
    exercise_angina = st.radio(
        "Exercise-Induced Angina",
        options=["N", "Y"],
        format_func=lambda x: EXERCISE_ANGINA_LABELS[x],
        horizontal=True,
        key="input_ExerciseAngina",
    )
    oldpeak = st.slider(
        "Oldpeak — ST Depression (mm)",
        min_value=0.0,
        max_value=6.0,
        step=0.1,
        key="input_Oldpeak",
    )
    st_slope = st.selectbox(
        "Peak Exercise ST Slope",
        options=["Up", "Flat", "Down"],
        format_func=lambda x: ST_SLOPE_LABELS[x],
        key="input_ST_Slope",
    )

    st.divider()
    run_clicked = st.button(
        "Run Multi-Agent Risk Assessment",
        type="primary",
        width="stretch",
    )

patient_payload: Dict[str, Any] = {
    "Age": int(age),
    "Sex": sex,
    "ChestPainType": chest_pain,
    "RestingBP": float(resting_bp),
    "Cholesterol": float(cholesterol),
    "FastingBS": int(fasting_bs),
    "RestingECG": resting_ecg,
    "MaxHR": float(max_hr),
    "ExerciseAngina": exercise_angina,
    "Oldpeak": float(oldpeak),
    "ST_Slope": st_slope,
}

# Execute assessment when user clicks primary CTA
if run_clicked:
    with st.spinner(
        "Running Random Forest risk scoring, TreeSHAP/LIME attributions, and 5-node Multi-Agent MDT deliberation..."
    ):
        try:
            assessment_result, execution_source = run_dual_mode_assessment(patient_payload)
            st.session_state["assessment_result"] = assessment_result
            st.session_state["assessed_patient"] = dict(patient_payload)
            st.session_state["execution_source"] = execution_source
        except Exception as exc:
            st.error(f"Assessment could not be completed: {exc}")


# -------------------------------------------------------------------------
# Top Header Banner
# -------------------------------------------------------------------------
st.markdown(
    """
    <div class="clinical-header">
        <div>
            <h1>❤️ AgentXAI-Health — Cardiac Risk Decision Support</h1>
            <p>Explainable Machine Learning (TreeSHAP &amp; LIME) + LangGraph Multi-Disciplinary Clinical Committee</p>
        </div>
        <div class="header-pill">Academic Clinical Prototype • Capstone v1.0</div>
    </div>
    """,
    unsafe_allow_html=True,
)


# -------------------------------------------------------------------------
# Main Navigation Tabs
# -------------------------------------------------------------------------
tab_risk, tab_mdt, tab_model = st.tabs(
    [
        "📊 Patient Risk & XAI Explanation",
        "🩺 Multi-Agent Clinical Committee (MDT)",
        "📈 Model Performance & Global Insights",
    ]
)

assessment: Dict[str, Any] = st.session_state.get("assessment_result", {})
assessed_patient: Dict[str, Any] = st.session_state.get("assessed_patient", {})
execution_source: str = st.session_state.get("execution_source", "")


# =========================================================================
# TAB 1: Patient Risk & XAI Explanation
# =========================================================================
with tab_risk:
    if not assessment:
        st.info(
            "Use the **Patient Clinical Intake** sidebar on the left to load a demo patient "
            "(High-Risk or Low-Risk) or customize clinical vitals, then click **Run Multi-Agent Risk Assessment**."
        )
        intro_c1, intro_c2, intro_c3 = st.columns(3)
        with intro_c1:
            st.markdown(
                """
                <div class="kpi-card">
                    <div class="kpi-label">Step 1 • Predictive ML</div>
                    <div class="kpi-value">Random Forest</div>
                    <div class="kpi-sub">Selected for maximum clinical sensitivity (91.2% Recall) across 20 encoded cardiovascular features.</div>
                </div>
                """,
                unsafe_allow_html=True,
            )
        with intro_c2:
            st.markdown(
                """
                <div class="kpi-card">
                    <div class="kpi-label">Step 2 • Local Explainability</div>
                    <div class="kpi-value">SHAP + LIME</div>
                    <div class="kpi-sub">Quantifies exact positive risk drivers and protective factors for each individual patient profile.</div>
                </div>
                """,
                unsafe_allow_html=True,
            )
        with intro_c3:
            st.markdown(
                """
                <div class="kpi-card">
                    <div class="kpi-label">Step 3 • Multi-Agent MDT</div>
                    <div class="kpi-value">5-Node LangGraph</div>
                    <div class="kpi-sub">Cardiologist, Lifestyle Specialist, and Lead Physician Supervisor collaborate and audit against XAI weights.</div>
                </div>
                """,
                unsafe_allow_html=True,
            )
    else:
        preds = assessment.get("prediction_results", {})
        xai = assessment.get("xai_insights", {})
        risk_prob = float(preds.get("risk_probability", 0.0))
        risk_cat = preds.get("risk_category", "Unknown")
        base_val = float(preds.get("base_expected_value", 0.5521))
        pred_label = preds.get("predicted_class_label", "Unknown")
        llm_mode = assessment.get("llm_mode", "deterministic_fallback")

        # Badge styling
        if risk_cat == "High Risk":
            badge_class = "risk-high"
            badge_icon = "🔴"
        elif risk_cat == "Moderate Risk":
            badge_class = "risk-moderate"
            badge_icon = "🟠"
        else:
            badge_class = "risk-low"
            badge_icon = "🟢"

        if llm_mode == "live":
            mode_html = '<span class="mode-badge mode-live">✨ Live Gemini</span>'
            mode_desc = "Clinical reasoning generated live via Gemini 2.5 Flash."
        else:
            mode_html = '<span class="mode-badge mode-fallback">🛡️ Clinical Fallback</span>'
            mode_desc = "Evidence-grounded deterministic clinical engine active (no live API key required)."

        # Top KPI Row
        kpi_col1, kpi_col2, kpi_col3 = st.columns([1.15, 1.45, 1.15])

        with kpi_col1:
            st.markdown(
                f"""
                <div class="kpi-card">
                    <div class="kpi-label">Cardiovascular Risk Stratification</div>
                    <div class="risk-badge {badge_class}">{badge_icon} {risk_cat}</div>
                    <div class="kpi-sub">
                        <strong>Model Classification:</strong> {pred_label}<br>
                        <strong>Patient:</strong> {assessed_patient.get('Age')}yo {SEX_LABELS.get(assessed_patient.get('Sex', 'M'), 'M')}
                        • BP {int(assessed_patient.get('RestingBP', 0))} mm Hg • Chol {int(assessed_patient.get('Cholesterol', 0))} mg/dL
                    </div>
                </div>
                """,
                unsafe_allow_html=True,
            )

        with kpi_col2:
            gauge_fig = build_risk_gauge(risk_prob, base_val, risk_cat)
            st.plotly_chart(gauge_fig, width="stretch", config={"displayModeBar": False})

        with kpi_col3:
            st.markdown(
                f"""
                <div class="kpi-card">
                    <div class="kpi-label">AI Reasoning Mode</div>
                    <div>{mode_html}</div>
                    <div class="kpi-sub">
                        {mode_desc}<br>
                        <strong>Execution Path:</strong> {execution_source}
                    </div>
                </div>
                """,
                unsafe_allow_html=True,
            )

        st.markdown("---")

        # Side-by-side Interactive Plotly XAI Charts
        top_pos = xai.get("top_positive_features", [])
        top_neg = xai.get("top_negative_features", [])
        lime_rules = xai.get("lime_rules", [])

        chart_col1, chart_col2 = st.columns(2)
        with chart_col1:
            if top_pos or top_neg:
                shap_fig = build_shap_bar_chart(top_pos, top_neg)
                st.plotly_chart(shap_fig, width="stretch", config={"displayModeBar": False})
            else:
                st.warning("No local SHAP feature attributions were returned for this assessment.")

        with chart_col2:
            if lime_rules:
                lime_fig = build_lime_rules_chart(lime_rules)
                st.plotly_chart(lime_fig, width="stretch", config={"displayModeBar": False})
            else:
                st.warning("No local LIME decision rules were returned for this assessment.")

        # Plain-English Local Explanation Summary
        with st.expander("📝 Plain-English Local Explanation Summary", expanded=True):
            delta_pp = (risk_prob - base_val) * 100
            direction_word = "above" if delta_pp >= 0 else "below"
            st.markdown(
                f"Starting from a population baseline cardiovascular risk of **{base_val * 100:.1f}%**, "
                f"this patient's clinical profile shifts the estimated probability to **{risk_prob * 100:.1f}%** "
                f"({abs(delta_pp):.1f} percentage points {direction_word} baseline), placing them in the **{risk_cat}** tier."
            )

            sum_col1, sum_col2 = st.columns(2)
            with sum_col1:
                st.markdown("**Key Factors Pushing Risk Higher (Red Bars):**")
                if top_pos:
                    for feat in top_pos[:3]:
                        st.markdown(
                            f"- **{humanize_feature_name(feat['feature'])}** — contributed **+{feat['shap_value']:.3f}** toward higher risk."
                        )
                else:
                    st.markdown("- No major risk-elevating features detected.")

            with sum_col2:
                st.markdown("**Key Protective Factors Lowering Risk (Teal Bars):**")
                if top_neg:
                    for feat in top_neg[:3]:
                        st.markdown(
                            f"- **{humanize_feature_name(feat['feature'])}** — reduced risk score by **{feat['shap_value']:.3f}**."
                        )
                else:
                    st.markdown("- No strong protective factors offset the primary risk drivers.")

            if lime_rules:
                lead_rule = lime_rules[0]
                lead_effect = "elevates" if float(lead_rule["weight"]) > 0 else "lowers"
                st.markdown(
                    f"**Strongest Local Decision Rule (LIME):** *{humanize_lime_rule(lead_rule['rule'])}* "
                    f"({lead_effect} local risk estimate with weight `{float(lead_rule['weight']):+.3f}`)."
                )


# =========================================================================
# TAB 2: Multi-Agent Clinical Committee (MDT)
# =========================================================================
with tab_mdt:
    if not assessment:
        st.info(
            "Run a patient assessment from the sidebar to view the full Multi-Disciplinary Team (MDT) "
            "specialist deliberations, supervisory faithfulness audit, and downloadable clinical report."
        )
    else:
        st.markdown(
            """
            <div class="mdt-pipeline">
                <span class="mdt-step">1. Clinical Intake</span>
                <span class="mdt-arrow">→</span>
                <span class="mdt-step">2. ML &amp; XAI Engine</span>
                <span class="mdt-arrow">→</span>
                <span class="mdt-step">3. Cardiologist Agent</span>
                <span class="mdt-arrow">→</span>
                <span class="mdt-step">4. Lifestyle Agent</span>
                <span class="mdt-arrow">→</span>
                <span class="mdt-step">5. Lead Physician Audit</span>
            </div>
            """,
            unsafe_allow_html=True,
        )

        supervisor_raw = assessment.get("supervisor_evaluation", "")
        audit_text, consensus_text = split_supervisor_sections(supervisor_raw)
        is_approved = "STATUS: APPROVED" in supervisor_raw.upper()
        verdict_tag = "✅ APPROVED" if is_approved else "🔁 REVISED / REVIEWED"

        # 1. Cardiologist Specialist Agent
        with st.expander("🫀 1. Cardiologist Specialist Agent — Clinical Interpretation & Diagnostics", expanded=True):
            st.markdown(clean_report_markdown(assessment.get("cardiologist_notes", "")))

        # 2. Preventive & Lifestyle Advisory Agent
        with st.expander("🥗 2. Preventive & Lifestyle Advisory Agent — Diet, Activity & Monitoring", expanded=True):
            st.markdown(clean_report_markdown(assessment.get("lifestyle_advisory", "")))

        # 3. Supervisor / Lead Physician Agent
        with st.expander(f"👨‍⚕️ 3. Supervisor / Lead Physician Agent — Faithfulness Audit ({verdict_tag})", expanded=True):
            st.markdown(audit_text)

        # Final Synthesized Consensus Report
        st.markdown("### 📋 Final Multi-Disciplinary Team Consensus Report")
        final_md = consensus_text if consensus_text else clean_report_markdown(
            assessment.get("final_consensus_report", "")
        )
        with st.container(border=True):
            st.markdown(final_md)

        # Download Clinical Report (.md)
        report_markdown = build_downloadable_markdown(assessed_patient, assessment, execution_source)
        dl_col, _ = st.columns([1.2, 2.8])
        with dl_col:
            st.download_button(
                label="⬇️ Download Clinical Report (.md)",
                data=report_markdown,
                file_name="AgentXAI_Health_Clinical_Report.md",
                mime="text/markdown",
                type="primary",
                width="stretch",
            )


# =========================================================================
# TAB 3: Model Performance & Global Insights
# =========================================================================
with tab_model:
    metadata = load_model_metadata()

    if not metadata:
        st.warning("Model metadata (`models/model_metadata.json`) could not be loaded.")
    else:
        best_model_name = metadata.get("best_model", "Random Forest")
        selection_criterion = metadata.get("selection_criterion", "highest Recall / Sensitivity")
        metrics = metadata.get("metrics", {})
        n_train = metadata.get("n_train", 734)
        n_test = metadata.get("n_test", 184)

        st.markdown(f"### Active Production Model: **{best_model_name}**")
        st.caption(
            f"Selection Criterion: {selection_criterion} • "
            f"Training Cohort: {n_train} patients • Held-Out Evaluation Cohort: {n_test} patients"
        )

        # 5 Clean KPI Cards
        m_cols = st.columns(5)
        kpi_specs = [
            ("Accuracy", metrics.get("accuracy", 0.0), False, "Overall test correctness"),
            ("Precision", metrics.get("precision", 0.0), False, "Positive predictive value"),
            ("Recall (Sensitivity)", metrics.get("recall", 0.0), True, "Primary clinical safety metric"),
            ("F1-Score", metrics.get("f1", 0.0), False, "Precision–Recall balance"),
            ("ROC-AUC", metrics.get("roc_auc", 0.0), False, "Discrimination power"),
        ]
        for col, (title, val, highlight, note) in zip(m_cols, kpi_specs):
            css_cls = "model-kpi highlight" if highlight else "model-kpi"
            with col:
                st.markdown(
                    f"""
                    <div class="{css_cls}">
                        <div class="model-kpi-title">{title}</div>
                        <div class="model-kpi-num">{val * 100:.1f}%</div>
                        <div class="model-kpi-note">{note}</div>
                    </div>
                    """,
                    unsafe_allow_html=True,
                )

        # Benchmark Comparison Table across all evaluated models
        all_models = metadata.get("all_models", {})
        if all_models:
            st.markdown("#### Evaluated Classifier Benchmark Summary")
            rows = []
            for model_label, m_vals in all_models.items():
                rows.append(
                    {
                        "Model": f"★ {model_label}" if model_label == best_model_name else model_label,
                        "Accuracy": f"{m_vals.get('accuracy', 0.0) * 100:.2f}%",
                        "Precision": f"{m_vals.get('precision', 0.0) * 100:.2f}%",
                        "Recall (Sensitivity)": f"{m_vals.get('recall', 0.0) * 100:.2f}%",
                        "F1-Score": f"{m_vals.get('f1', 0.0) * 100:.2f}%",
                        "ROC-AUC": f"{m_vals.get('roc_auc', 0.0) * 100:.2f}%",
                    }
                )
            st.dataframe(pd.DataFrame(rows), width="stretch", hide_index=True)

        st.markdown("---")
        st.markdown("### Global Explainability & Evaluation Figures")

        # 2-Column Layout for Global Figures
        fig_row1_col1, fig_row1_col2 = st.columns(2)

        model_comp_path = FIGURES_DIR / "model_comparison.png"
        shap_bar_path = FIGURES_DIR / "shap_bar.png"
        shap_summary_path = FIGURES_DIR / "shap_summary.png"

        with fig_row1_col1:
            if model_comp_path.exists():
                st.image(
                    str(model_comp_path),
                    caption=(
                        "Model Comparison Across 4 Classifiers: Demonstrates why Random Forest was selected "
                        "for deployment—delivering the highest clinical Recall/Sensitivity (91.2%) to minimize "
                        "missed cardiovascular disease cases while maintaining strong ROC-AUC (92.8%)."
                    ),
                    width="stretch",
                )
            else:
                st.info("`reports/figures/model_comparison.png` not found.")

        with fig_row1_col2:
            if shap_bar_path.exists():
                st.image(
                    str(shap_bar_path),
                    caption=(
                        "Global SHAP Feature Importance (Mean |SHAP Value|): Ranks the strongest overall "
                        "predictors across the held-out test cohort (N = 184), confirming ST-Slope, "
                        "Asymptomatic Chest Pain, Exercise Angina, and Oldpeak dominate clinical risk."
                    ),
                    width="stretch",
                )
            else:
                st.info("`reports/figures/shap_bar.png` not found.")

        fig_row2_col1, fig_row2_col2 = st.columns(2)

        with fig_row2_col1:
            if shap_summary_path.exists():
                st.image(
                    str(shap_summary_path),
                    caption=(
                        "Global SHAP Beeswarm Distribution: Shows how high vs. low feature values shift "
                        "cardiovascular risk directionally across every test patient—validating clinical "
                        "monotonicity (e.g., Flat ST-Slope and elevated Oldpeak consistently push risk upward)."
                    ),
                    width="stretch",
                )
            else:
                st.info("`reports/figures/shap_summary.png` not found.")

        with fig_row2_col2:
            st.markdown(
                """
                <div class="kpi-card">
                    <div class="kpi-label">Key Clinical Validation Takeaways</div>
                    <div class="kpi-sub" style="font-size: 0.92rem; line-height: 1.65;">
                        <strong>1. High-Sensitivity Safety Bias:</strong> In cardiac screening, false negatives
                        are far costlier than false positives. Random Forest achieved the highest sensitivity
                        (<strong>91.2%</strong>) on the held-out test cohort.<br><br>
                        <strong>2. Guideline-Consistent Feature Hierarchy:</strong> Global TreeSHAP attributions
                        align with ACC/ESC diagnostic evidence—exercise ST-segment slope, silent (asymptomatic)
                        chest pain presentation, exercise-induced angina, and ST depression (Oldpeak) drive predictions.<br><br>
                        <strong>3. Hallucination-Audited Reasoning:</strong> Rather than prompting an LLM on raw
                        patient forms alone, every specialist agent reasons directly over quantitative SHAP and LIME
                        outputs, audited by the Lead Physician Supervisor node.
                    </div>
                </div>
                """,
                unsafe_allow_html=True,
            )


# -------------------------------------------------------------------------
# Clinical Disclaimer Footer Banner
# -------------------------------------------------------------------------
st.markdown(
    """
    <div class="disclaimer-banner">
        <strong>⚠️ Clinical Disclaimer:</strong> AgentXAI-Health is an academic clinical decision-support prototype
        developed for research and educational demonstration. Predictions, feature attributions, and multi-agent
        summaries are <strong>not</strong> a substitute for professional medical advice, clinical diagnosis, or
        treatment. Always consult a qualified physician for medical decisions.
    </div>
    """,
    unsafe_allow_html=True,
)

