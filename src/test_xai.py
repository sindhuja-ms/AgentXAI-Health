"""
AgentXAI-Health: Test Script for Explainable AI (XAI) Engine
============================================================

This script runs verification on the SHAP and LIME interpretability module:
1. Loads a test patient (Row 0 of data/test.csv).
2. Computes local SHAP attributions and generates reports/figures/sample_patient_shap.png.
3. Computes local LIME surrogate rules and feature weights.
4. Generates global SHAP summary beeswarm and bar plots across the entire test set.
5. Prints the structured explanations to the console.
"""

import pprint
import pandas as pd
try:
    from explainers import HeartXAIExplainer
except ImportError:
    from src.explainers import HeartXAIExplainer


def main():
    print("=" * 75)
    print("AgentXAI-Health: Testing Explainable AI (SHAP & LIME) Engine")
    print("Methodologies: Mesquita & Marques (2024), Shah et al. (2025), Wu et al. (2023)")
    print("=" * 75)

    # 1. Initialize Explainer
    print("Initializing HeartXAIExplainer (Loading best_model.pkl and train.csv)...")
    explainer = HeartXAIExplainer(
        model_path='models/best_model.pkl',
        train_path='data/train.csv'
    )
    print(f"Engine Type: {explainer.explainer_type} | Features Count: {len(explainer.feature_names)}\n")

    # 2. Select Sample Patient (Row 0 of test.csv)
    test_df = pd.read_csv('data/test.csv')
    sample_patient = test_df.iloc[0]
    actual_label = sample_patient.get('HeartDisease', None)
    
    print("-" * 75)
    print(f"SAMPLE PATIENT PROFILE (Test Set Index 0 | Actual Diagnosis: {'Heart Disease' if actual_label == 1 else 'No Disease'})")
    print("-" * 75)
    print(f"  Age: {sample_patient['Age']} | Sex: {'M' if sample_patient['Sex_M'] == 1 else 'F'}")
    print(f"  RestingBP: {sample_patient['RestingBP']} mmHg | Cholesterol: {sample_patient['Cholesterol']} mg/dL | MaxHR: {sample_patient['MaxHR']} bpm")
    print(f"  Oldpeak: {sample_patient['Oldpeak']} | FastingBS: {sample_patient['FastingBS']}")
    print(f"  ExerciseAngina: {'Yes' if sample_patient['ExerciseAngina_Y'] == 1 else 'No'}")
    print(f"  ChestPainType: ASY={sample_patient['ChestPainType_ASY']}, ATA={sample_patient['ChestPainType_ATA']}, NAP={sample_patient['ChestPainType_NAP']}, TA={sample_patient['ChestPainType_TA']}")
    print(f"  ST_Slope: Up={sample_patient['ST_Slope_Up']}, Flat={sample_patient['ST_Slope_Flat']}, Down={sample_patient['ST_Slope_Down']}\n")

    # 3. Local SHAP Explanation
    print("-" * 75)
    print("1. COMPUTING LOCAL SHAP EXPLANATION")
    print("-" * 75)
    shap_results = explainer.get_patient_shap_explanation(
        patient_data=sample_patient,
        output_plot_path='reports/figures/sample_patient_shap.png',
        top_k=5
    )
    print(f"Base Expected Risk E[f(X)]: {shap_results['base_expected_value']:.4f} ({shap_results['base_expected_value']*100:.1f}%)")
    print(f"Predicted Risk Probability: {shap_results['predicted_risk_probability']:.4f} ({shap_results['predicted_risk_probability']*100:.1f}%)")
    print(f"Classification Decision:    {shap_results['predicted_class_label']} (Class {shap_results['predicted_class']})")
    print(f"Saved Waterfall Plot:       {shap_results['plot_path']}\n")

    print("[Top 5 Risk-Increasing Features (Positive SHAP Contributors)]:")
    for item in shap_results['top_positive_contributors']:
        print(f"  + {item['feature']:<20} = {item['value']:<6} | SHAP: +{item['shap_value']:.4f}")

    print("\n[Top 5 Protective / Risk-Decreasing Features (Negative SHAP Contributors)]:")
    for item in shap_results['top_negative_contributors']:
        print(f"  - {item['feature']:<20} = {item['value']:<6} | SHAP: {item['shap_value']:.4f}")

    print("\nStructured Explanation Dictionary:")
    pprint.pprint(shap_results, width=80, depth=3)

    # 4. Local LIME Explanation
    print("\n" + "-" * 75)
    print("2. COMPUTING LOCAL LIME SURROGATE EXPLANATION")
    print("-" * 75)
    lime_results = explainer.get_patient_lime_explanation(
        patient_data=sample_patient,
        num_features=5
    )
    print("LIME Local Decision Rules (Target: Heart Disease):")
    for idx, rule_item in enumerate(lime_results, 1):
        sign = "+" if rule_item['weight'] > 0 else ""
        print(f"  {idx}. {rule_item['rule']:<36} | Weight: {sign}{rule_item['weight']:.4f} ({rule_item['direction']})")

    # 5. Global SHAP Summary Plots
    print("\n" + "-" * 75)
    print("3. GENERATING GLOBAL SHAP PLOTS (HELD-OUT TEST COHORT, N=184)")
    print("-" * 75)
    global_plots = explainer.generate_global_summary_plots(
        test_path='data/test.csv',
        summary_plot_path='reports/figures/shap_summary.png',
        bar_plot_path='reports/figures/shap_bar.png'
    )
    print(f"Saved SHAP Beeswarm Summary Plot:  {global_plots['beeswarm_plot']}")
    print(f"Saved SHAP Feature Importance Bar: {global_plots['bar_plot']}")
    print("=" * 75)
    print("XAI Engine verification completed successfully.")
    print("=" * 75)


if __name__ == '__main__':
    main()
