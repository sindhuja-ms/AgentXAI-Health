"""
AgentXAI-Health: Multi-Agent MDT Execution and Verification Script
==================================================================
Tests the end-to-end LangGraph clinical Multi-Disciplinary Team (MDT) workflow
on a representative high-risk cardiovascular patient profile.

Incorporating frameworks from:
- Chen et al. (2025): Multi-agent clinical collaboration and reasoning.
- Collaço et al. (2026): Explainable AI decision support with lead physician oversight.
- Mesquita & Marques (2024): Feature attribution in heart disease classification.
"""

import os
import sys
import json
from pprint import pprint
from dotenv import load_dotenv

# Ensure root directory is on Python path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from src.agents.graph import agent_workflow
from src.agents.state import AgentState

load_dotenv()


def run_mdt_clinical_evaluation():
    print("=" * 80)
    print("AgentXAI-Health: Explainable Multi-Agent Clinical Decision Support System")
    print("Clinical MDT Framework (Chen et al., 2025; Collaço et al., 2026)")
    print("=" * 80)

    # 1. Define Sample Patient Profile
    # 58-year-old male presenting with asymptomatic chest pain, high cholesterol, and Flat ST-slope
    sample_patient = {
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
        "ST_Slope": "Flat"
    }

    print("\n[STEP 1] INGESTING CLINICAL PATIENT PROFILE:")
    print("-" * 80)
    for k, v in sample_patient.items():
        print(f"  {k:16s}: {v}")
    print("-" * 80)

    # 2. Initialize State for LangGraph
    initial_state: AgentState = {
        "patient_data": sample_patient,
        "prediction_results": {},
        "xai_insights": {},
        "cardiologist_notes": "",
        "lifestyle_advisory": "",
        "supervisor_evaluation": "",
        "final_consensus_report": "",
        "iteration_count": 0,
        "review_approved": False,
        "discussion_history": []
    }

    # 3. Execute LangGraph Workflow
    print("\n[STEP 2] EXECUTING LANGGRAPH MULTI-AGENT WORKFLOW...")
    print("Running: intake_node -> ml_xai_node -> cardiologist_node -> lifestyle_node -> supervisor_node")
    
    final_state = agent_workflow.invoke(initial_state)

    # 4. Log Multi-Turn Agent Deliberations
    print("\n" + "=" * 80)
    print("[STEP 3] MULTI-DISCIPLINARY TEAM (MDT) DELIBERATION TRANSCRIPT")
    print("=" * 80)

    history = final_state.get("discussion_history", [])
    for idx, turn in enumerate(history, 1):
        agent_name = turn.get("agent", f"Agent {idx}")
        content = turn.get("content", "")
        print(f"\n>>> TURN {idx} | ROLE: {agent_name.upper()} <<<")
        print("-" * 80)
        print(content)
        print("-" * 80)

    # 5. Display Structured Quantitative Metrics
    print("\n" + "=" * 80)
    print("[STEP 4] QUANTITATIVE PREDICTION & XAI SUMMARY")
    print("=" * 80)
    preds = final_state.get("prediction_results", {})
    xai = final_state.get("xai_insights", {})

    print(f"  Predicted Risk Probability : {preds.get('risk_probability', 0.0):.4f} ({preds.get('risk_probability', 0.0)*100:.1f}%)")
    print(f"  Risk Category Stratification: {preds.get('risk_category', 'Unknown')}")
    print(f"  Base Expected Rate E[f(X)]  : {preds.get('base_expected_value', 0.0):.4f} ({preds.get('base_expected_value', 0.0)*100:.1f}%)")
    print(f"  MDT Deliberation Cycles     : {final_state.get('iteration_count', 1)} iteration(s)")
    print(f"  Supervisor Approval Status  : {'Approved (Consensus Reached)' if final_state.get('review_approved') else 'Refinement Requested'}")

    print("\n  Top 3 Positive Risk Drivers (TreeSHAP):")
    for f in xai.get("top_positive_features", [])[:3]:
        print(f"    - {f['feature']:20s}: Value = {f['value']}, SHAP Attribution = +{f['shap_value']:.4f}")

    print("\n  Top Protective / Mitigating Factors (TreeSHAP):")
    for f in xai.get("top_negative_features", [])[:2]:
        print(f"    - {f['feature']:20s}: Value = {f['value']}, SHAP Attribution = {f['shap_value']:.4f}")

    if xai.get("lime_rules"):
        print("\n  Top LIME Local Decision Rules:")
        for rule in xai.get("lime_rules", [])[:3]:
            print(f"    - Rule: {rule['rule']:35s} | Weight: {rule['weight']:+.4f} ({rule['direction']})")

    # 6. Print Final Synthesized Consensus Report
    print("\n" + "=" * 80)
    print("[STEP 5] FINAL SYNTHESIZED CLINICAL CONSENSUS REPORT")
    print("=" * 80)
    final_report = final_state.get("final_consensus_report", "No report generated.")
    print(final_report)
    print("=" * 80)

    # 7. Persist Report to Disk
    os.makedirs('reports', exist_ok=True)
    report_path = 'reports/mdt_consensus_report.md'
    with open(report_path, 'w', encoding='utf-8') as f:
        f.write("# AgentXAI-Health: Multi-Disciplinary Team (MDT) Clinical Consensus Report\n\n")
        f.write(f"**Patient Demographics:** 58-Year-Old Male | **Predicted Risk:** {preds.get('risk_probability', 0.0)*100:.1f}% ({preds.get('risk_category')})\n\n")
        f.write("## 1. Patient Clinical Profile\n```json\n" + json.dumps(sample_patient, indent=2) + "\n```\n\n")
        f.write("## 2. Quantitative Predictive Attributions\n")
        f.write(f"- **Risk Probability:** {preds.get('risk_probability', 0.0):.4f}\n")
        f.write(f"- **Risk Category:** {preds.get('risk_category')}\n")
        f.write(f"- **Base Expected Value:** {preds.get('base_expected_value', 0.0):.4f}\n\n")
        f.write("### Top SHAP Attributions\n")
        for f_item in xai.get("top_positive_features", [])[:5]:
            f.write(f"- **{f_item['feature']}**: Value `{f_item['value']}` -> SHAP `+{f_item['shap_value']:.4f}` (increases risk)\n")
        for f_item in xai.get("top_negative_features", [])[:3]:
            f.write(f"- **{f_item['feature']}**: Value `{f_item['value']}` -> SHAP `{f_item['shap_value']:.4f}` (protective)\n")
        f.write("\n## 3. Full Deliberation Transcript\n\n")
        for turn in history:
            f.write(f"### {turn.get('agent')}\n\n{turn.get('content')}\n\n")
        f.write("\n## 4. Final Lead Physician Consensus\n\n")
        f.write(final_report + "\n")

    print(f"\n[Saved] MDT Consensus Report successfully exported to: {report_path}\n")


if __name__ == "__main__":
    run_mdt_clinical_evaluation()
