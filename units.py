"""Simple State-grouped utility bill rules and standard metric conversion."""

from typing import Dict, Optional, Tuple

# Group States with identical billing rules so the if-framework stays simple.
MONTHLY_ELECTRICITY_STATES = ["KA", "MH", "DL"]
BIMONTHLY_ELECTRICITY_STATES = ["TN", "KL"]

STATE_NAMES: Dict[str, str] = {
    "KA": "Karnataka",
    "MH": "Maharashtra",
    "DL": "Delhi",
    "TN": "Tamil Nadu",
    "KL": "Kerala",
}

CANONICAL_UNITS: Dict[str, str] = {
    "electricity": "kWh",
    "water": "kL",
}

UNIT_TO_CANONICAL: Dict[str, Dict[str, float]] = {
    "electricity": {
        "Units": 1.0,
        "kWh": 1.0,
        "kVAh": 0.95,
    },
    "water": {
        "kL": 1.0,
        "m3": 1.0,
        "Liters": 0.001,
    },
}

# Future scope note: Piped Natural Gas (PNG) metered in SCM / m3 will be added here later.


def get_state_bill_config(state_code: str, resource_type: str) -> Tuple[str, str, float]:
    """Return (bill_unit, billing_cycle, sanity_cap_std) using simple State if-branches."""
    state = state_code.strip().upper()

    if resource_type == "electricity":
        if state in BIMONTHLY_ELECTRICITY_STATES:
            return "Units", "bimonthly", 3500.0
        if state == "DL":
            return "kWh", "monthly", 3500.0
        if state in MONTHLY_ELECTRICITY_STATES:
            return "Units", "monthly", 3500.0
        return "kWh", "monthly", 3500.0

    if resource_type == "water":
        if state == "TN":
            return "Liters", "monthly", 250.0
        if state == "MH":
            return "m3", "monthly", 250.0
        return "kL", "monthly", 250.0

    return "", "monthly", 0.0


def convert_to_canonical(
    state_code: str,
    resource_type: str,
    raw_value: float,
    bill_unit: Optional[str] = None,
) -> Tuple[Optional[float], str, Optional[str]]:
    """Convert a State bill value into canonical kWh or kL."""
    if resource_type not in CANONICAL_UNITS:
        return None, "", f"Unsupported resource type: {resource_type}"

    std_unit = CANONICAL_UNITS[resource_type]
    default_unit, _, _ = get_state_bill_config(state_code, resource_type)
    effective_unit = bill_unit or default_unit

    unit_map = UNIT_TO_CANONICAL[resource_type]
    if effective_unit not in unit_map:
        return None, std_unit, f"Unsupported unit '{effective_unit}' for {resource_type}."

    warning: Optional[str] = None
    state = state_code.strip().upper()
    if state in STATE_NAMES and effective_unit != default_unit:
        warning = f"Bill unit '{effective_unit}' differs from {state} standard '{default_unit}'."

    return round(raw_value * unit_map[effective_unit], 3), std_unit, warning
