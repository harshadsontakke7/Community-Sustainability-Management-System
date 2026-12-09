"""Database input adapter contract and in-memory sample stub.

Replace `InMemorySampleAdapter` with your own subclass of `DatabaseAdapter`
when connecting your production database link.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple


@dataclass(frozen=True)
class EntityProfile:
    """Represents either an individual household/flat or a whole building."""

    entity_id: str
    display_name: str
    entity_type: str  # "household" or "building"
    state_code: str  # e.g., "KA", "MH", "DL", "TN", "KL"
    is_gated_society: bool = False


@dataclass(frozen=True)
class BillRecord:
    """Single utility or society bill line item coming from the database."""

    bill_id: str
    entity_id: str
    resource_type: str  # "electricity" or "water"
    billing_month: str  # "YYYY-MM"
    billed_value: float  # Raw value printed on the bill
    bill_unit: str  # Exact unit from the bill (e.g., "Units", "kWh", "kL", "m3", "Liters")
    billing_days: int = 30
    source_tag: str = "primary"  # e.g., "grid", "dg_backup", "municipal", "tanker"
    is_individual_meter: bool = True


@dataclass(frozen=True)
class LimitSetting:
    """User-configured monthly threshold stored in canonical units (kWh or kL)."""

    entity_id: str
    resource_type: str
    monthly_limit_std: float
    warning_ratio: float = 0.80


@dataclass(frozen=True)
class CohortAverage:
    """Pre-aggregated monthly average across users in the same cohort."""

    resource_type: str
    entity_type: str
    state_code: str
    billing_month: str
    avg_std_value: float
    user_count: int


class DatabaseAdapter(ABC):
    """Abstract interface for feeding bills, limits, and cohort averages into the machine."""

    @abstractmethod
    def list_entities(self) -> List[EntityProfile]:
        """Return available households and buildings for selection."""

    @abstractmethod
    def get_entity_profile(self, entity_id: str) -> Optional[EntityProfile]:
        """Return profile metadata for an entity, or None if missing."""

    @abstractmethod
    def get_bills(self, entity_id: str, resource_type: str) -> List[BillRecord]:
        """Return bill records for an entity and resource, sorted chronologically or unsorted."""

    @abstractmethod
    def get_user_limit(self, entity_id: str, resource_type: str) -> Optional[LimitSetting]:
        """Return the user-set monthly limit in canonical units, or None."""

    @abstractmethod
    def get_cohort_monthly_average(
        self,
        resource_type: str,
        entity_type: str,
        state_code: str,
        billing_month: str,
    ) -> Optional[CohortAverage]:
        """Return the average monthly usage across all users in the matching cohort."""

    @abstractmethod
    def set_user_limit(
        self,
        entity_id: str,
        resource_type: str,
        monthly_limit_std: float,
        warning_ratio: float = 0.80,
    ) -> LimitSetting:
        """Persist or update a user-set monthly limit."""


class InMemorySampleAdapter(DatabaseAdapter):
    """Demo/test adapter pre-seeded across 5 Indian States, gated societies, and buildings.

    TODO: Wire your real database connection by subclassing `DatabaseAdapter` and swapping
    the adapter instance passed to `create_app()` in `app.py`.
    """

    def __init__(self) -> None:
        self._entities: Dict[str, EntityProfile] = {
            "hh_ka_01": EntityProfile(
                entity_id="hh_ka_01",
                display_name="Bengaluru Home (KA)",
                entity_type="household",
                state_code="KA",
                is_gated_society=False,
            ),
            "soc_mh_101": EntityProfile(
                entity_id="soc_mh_101",
                display_name="Pune Gated Society Flat 402 (MH)",
                entity_type="household",
                state_code="MH",
                is_gated_society=True,
            ),
            "bldg_dl_01": EntityProfile(
                entity_id="bldg_dl_01",
                display_name="Delhi Tower A Common Meter (DL)",
                entity_type="building",
                state_code="DL",
                is_gated_society=True,
            ),
            "hh_tn_01": EntityProfile(
                entity_id="hh_tn_01",
                display_name="Chennai Home - Bi-Monthly Elec (TN)",
                entity_type="household",
                state_code="TN",
                is_gated_society=False,
            ),
            "hh_kl_01": EntityProfile(
                entity_id="hh_kl_01",
                display_name="Kochi Home - Bi-Monthly Elec (KL)",
                entity_type="household",
                state_code="KL",
                is_gated_society=False,
            ),
        }

        self._limits: Dict[Tuple[str, str], LimitSetting] = {
            ("hh_ka_01", "electricity"): LimitSetting("hh_ka_01", "electricity", 280.0, 0.80),
            ("hh_ka_01", "water"): LimitSetting("hh_ka_01", "water", 18.0, 0.80),
            ("soc_mh_101", "electricity"): LimitSetting("soc_mh_101", "electricity", 320.0, 0.80),
            ("soc_mh_101", "water"): LimitSetting("soc_mh_101", "water", 16.0, 0.80),
            ("bldg_dl_01", "electricity"): LimitSetting("bldg_dl_01", "electricity", 9500.0, 0.85),
            ("bldg_dl_01", "water"): LimitSetting("bldg_dl_01", "water", 420.0, 0.85),
            ("hh_tn_01", "electricity"): LimitSetting("hh_tn_01", "electricity", 260.0, 0.80),
            ("hh_tn_01", "water"): LimitSetting("hh_tn_01", "water", 15.0, 0.80),
            ("hh_kl_01", "electricity"): LimitSetting("hh_kl_01", "electricity", 240.0, 0.80),
            ("hh_kl_01", "water"): LimitSetting("hh_kl_01", "water", 14.0, 0.80),
        }

        self._bills: List[BillRecord] = self._build_sample_bills()

    def _build_sample_bills(self) -> List[BillRecord]:
        months = [
            "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06",
            "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12",
        ]
        bills: List[BillRecord] = []

        # Karnataka household (monthly Units & kL)
        ka_elec = [235, 220, 260, 310, 340, 295, 250, 240, 230, 255, 270, 305]
        ka_water = [15.2, 14.8, 16.5, 19.2, 20.5, 17.0, 14.5, 14.0, 14.2, 15.8, 16.4, 17.6]
        for idx, m in enumerate(months):
            bills.append(BillRecord(f"ka_e_{idx}", "hh_ka_01", "electricity", m, ka_elec[idx], "Units", 30))
            bills.append(BillRecord(f"ka_w_{idx}", "hh_ka_01", "water", m, ka_water[idx], "kL", 30))

        # Maharashtra gated society flat (Grid + DG electricity in Units; water in m3)
        mh_grid = [245, 230, 275, 320, 355, 300, 260, 250, 245, 265, 280, 290]
        mh_dg = [18, 15, 22, 35, 42, 25, 12, 10, 14, 16, 20, 24]
        mh_water = [13.5, 13.0, 14.8, 17.2, 18.0, 15.5, 13.8, 13.2, 13.4, 14.0, 14.9, 15.4]
        for idx, m in enumerate(months):
            bills.append(BillRecord(f"mh_eg_{idx}", "soc_mh_101", "electricity", m, mh_grid[idx], "Units", 30, "grid"))
            bills.append(BillRecord(f"mh_ed_{idx}", "soc_mh_101", "electricity", m, mh_dg[idx], "Units", 30, "dg_backup"))
            bills.append(BillRecord(f"mh_w_{idx}", "soc_mh_101", "water", m, mh_water[idx], "m3", 30, "municipal"))

        # Delhi building common meter (kWh & kL)
        dl_elec = [8200, 7900, 8600, 10100, 11400, 11800, 10200, 9600, 9100, 8800, 8400, 9200]
        dl_water = [380, 365, 405, 455, 490, 470, 415, 395, 390, 385, 375, 410]
        for idx, m in enumerate(months):
            bills.append(BillRecord(f"dl_e_{idx}", "bldg_dl_01", "electricity", m, dl_elec[idx], "kWh", 30))
            bills.append(BillRecord(f"dl_w_{idx}", "bldg_dl_01", "water", m, dl_water[idx], "kL", 30))

        # Tamil Nadu household (bi-monthly 60-day electricity in Units, monthly water in Liters)
        tn_bimonthly_months = ["2026-02", "2026-04", "2026-06", "2026-08", "2026-10", "2026-12"]
        tn_bimonthly_vals = [460, 610, 580, 490, 470, 540]
        for idx, m in enumerate(tn_bimonthly_months):
            bills.append(BillRecord(f"tn_e_{idx}", "hh_tn_01", "electricity", m, tn_bimonthly_vals[idx], "Units", 60))
        tn_water_liters = [13200, 12800, 14500, 16200, 17100, 15000, 13400, 13100, 13500, 14000, 14600, 15800]
        for idx, m in enumerate(months):
            bills.append(BillRecord(f"tn_w_{idx}", "hh_tn_01", "water", m, tn_water_liters[idx], "Liters", 30))

        # Kerala household (bi-monthly 60-day electricity in Units, monthly water in kL)
        kl_bimonthly_vals = [420, 530, 500, 430, 440, 495]
        for idx, m in enumerate(tn_bimonthly_months):
            bills.append(BillRecord(f"kl_e_{idx}", "hh_kl_01", "electricity", m, kl_bimonthly_vals[idx], "Units", 60))
        kl_water = [12.0, 11.8, 13.0, 14.5, 15.2, 13.0, 11.5, 11.2, 11.6, 12.2, 12.8, 13.6]
        for idx, m in enumerate(months):
            bills.append(BillRecord(f"kl_w_{idx}", "hh_kl_01", "water", m, kl_water[idx], "kL", 30))

        return bills

    def list_entities(self) -> List[EntityProfile]:
        return list(self._entities.values())

    def get_entity_profile(self, entity_id: str) -> Optional[EntityProfile]:
        return self._entities.get(entity_id)

    def get_bills(self, entity_id: str, resource_type: str) -> List[BillRecord]:
        return [
            b for b in self._bills
            if b.entity_id == entity_id and b.resource_type == resource_type
        ]

    def get_user_limit(self, entity_id: str, resource_type: str) -> Optional[LimitSetting]:
        return self._limits.get((entity_id, resource_type))

    def get_cohort_monthly_average(
        self,
        resource_type: str,
        entity_type: str,
        state_code: str,
        billing_month: str,
    ) -> Optional[CohortAverage]:
        # Sample pre-aggregated benchmarks by cohort (household vs building).
        norm_state = state_code.strip().upper()
        if entity_type == "building":
            avg_val = 9400.0 if resource_type == "electricity" else 405.0
            count = 18
        else:
            avg_by_state = {
                "KA": (262.0, 16.0, 42),
                "MH": (285.0, 14.8, 56),
                "DL": (295.0, 16.5, 38),
                "TN": (255.0, 14.5, 31),
                "KL": (235.0, 12.9, 27),
            }
            elec_avg, water_avg, count = avg_by_state.get(norm_state, (265.0, 15.0, 20))
            avg_val = elec_avg if resource_type == "electricity" else water_avg

        return CohortAverage(
            resource_type=resource_type,
            entity_type=entity_type,
            state_code=norm_state,
            billing_month=billing_month,
            avg_std_value=avg_val,
            user_count=count,
        )

    def set_user_limit(
        self,
        entity_id: str,
        resource_type: str,
        monthly_limit_std: float,
        warning_ratio: float = 0.80,
    ) -> LimitSetting:
        setting = LimitSetting(entity_id, resource_type, monthly_limit_std, warning_ratio)
        self._limits[(entity_id, resource_type)] = setting
        return setting
