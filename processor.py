"""Simple State-grouped if-conditioned processor for monthly/bi-monthly utility bills."""

from dataclasses import dataclass, field
from datetime import datetime
import math
from typing import Dict, List, Optional, Tuple

from db_adapter import BillRecord, DatabaseAdapter, EntityProfile
from units import (
    BIMONTHLY_ELECTRICITY_STATES,
    CANONICAL_UNITS,
    STATE_NAMES,
    convert_to_canonical,
    get_state_bill_config,
)

MIN_COHORT_SIZE = 5


class UnrealInputError(ValueError):
    """Raised when an unreal input (e.g., NaN, Inf, non-numeric) is encountered."""


@dataclass(frozen=True)
class MonthlyBarPoint:
    """Single month bar slot in the 12-month comparison window."""

    billing_month: str
    short_label: str
    std_value: Optional[float]
    raw_value: Optional[float]
    raw_unit: str
    is_latest: bool = False
    is_prorated: bool = False


@dataclass
class ProcessedResourceReport:
    """Structured output consumed by both the Matplotlib renderer and mobile web UI."""

    entity: EntityProfile
    resource_type: str
    std_unit: str
    state_bill_unit: str
    state_billing_cycle: str
    status: str  # "normal", "warning", "exceeded", "no_limit", "empty", "error"
    bars: List[MonthlyBarPoint] = field(default_factory=list)
    latest_month: Optional[str] = None
    latest_std_value: Optional[float] = None
    latest_raw_value: Optional[float] = None
    monthly_limit_std: Optional[float] = None
    warning_ratio: float = 0.80
    limit_usage_pct: Optional[float] = None
    overage_std: float = 0.0
    cohort_avg_std: Optional[float] = None
    cohort_user_count: int = 0
    cohort_status: str = "unavailable"
    vs_cohort_pct: Optional[float] = None
    trend_note: Optional[str] = None
    society_prompt: Optional[str] = None
    error_window: Optional[str] = None
    warnings: List[str] = field(default_factory=list)
    y_max: float = 100.0


def _parse_month(value: str) -> Optional[datetime]:
    """Parse YYYY-MM safely, returning None on malformed DB month strings."""
    try:
        return datetime.strptime(value, "%Y-%m")
    except (ValueError, TypeError):
        return None


def _last_n_months(ref_month: str, n: int = 12) -> List[str]:
    """Return `n` consecutive YYYY-MM strings ending at `ref_month`."""
    dt = _parse_month(ref_month)
    if dt is None:
        return []
    year, month = dt.year, dt.month
    result: List[str] = []
    for _ in range(n):
        result.append(f"{year:04d}-{month:02d}")
        month -= 1
        if month == 0:
            month = 12
            year -= 1
    result.reverse()
    return result


def _prev_month(billing_month: str) -> str:
    """Return the YYYY-MM immediately preceding `billing_month`."""
    dt = _parse_month(billing_month)
    if dt is None:
        return billing_month
    if dt.month == 1:
        return f"{dt.year - 1:04d}-12"
    return f"{dt.year:04d}-{dt.month - 1:02d}"


def _short_month_label(billing_month: str) -> str:
    dt = _parse_month(billing_month)
    return dt.strftime("%b") if dt else billing_month


def _evaluate_society_prompt(
    entity: EntityProfile, resource_type: str, bills: List[BillRecord]
) -> Optional[str]:
    """Prompt gated societies when individual household electricity/water data is missing or pooled."""
    if not entity.is_gated_society:
        return None
    if entity.entity_type == "household":
        if not bills or any(not b.is_individual_meter for b in bills):
            return (
                f"Gated society action required: please provide individual household "
                f"{resource_type} usage from the flat's sub-meter."
            )
    elif entity.entity_type == "building":
        return (
            f"Building common-area meter only — keep individual flat {resource_type} "
            f"bills separate."
        )
    return None


def _process_bills_by_state(
    entity: EntityProfile,
    state_code: str,
    resource_type: str,
    bills: List[BillRecord],
    sanity_cap: float,
) -> Tuple[Dict[str, float], Dict[str, float], set, List[str]]:
    """Validate and aggregate bills using simple State if-branching."""
    std_by_month: Dict[str, float] = {}
    raw_by_month: Dict[str, float] = {}
    prorated_months: set = set()
    warnings: List[str] = []

    for bill in bills:
        if _parse_month(bill.billing_month) is None:
            warnings.append(f"Skipped invalid billing month '{bill.billing_month}'.")
            continue

        if bill.billed_value is not None and not math.isfinite(bill.billed_value):
            raise UnrealInputError("Are you high?")

        if bill.billed_value is None or bill.billed_value < 0:
            warnings.append(f"Skipped invalid {bill.billing_month} bill ({bill.billed_value}).")
            continue

        std_val, _, conv_warn = convert_to_canonical(
            state_code, resource_type, bill.billed_value, bill.bill_unit
        )
        if std_val is None:
            if conv_warn:
                warnings.append(conv_warn)
            continue
        if conv_warn and conv_warn not in warnings:
            warnings.append(conv_warn)

        # Simple State-based billing cycle split:
        # Bi-monthly electricity States (e.g., TN, KL) split 1 bill 50/50 across 2 months.
        if resource_type == "electricity" and state_code in BIMONTHLY_ELECTRICITY_STATES:
            half_std = round(std_val / 2.0, 2)
            raw_by_month[bill.billing_month] = round(
                raw_by_month.get(bill.billing_month, 0.0) + bill.billed_value, 2
            )
            for target_m in (_prev_month(bill.billing_month), bill.billing_month):
                std_by_month[target_m] = round(std_by_month.get(target_m, 0.0) + half_std, 2)
                prorated_months.add(target_m)
            monthly_check = half_std
        else:
            # Monthly States (KA, MH, DL for electricity; all States for water).
            std_by_month[bill.billing_month] = round(std_by_month.get(bill.billing_month, 0.0) + std_val, 2)
            raw_by_month[bill.billing_month] = round(raw_by_month.get(bill.billing_month, 0.0) + bill.billed_value, 2)
            monthly_check = std_val

        if monthly_check > sanity_cap:
            warnings.append(
                f"{bill.billing_month} reading ({monthly_check:.1f}) exceeds typical "
                f"{entity.entity_type} cap ({sanity_cap:.0f}); verify bill units vs. ₹ amount."
            )

    return std_by_month, raw_by_month, prorated_months, warnings


def process_resource_bills(
    adapter: DatabaseAdapter,
    entity_id: str,
    resource_type: str,
    ref_month: Optional[str] = None,
) -> ProcessedResourceReport:
    """Run the State-grouped if-conditioned pipeline on DB bills for one entity and resource."""
    std_unit = CANONICAL_UNITS.get(resource_type, "")
    entity = adapter.get_entity_profile(entity_id)
    if entity is None:
        dummy = EntityProfile(entity_id, "Unknown", "household", "KA")
        return ProcessedResourceReport(
            entity=dummy,
            resource_type=resource_type,
            std_unit=std_unit,
            state_bill_unit=std_unit,
            state_billing_cycle="monthly",
            status="error",
            warnings=[f"Entity '{entity_id}' not found in database."],
        )

    state_code = entity.state_code.strip().upper()
    bill_unit, state_cycle, base_cap = get_state_bill_config(state_code, resource_type)
    sanity_cap = base_cap * 50.0 if entity.entity_type == "building" else base_cap

    warnings: List[str] = []
    if state_code not in STATE_NAMES:
        warnings.append(f"State '{entity.state_code}' is not in the 5-State preset; using {std_unit}.")

    bills = adapter.get_bills(entity_id, resource_type)
    limit_setting = adapter.get_user_limit(entity_id, resource_type)
    society_prompt = _evaluate_society_prompt(entity, resource_type, bills)

    try:
        std_by_month, raw_by_month, prorated_months, proc_warnings = _process_bills_by_state(
            entity, state_code, resource_type, bills, sanity_cap
        )
        warnings.extend(proc_warnings)

        monthly_limit = limit_setting.monthly_limit_std if limit_setting else None
        if monthly_limit is not None and not math.isfinite(monthly_limit):
            raise UnrealInputError("Are you high?")
    except UnrealInputError as exc:
        return ProcessedResourceReport(
            entity=entity,
            resource_type=resource_type,
            std_unit=std_unit,
            state_bill_unit=bill_unit,
            state_billing_cycle=state_cycle,
            status="error",
            society_prompt=society_prompt,
            error_window=str(exc),
            warnings=[str(exc)],
        )

    # Default the 12-month window to the latest valid bill month when ref_month is omitted.
    if ref_month is None:
        effective_ref = max(std_by_month.keys()) if std_by_month else "2026-12"
    elif _parse_month(ref_month) is None:
        warnings.append(f"Invalid reference month '{ref_month}'; defaulting to latest data.")
        effective_ref = max(std_by_month.keys()) if std_by_month else "2026-12"
    else:
        effective_ref = ref_month

    window_months = _last_n_months(effective_ref, 12)
    populated_months = [m for m in window_months if m in std_by_month]
    if std_by_month and not populated_months:
        warnings.append(
            f"Bills exist (latest {max(std_by_month.keys())}), outside the 12-month window ending {effective_ref}."
        )

    latest_month = populated_months[-1] if populated_months else None
    bars: List[MonthlyBarPoint] = [
        MonthlyBarPoint(
            billing_month=m,
            short_label=_short_month_label(m),
            std_value=std_by_month.get(m),
            raw_value=raw_by_month.get(m),
            raw_unit=bill_unit,
            is_latest=(m == latest_month),
            is_prorated=(m in prorated_months),
        )
        for m in window_months
    ]

    latest_std = std_by_month.get(latest_month) if latest_month else None
    latest_raw = raw_by_month.get(latest_month) if latest_month else None

    warning_ratio = limit_setting.warning_ratio if limit_setting else 0.80

    limit_pct: Optional[float] = None
    overage_std = 0.0
    if latest_std is None:
        status = "empty"
    elif monthly_limit is None or monthly_limit <= 0:
        status = "no_limit"
    else:
        ratio = latest_std / monthly_limit
        limit_pct = round(ratio * 100.0, 1)
        if ratio < warning_ratio:
            status = "normal"
        elif ratio <= 1.0:
            status = "warning"
        else:
            status = "exceeded"
            overage_std = round(latest_std - monthly_limit, 2)

    trend_note: Optional[str] = None
    if len(populated_months) >= 3 and latest_std is not None:
        prior_two = [std_by_month[m] for m in populated_months[-3:-1]]
        prior_avg = sum(prior_two) / len(prior_two)
        if prior_avg > 0:
            delta_pct = ((latest_std - prior_avg) / prior_avg) * 100.0
            if delta_pct >= 10.0:
                trend_note = f"Up {delta_pct:.0f}% vs. prior 2-month avg ({prior_avg:.1f} {std_unit})."
            elif delta_pct <= -10.0:
                trend_note = f"Down {abs(delta_pct):.0f}% vs. prior 2-month avg ({prior_avg:.1f} {std_unit})."

    cohort = adapter.get_cohort_monthly_average(
        resource_type, entity.entity_type, state_code, latest_month or effective_ref
    )
    cohort_avg: Optional[float] = None
    cohort_count = 0
    cohort_status = "unavailable"
    vs_cohort_pct: Optional[float] = None

    if cohort is not None:
        cohort_count = cohort.user_count
        if cohort.user_count < MIN_COHORT_SIZE:
            cohort_status = "insufficient_data"
        elif math.isfinite(cohort.avg_std_value) and cohort.avg_std_value >= 0:
            cohort_status = "ok"
            cohort_avg = cohort.avg_std_value
            if latest_std is not None and cohort_avg > 0:
                vs_cohort_pct = round(((latest_std - cohort_avg) / cohort_avg) * 100.0, 1)

    candidates = [b.std_value for b in bars if b.std_value is not None]
    if monthly_limit is not None and monthly_limit > 0:
        candidates.append(monthly_limit)
    if cohort_avg is not None and cohort_avg > 0:
        candidates.append(cohort_avg)
    y_max = round(max(candidates, default=10.0) * 1.24, 2)

    return ProcessedResourceReport(
        entity=entity,
        resource_type=resource_type,
        std_unit=std_unit,
        state_bill_unit=bill_unit,
        state_billing_cycle=state_cycle,
        status=status,
        bars=bars,
        latest_month=latest_month,
        latest_std_value=latest_std,
        latest_raw_value=latest_raw,
        monthly_limit_std=monthly_limit,
        warning_ratio=warning_ratio,
        limit_usage_pct=limit_pct,
        overage_std=overage_std,
        cohort_avg_std=cohort_avg,
        cohort_user_count=cohort_count,
        cohort_status=cohort_status,
        vs_cohort_pct=vs_cohort_pct,
        trend_note=trend_note,
        society_prompt=society_prompt,
        warnings=warnings,
        y_max=y_max,
    )
