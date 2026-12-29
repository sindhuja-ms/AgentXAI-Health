"""
AgentXAI-Health: Tabular Preprocessing Pipeline
================================================

This module implements the data cleaning and preprocessing methodology established by:
Mesquita & Marques (Data & Knowledge Engineering, Volume 153, 2024, 102339):
"An explainable machine learning approach for automated medical decision support of heart disease".

Key preprocessing stages:
1. Data loading and duplicate removal (preventing data leakage).
2. Validation and removal of invalid ST_Slope entries.
3. Physiological imputation of zero/missing values in `Cholesterol` using a
   Random Forest Regressor trained on non-zero instances.
4. One-hot encoding of categorical features (Sex, ChestPainType, RestingECG, ExerciseAngina, ST_Slope).
5. Stratified train-test split (80% train / 20% test) preserving target class distribution.
6. Export of clean, split datasets to `data/train.csv` and `data/test.csv`.
"""

import os
import argparse
from typing import Tuple, Dict, Any, List
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split


CATEGORICAL_COLUMNS = ['Sex', 'ChestPainType', 'RestingECG', 'ExerciseAngina', 'ST_Slope']
TARGET_COLUMN = 'HeartDisease'
VALID_ST_SLOPES = ['Up', 'Flat', 'Down']


def load_dataset(file_path: str) -> pd.DataFrame:
    """Load the heart disease dataset from a CSV file."""
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Dataset file not found at: {file_path}")
    df = pd.read_csv(file_path)
    return df


def remove_duplicates(df: pd.DataFrame) -> Tuple[pd.DataFrame, int]:
    """
    Remove duplicate rows from the dataset to prevent data leakage.
    
    Returns:
        Cleaned DataFrame and count of duplicate rows removed.
    """
    initial_count = len(df)
    df_cleaned = df.drop_duplicates().reset_index(drop=True)
    duplicates_removed = initial_count - len(df_cleaned)
    return df_cleaned, duplicates_removed


def clean_invalid_st_slope(df: pd.DataFrame, valid_slopes: List[str] = None) -> Tuple[pd.DataFrame, int]:
    """
    Identify and remove rows with invalid ST_Slope categories (e.g. 0 or unrecorded).
    
    Returns:
        Cleaned DataFrame and count of invalid rows removed.
    """
    if valid_slopes is None:
        valid_slopes = VALID_ST_SLOPES
    
    if 'ST_Slope' not in df.columns:
        return df, 0
    
    # Check valid values (case-insensitive string matching)
    cleaned_slopes = df['ST_Slope'].astype(str).str.strip().str.capitalize()
    valid_mask = cleaned_slopes.isin([s.capitalize() for s in valid_slopes])
    
    invalid_count = (~valid_mask).sum()
    if invalid_count > 0:
        df_cleaned = df[valid_mask].reset_index(drop=True)
    else:
        df_cleaned = df.copy()
        
    return df_cleaned, invalid_count


def impute_cholesterol_rf(
    df: pd.DataFrame,
    random_state: int = 42,
    round_integers: bool = True
) -> Tuple[pd.DataFrame, int, Dict[str, float]]:
    """
    Impute clinically invalid zero values in `Cholesterol` using a Random Forest
    Regressor trained on non-zero instances, following Mesquita & Marques (2024).
    
    Clinical predictors used for imputation:
    - Age, Sex, ChestPainType, RestingBP, FastingBS, RestingECG, MaxHR, ExerciseAngina, Oldpeak, ST_Slope.
    Target variable (HeartDisease) is excluded from predictor features to prevent target leakage.
    
    Returns:
        DataFrame with imputed Cholesterol, count of imputed values, and model metrics.
    """
    if 'Cholesterol' not in df.columns:
        raise ValueError("Column 'Cholesterol' not found in dataset.")
        
    df_imputed = df.copy()
    zero_mask = (df_imputed['Cholesterol'] == 0)
    num_zeros = int(zero_mask.sum())
    
    if num_zeros == 0:
        return df_imputed, 0, {}
    
    # Prepare predictor features for RF regression
    predictor_cols = [c for c in df_imputed.columns if c not in ['Cholesterol', TARGET_COLUMN]]
    
    # Temporarily one-hot encode categorical predictors to allow RF training
    temp_df = pd.get_dummies(
        df_imputed[predictor_cols],
        columns=[c for c in CATEGORICAL_COLUMNS if c in predictor_cols],
        drop_first=False,
        dtype=int
    )
    
    X_train = temp_df.loc[~zero_mask]
    y_train = df_imputed.loc[~zero_mask, 'Cholesterol']
    X_missing = temp_df.loc[zero_mask]
    
    rf_regressor = RandomForestRegressor(
        n_estimators=100,
        random_state=random_state,
        n_jobs=-1
    )
    rf_regressor.fit(X_train, y_train)
    predicted_cholesterol = rf_regressor.predict(X_missing)
    
    if round_integers:
        predicted_cholesterol = np.round(predicted_cholesterol).astype(int)
    else:
        predicted_cholesterol = np.round(predicted_cholesterol, 2)
        
    df_imputed.loc[zero_mask, 'Cholesterol'] = predicted_cholesterol
    
    # Summary metrics of imputed values
    metrics = {
        'imputed_count': num_zeros,
        'mean_imputed': float(np.mean(predicted_cholesterol)),
        'std_imputed': float(np.std(predicted_cholesterol)),
        'min_imputed': float(np.min(predicted_cholesterol)),
        'max_imputed': float(np.max(predicted_cholesterol)),
        'train_instances': int(len(X_train))
    }
    
    return df_imputed, num_zeros, metrics


def encode_categorical_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Perform one-hot encoding on categorical features:
    Sex, ChestPainType, RestingECG, ExerciseAngina, ST_Slope.
    
    Ensures dummy columns are numeric (0/1) and arranges the target column at the end.
    """
    present_cat_cols = [c for c in CATEGORICAL_COLUMNS if c in df.columns]
    
    df_encoded = pd.get_dummies(
        df,
        columns=present_cat_cols,
        drop_first=False,
        dtype=int
    )
    
    # Place target column at the very end for clean tabular ML modeling
    if TARGET_COLUMN in df_encoded.columns:
        other_cols = [c for c in df_encoded.columns if c != TARGET_COLUMN]
        df_encoded = df_encoded[other_cols + [TARGET_COLUMN]]
        
    return df_encoded


def split_data(
    df: pd.DataFrame,
    test_size: float = 0.20,
    random_state: int = 42
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """
    Split data into train and test sets using stratified sampling to preserve
    class distribution of the target variable.
    """
    if TARGET_COLUMN not in df.columns:
        raise ValueError(f"Target column '{TARGET_COLUMN}' required for stratified split.")
        
    train_df, test_df = train_test_split(
        df,
        test_size=test_size,
        random_state=random_state,
        stratify=df[TARGET_COLUMN]
    )
    
    return train_df.reset_index(drop=True), test_df.reset_index(drop=True)


def save_splits(
    train_df: pd.DataFrame,
    test_df: pd.DataFrame,
    output_dir: str = 'data'
) -> Tuple[str, str]:
    """Save the train and test DataFrames to CSV files."""
    os.makedirs(output_dir, exist_ok=True)
    train_path = os.path.join(output_dir, 'train.csv')
    test_path = os.path.join(output_dir, 'test.csv')
    
    train_df.to_csv(train_path, index=False)
    test_df.to_csv(test_path, index=False)
    
    return train_path, test_path


def run_pipeline(
    input_path: str = 'data/heart.csv',
    output_dir: str = 'data',
    test_size: float = 0.20,
    random_state: int = 42
) -> Dict[str, Any]:
    """
    Execute end-to-end preprocessing pipeline.
    """
    print(f"Loading raw dataset from: {input_path}")
    raw_df = load_dataset(input_path)
    initial_shape = raw_df.shape
    print(f"Initial shape: {initial_shape[0]} rows, {initial_shape[1]} columns")
    
    # 1. Remove duplicate rows
    cleaned_df, duplicates_removed = remove_duplicates(raw_df)
    print(f"Duplicates removed: {duplicates_removed}")
    
    # 2. Delete rows with invalid ST_Slope
    cleaned_df, invalid_st_removed = clean_invalid_st_slope(cleaned_df)
    print(f"Invalid ST_Slope rows removed: {invalid_st_removed}")
    
    # 3. Impute zero values in Cholesterol using Random Forest Regressor
    cleaned_df, imputed_chol_count, chol_metrics = impute_cholesterol_rf(
        cleaned_df,
        random_state=random_state,
        round_integers=True
    )
    print(f"Imputed Cholesterol zero values: {imputed_chol_count}")
    if chol_metrics:
        print(
            f"  Cholesterol stats (imputed): mean={chol_metrics['mean_imputed']:.1f}, "
            f"min={chol_metrics['min_imputed']:.1f}, max={chol_metrics['max_imputed']:.1f}"
        )
        
    # 4. Perform One-Hot Encoding
    encoded_df = encode_categorical_features(cleaned_df)
    post_encoding_shape = encoded_df.shape
    print(f"Post-encoding shape: {post_encoding_shape[0]} rows, {post_encoding_shape[1]} columns")
    
    # 5. Stratified train/test split
    train_df, test_df = split_data(
        encoded_df,
        test_size=test_size,
        random_state=random_state
    )
    print(f"Train split shape: {train_df.shape[0]} rows, {train_df.shape[1]} columns")
    print(f"Test split shape: {test_df.shape[0]} rows, {test_df.shape[1]} columns")
    
    # Verify class balance preservation
    train_pos_pct = (train_df[TARGET_COLUMN].sum() / len(train_df)) * 100
    test_pos_pct = (test_df[TARGET_COLUMN].sum() / len(test_df)) * 100
    print(f"Target positive rate: Train={train_pos_pct:.2f}%, Test={test_pos_pct:.2f}%")
    
    # 6. Save splits
    train_path, test_path = save_splits(train_df, test_df, output_dir=output_dir)
    print(f"Saved: {train_path}")
    print(f"Saved: {test_path}")
    
    return {
        'initial_shape': initial_shape,
        'post_encoding_shape': post_encoding_shape,
        'train_shape': train_df.shape,
        'test_shape': test_df.shape,
        'duplicates_removed': duplicates_removed,
        'invalid_st_removed': invalid_st_removed,
        'imputed_chol_count': imputed_chol_count,
        'train_path': train_path,
        'test_path': test_path
    }


def main():
    parser = argparse.ArgumentParser(description="AgentXAI-Health Preprocessing Pipeline")
    parser.add_argument('--input', type=str, default='data/heart.csv', help="Path to input heart disease CSV")
    parser.add_argument('--output_dir', type=str, default='data', help="Output directory for train.csv and test.csv")
    parser.add_argument('--test_size', type=float, default=0.20, help="Test set fraction (default: 0.20)")
    parser.add_argument('--random_state', type=int, default=42, help="Random seed for reproducibility")
    
    args = parser.parse_args()
    
    print("=" * 60)
    print("AgentXAI-Health: Heart Disease Tabular Preprocessing Pipeline")
    print("Methodology: Mesquita & Marques (Data & Knowledge Engineering, 2024)")
    print("=" * 60)
    
    results = run_pipeline(
        input_path=args.input,
        output_dir=args.output_dir,
        test_size=args.test_size,
        random_state=args.random_state
    )
    
    print("\n" + "=" * 60)
    print("PREPROCESSING SUMMARY")
    print("=" * 60)
    print(f"Before Shape: {results['initial_shape']}")
    print(f"After Encoding Shape: {results['post_encoding_shape']}")
    print(f"Train Shape: {results['train_shape']}")
    print(f"Test Shape: {results['test_shape']}")
    print(f"Duplicate Rows Removed: {results['duplicates_removed']}")
    print(f"Invalid ST_Slope Rows Removed: {results['invalid_st_removed']}")
    print(f"Cholesterol Values Imputed: {results['imputed_chol_count']}")
    print("=" * 60)


if __name__ == '__main__':
    main()
