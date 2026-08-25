"""
NetSage AI – AI Prompt Builder
================================
Builds the final diagnosis prompt string by combining the system prompt
(from diagnose_prompt.md) with case-specific evidence.
"""

import os
from typing import Optional

PROMPT_FILE = os.path.join(
    os.path.dirname(__file__), "..", "..", "prompts", "diagnose_prompt.md"
)


def load_system_prompt() -> str:
    """Load the base system prompt from the markdown file."""
    try:
        with open(PROMPT_FILE, "r", encoding="utf-8") as f:
            return f.read()
    except FileNotFoundError:
        return _fallback_system_prompt()


def _fallback_system_prompt() -> str:
    """Minimal fallback system prompt if the file is not found."""
    return """You are NetSage AI, an expert Cisco network troubleshooting assistant.
Analyze the provided network symptom, topology, and show-command outputs.
Return a JSON response with:
{
  "root_cause": "", "confidence": "low|medium|high",
  "evidence": [], "missing_evidence": [], "osi_layer": "", "concept": "",
  "next_command": "", "fix_steps": [], "alternative_causes": [],
  "human_review_required": true
}
human_review_required MUST always be true."""


def build_diagnosis_prompt(
    symptom: str,
    topology_note: str,
    show_command_outputs: str,
    config_info: Optional[str] = None
) -> str:
    """
    Build the complete prompt to send to the LLM.
    Combines the system prompt with the case-specific evidence.
    """
    system_prompt = load_system_prompt()
    
    config_section = ""
    if config_info and config_info.strip():
        config_section = f"\n**Additional Configuration Information:**\n```\n{config_info}\n```"
    
    user_prompt = f"""## Case to Diagnose

**Symptom:**
{symptom}

**Topology Note:**
{topology_note}

**Show Command Outputs:**
```
{show_command_outputs}
```{config_section}

Please analyze this case and return your diagnosis as a JSON object following the exact schema specified in the system prompt. Remember: human_review_required MUST be true.
"""
    return system_prompt + "\n\n---\n\n" + user_prompt


def build_messages(
    symptom: str,
    topology_note: str,
    show_command_outputs: str,
    config_info: Optional[str] = None
) -> list:
    """
    Build the messages array for OpenAI-compatible chat completions API.
    Returns a list of message dicts: [{"role": "system", ...}, {"role": "user", ...}]
    """
    system_prompt = load_system_prompt()
    
    config_section = ""
    if config_info and config_info.strip():
        config_section = f"\n**Additional Configuration Information:**\n```\n{config_info}\n```"
    
    user_content = f"""## Case to Diagnose

**Symptom:**
{symptom}

**Topology Note:**
{topology_note}

**Show Command Outputs:**
```
{show_command_outputs}
```{config_section}

Analyze this case and return ONLY a JSON object following the exact schema specified. Remember: human_review_required MUST be true.
"""
    
    return [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_content}
    ]
