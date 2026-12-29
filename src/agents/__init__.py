"""
AgentXAI-Health: Multi-Agent Clinical Decision Support System
============================================================
LangGraph multi-agent workflow implementing a clinical Multi-Disciplinary Team (MDT)
framework grounded in Explainable AI (SHAP & LIME), based on:
- Chen et al. (2025): Multi-agent clinical reasoning and MDT coordination.
- Collaço et al. (2026): Explainable clinical AI and human-in-the-loop oversight.
- Mesquita & Marques (2024): Heart disease clinical feature attribution.
"""

from .state import AgentState
from .prompts import (
    INTAKE_SYSTEM_PROMPT,
    CARDIOLOGIST_SYSTEM_PROMPT,
    LIFESTYLE_SYSTEM_PROMPT,
    SUPERVISOR_SYSTEM_PROMPT,
)
from .graph import agent_workflow, build_agent_graph

__all__ = [
    "AgentState",
    "INTAKE_SYSTEM_PROMPT",
    "CARDIOLOGIST_SYSTEM_PROMPT",
    "LIFESTYLE_SYSTEM_PROMPT",
    "SUPERVISOR_SYSTEM_PROMPT",
    "agent_workflow",
    "build_agent_graph",
]
