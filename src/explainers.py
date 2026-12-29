"""
AgentXAI-Health: Explainable AI (XAI) Module
============================================

This module provides model-agnostic and tree-based local and global interpretability
using SHAP (SHapley Additive exPlanations) and LIME (Local Interpretable Model-agnostic Explanations),
incorporating methodologies from:
1. Mesquita & Marques (Data & Knowledge Engineering, Vol. 153, 2024, 102339):
   "An explainable machine learning approach for automated medical decision support of heart disease"
2. Shah et al. (Scientific Reports, Vol. 15, Article 17927, 2025):
   "Predicting cardiovascular risk with hybrid ensemble learning and explainable AI"
3. Wu et al. (Computers in Biology and Medicine, 2023):
   Clinical interpretability and feature attribution for cardiovascular screening.
"""

import os
import joblib
from typing import Dict, Any, List, Union
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import shap
import lime
import lime.lime_tabular

from sklearn.ensemble import (
    RandomForestClassifier,
    ExtraTreesClassifier,
    GradientBoostingClassifier
)

try:
    from catboost import CatBoostClassifier
    CATBOOST_AVAILABLE = True
except ImportError:
    CATBOOST_AVAILABLE = False


TARGET_COLUMN = 'HeartDisease'
CLASS_NAMES = ['No Disease', 'Heart Disease']


class HeartXAIExplainer:
    """
    Explainability engine for heart disease prediction models.
    Supports TreeSHAP/KernelSHAP and LIME tabular explanations.
    """

    def __init__(
        self,
        model_path: str = 'models/best_model.pkl',
        train_path: str = 'data/train.csv'
    ):
        """
        Initialize explainer by loading the trained model and baseline training data.
        """
        if not os.path.exists(model_path):
            raise FileNotFoundError(f"Model artifact not found at: {model_path}")
        if not os.path.exists(train_path):
            raise FileNotFoundError(f"Training dataset not found at: {train_path}")

        # 1. Load model and training data
        self.model = joblib.load(model_path)
        train_df = pd.read_csv(train_path)

        if TARGET_COLUMN in train_df.columns:
            self.X_train = train_df.drop(columns=[TARGET_COLUMN])
            self.y_train = train_df[TARGET_COLUMN]
        else:
            self.X_train = train_df.copy()
            self.y_train = None

        self.feature_names = self.X_train.columns.tolist()

        # 2. Initialize SHAP Explainer
        tree_classes = (RandomForestClassifier, ExtraTreesClassifier, GradientBoostingClassifier)
        if CATBOOST_AVAILABLE:
            tree_classes = tree_classes + (CatBoostClassifier,)

        if isinstance(self.model, tree_classes):
            self.shap_explainer = shap.TreeExplainer(self.model)
            self.explainer_type = "TreeSHAP"
        else:
            # Fallback to KernelExplainer with sampled background data for ensemble/stacking models
            background = shap.sample(self.X_train, min(50, len(self.X_train)), random_state=42)
            predict_fn = lambda x: self.model.predict_proba(pd.DataFrame(x, columns=self.feature_names))
            self.shap_explainer = shap.KernelExplainer(predict_fn, background)
            self.explainer_type = "KernelSHAP"

        # 3. Initialize LIME Tabular Explainer
        self.lime_explainer = lime.lime_tabular.LimeTabularExplainer(
            training_data=np.array(self.X_train),
            feature_names=self.feature_names,
            class_names=CLASS_NAMES,
            mode='classification',
            random_state=42
        )

    def _prepare_patient_input(
        self,
        patient_data: Union[pd.DataFrame, pd.Series, np.ndarray, Dict[str, Any]]
    ) -> pd.DataFrame:
        """Standardize single-patient input into a 1-row pandas DataFrame."""
        if isinstance(patient_data, pd.DataFrame):
            df = patient_data.copy()
        elif isinstance(patient_data, pd.Series):
            df = pd.DataFrame([patient_data])
        elif isinstance(patient_data, dict):
            df = pd.DataFrame([patient_data])
        elif isinstance(patient_data, (np.ndarray, list)):
            df = pd.DataFrame([patient_data], columns=self.feature_names)
        else:
            raise TypeError(f"Unsupported patient data type: {type(patient_data)}")

        # Drop target if accidentally included
        if TARGET_COLUMN in df.columns:
            df = df.drop(columns=[TARGET_COLUMN])

        # Ensure correct column ordering
        missing_cols = set(self.feature_names) - set(df.columns)
        if missing_cols:
            raise ValueError(f"Patient data missing required features: {missing_cols}")

        return df[self.feature_names]

    def get_patient_shap_explanation(
        self,
        patient_data: Union[pd.DataFrame, pd.Series],
        output_plot_path: str = 'reports/figures/sample_patient_shap.png',
        top_k: int = 5
    ) -> Dict[str, Any]:
        """
        Compute local SHAP attribution values for an individual patient.
        
        Returns:
            Structured dictionary with base value, predicted risk, and top positive/negative contributors.
        """
        patient_df = self._prepare_patient_input(patient_data)
        
        # Predicted risk probability for Heart Disease (Class 1)
        prob_dist = self.model.predict_proba(patient_df)[0]
        predicted_risk = float(prob_dist[1])
        predicted_class = int(self.model.predict(patient_df)[0])

        # Compute SHAP values
        shap_explanation = self.shap_explainer(patient_df)
        
        # Extract explanation slice for Class 1 (Heart Disease)
        if shap_explanation.values.ndim == 3:
            # Shape (1, n_features, 2)
            shap_patient = shap_explanation[0, :, 1]
            base_value = float(shap_patient.base_values)
            shap_values_arr = shap_patient.values
        else:
            # Shape (1, n_features)
            shap_patient = shap_explanation[0]
            base_value = float(shap_patient.base_values)
            shap_values_arr = shap_patient.values

        # Pair feature names, values, and SHAP values
        contributions = []
        patient_values = patient_df.iloc[0].to_dict()
        for feat in self.feature_names:
            contributions.append({
                'feature': feat,
                'value': patient_values[feat],
                'shap_value': float(shap_values_arr[self.feature_names.index(feat)])
            })

        # Separate positive (risk increasing) and negative (protective / risk decreasing)
        pos_contribs = sorted(
            [c for c in contributions if c['shap_value'] > 0],
            key=lambda x: x['shap_value'],
            reverse=True
        )[:top_k]

        neg_contribs = sorted(
            [c for c in contributions if c['shap_value'] < 0],
            key=lambda x: x['shap_value']
        )[:top_k]

        for item in pos_contribs:
            item['impact'] = 'increases_risk'
            item['shap_value'] = round(item['shap_value'], 4)

        for item in neg_contribs:
            item['impact'] = 'decreases_risk'
            item['shap_value'] = round(item['shap_value'], 4)

        # Generate and save patient waterfall plot
        if output_plot_path:
            os.makedirs(os.path.dirname(output_plot_path), exist_ok=True)
            plt.figure(figsize=(9, 5.5))
            shap.plots.waterfall(shap_patient, max_display=12, show=False)
            plt.title(
                f"Local Patient Risk Attribution (Predicted Risk: {predicted_risk:.1%})",
                fontsize=12,
                fontweight='bold',
                pad=15
            )
            plt.savefig(output_plot_path, dpi=300, bbox_inches='tight')
            plt.close()

        return {
            'base_expected_value': round(base_value, 4),
            'predicted_risk_probability': round(predicted_risk, 4),
            'predicted_class': predicted_class,
            'predicted_class_label': CLASS_NAMES[predicted_class],
            'top_positive_contributors': pos_contribs,
            'top_negative_contributors': neg_contribs,
            'plot_path': output_plot_path
        }

    def get_patient_lime_explanation(
        self,
        patient_data: Union[pd.DataFrame, pd.Series],
        num_features: int = 5
    ) -> List[Dict[str, Any]]:
        """
        Generate local surrogate LIME rules and weights for a patient.
        
        Returns:
            List of top decision rules with weights and risk directions.
        """
        patient_df = self._prepare_patient_input(patient_data)
        patient_row = np.array(patient_df.iloc[0])

        # Define custom predict_fn ensuring pandas DataFrame input with feature names
        predict_fn = lambda x: self.model.predict_proba(pd.DataFrame(x, columns=self.feature_names))

        exp = self.lime_explainer.explain_instance(
            data_row=patient_row,
            predict_fn=predict_fn,
            num_features=num_features,
            labels=[1]
        )

        rules_list = exp.as_list(label=1)
        lime_rules = []
        for rule, weight in rules_list:
            lime_rules.append({
                'rule': rule,
                'weight': round(float(weight), 4),
                'direction': 'increases_risk' if weight > 0 else 'decreases_risk'
            })

        return lime_rules

    def generate_global_summary_plots(
        self,
        test_path: str = 'data/test.csv',
        summary_plot_path: str = 'reports/figures/shap_summary.png',
        bar_plot_path: str = 'reports/figures/shap_bar.png'
    ) -> Dict[str, str]:
        """
        Compute SHAP values across the entire test set and export:
        1. SHAP Beeswarm summary plot (feature value distributions vs risk impact).
        2. SHAP Global Feature Importance bar plot (mean |SHAP value|).
        """
        if not os.path.exists(test_path):
            raise FileNotFoundError(f"Test dataset not found at: {test_path}")

        test_df = pd.read_csv(test_path)
        if TARGET_COLUMN in test_df.columns:
            X_test = test_df.drop(columns=[TARGET_COLUMN])
        else:
            X_test = test_df.copy()

        X_test = X_test[self.feature_names]

        # Compute SHAP explanation over test cohort
        shap_values = self.shap_explainer(X_test)

        if shap_values.values.ndim == 3:
            shap_class1 = shap_values[:, :, 1]
        else:
            shap_class1 = shap_values

        os.makedirs(os.path.dirname(summary_plot_path), exist_ok=True)
        os.makedirs(os.path.dirname(bar_plot_path), exist_ok=True)

        # 1. Beeswarm Plot
        plt.figure(figsize=(10, 6.5))
        shap.plots.beeswarm(shap_class1, max_display=15, show=False)
        plt.title(
            "Global Feature Impact on Heart Disease Risk (SHAP Beeswarm Plot)\nHeld-Out Test Cohort (N = 184)",
            fontsize=12,
            fontweight='bold',
            pad=15
        )
        plt.savefig(summary_plot_path, dpi=300, bbox_inches='tight')
        plt.close()

        # 2. Bar Plot
        plt.figure(figsize=(10, 6.5))
        shap.plots.bar(shap_class1, max_display=15, show=False)
        plt.title(
            "Global Feature Importance (Mean |SHAP Value|)\nHeld-Out Test Cohort (N = 184)",
            fontsize=12,
            fontweight='bold',
            pad=15
        )
        plt.savefig(bar_plot_path, dpi=300, bbox_inches='tight')
        plt.close()

        return {
            'beeswarm_plot': summary_plot_path,
            'bar_plot': bar_plot_path
        }
