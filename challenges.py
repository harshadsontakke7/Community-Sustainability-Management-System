"""Sustainability Challenges & Progress Tracking component.

Loads the permanent event catalog and tier rules from `events_catalog.json`,
evaluates points using predefined activity rules based on host-app signup data,
computes community progress/rankings, and writes a JSON ID card without
generating any ID numbers (all identifiers come straight from the host app).
"""

import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple, Union


DEFAULT_CATALOG_PATH = Path(__file__).resolve().parent / "events_catalog.json"

DEFAULT_TIER_RULES: List[Dict[str, Any]] = [
    {"min_points": 150, "tier": "Champion"},
    {"min_points": 60, "tier": "Contributor"},
    {"min_points": 1, "tier": "Starter"},
    {"min_points": 0, "tier": "Observer"},
]


def load_events_catalog(
    catalog_path: Union[str, Path] = DEFAULT_CATALOG_PATH,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Load available events and tier rules from the persistent JSON catalog."""
    path = Path(catalog_path)
    raw = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(raw, list):
        return raw, DEFAULT_TIER_RULES
    events = list(raw.get("events", []))
    tier_rules = list(raw.get("tier_rules", DEFAULT_TIER_RULES))
    return events, tier_rules


def load_available_events(
    catalog_path: Union[str, Path] = DEFAULT_CATALOG_PATH,
) -> List[Dict[str, Any]]:
    """Return the list of currently available events from JSON storage."""
    events, _ = load_events_catalog(catalog_path)
    return events


def _tier_for_points(total_points: int, tier_rules: List[Dict[str, Any]]) -> str:
    """Assign a community badge tier from accumulated points and JSON tier rules."""
    ordered = sorted(tier_rules, key=lambda r: int(r["min_points"]), reverse=True)
    for rule in ordered:
        if total_points >= int(rule["min_points"]):
            return str(rule["tier"])
    return "Observer"


def _compute_rank(
    user_points: int,
    user_name: str,
    community_leaderboard: Optional[List[Dict[str, Any]]],
) -> Dict[str, Any]:
    """Compute user's position and top community rankings without generating IDs."""
    entries = [
        {"name": str(item["name"]), "points": int(item["points"]), "is_current_user": False}
        for item in (community_leaderboard or [])
        if "name" in item and "points" in item
    ]
    entries = [e for e in entries if e["name"] != user_name]
    entries.append({"name": user_name, "points": user_points, "is_current_user": True})
    entries.sort(key=lambda e: (-e["points"], e["name"]))

    user_rank = 1
    ranked_top: List[Dict[str, Any]] = []
    for idx, entry in enumerate(entries, start=1):
        row = {
            "rank": idx,
            "name": entry["name"],
            "points": entry["points"],
            "is_current_user": entry["is_current_user"],
        }
        if entry["is_current_user"]:
            user_rank = idx
        if idx <= 5:
            ranked_top.append(row)

    return {
        "user_rank": user_rank,
        "total_participants": len(entries),
        "top_rankings": ranked_top,
    }


def build_challenge_id_card(
    user_info: Dict[str, Any],
    app_signups: Dict[str, Union[bool, Dict[str, Any]]],
    community_leaderboard: Optional[List[Dict[str, Any]]] = None,
    events: Optional[List[Dict[str, Any]]] = None,
    catalog_path: Union[str, Path] = DEFAULT_CATALOG_PATH,
    output_path: Optional[Union[str, Path]] = None,
) -> Dict[str, Any]:
    """Build a JSON ID card from persistent JSON events, host signups, and point rules.

    Note: Does not generate any card/user ID numbers; fields from `user_info`
    are copied as supplied by the host app.
    """
    loaded_events, tier_rules = load_events_catalog(catalog_path)
    catalog = events if events is not None else loaded_events

    event_entries: List[Dict[str, Any]] = []
    total_points = 0
    signed_up_count = 0

    for event in catalog:
        key = event["event_key"]
        raw_signup = app_signups.get(key, False)
        if isinstance(raw_signup, dict):
            signed_up = bool(raw_signup.get("signed_up", False))
            completed_keys = list(raw_signup.get("completed_activities", []))
        else:
            signed_up = bool(raw_signup)
            completed_keys = []

        rules = event.get("activity_rules", {})
        max_points = sum(rule["points"] for rule in rules.values())

        awarded_activities: List[Dict[str, Any]] = []
        event_points = 0
        if signed_up:
            signed_up_count += 1
            seen = set()
            for act_key in completed_keys:
                if act_key in rules and act_key not in seen:
                    seen.add(act_key)
                    pts = int(rules[act_key]["points"])
                    event_points += pts
                    awarded_activities.append({
                        "activity_key": act_key,
                        "label": rules[act_key]["label"],
                        "points": pts,
                    })

        total_points += event_points
        goal = max(int(event.get("community_goal_points", 0)), 1)
        current = int(event.get("community_current_points", 0))
        community_pct = round(min((current / goal) * 100.0, 100.0), 1)

        event_entries.append({
            "event_key": key,
            "title": event["title"],
            "category": event["category"],
            "summary": event["summary"],
            "status": event.get("status", "active"),
            "end_date": event.get("end_date"),
            "signed_up": signed_up,
            "points_earned": event_points,
            "max_possible_points": max_points,
            "completed_activities": awarded_activities,
            "available_activities": [
                {"activity_key": k, "label": v["label"], "points": v["points"]}
                for k, v in rules.items()
            ],
            "community_progress": {
                "current_points": current,
                "goal_points": goal,
                "progress_pct": community_pct,
            },
        })

    display_name = str(user_info.get("display_name") or user_info.get("name") or "User")
    ranking = _compute_rank(total_points, display_name, community_leaderboard)

    # Pass through host-supplied identity fields verbatim without generating numbers.
    card_identity = {
        key: val
        for key, val in user_info.items()
        if val is not None
    }

    id_card: Dict[str, Any] = {
        "card_type": "sustainability_challenge_id_card",
        "user": card_identity,
        "summary": {
            "signed_up_events_count": signed_up_count,
            "available_events_count": len(catalog),
            "total_points": total_points,
            "tier": _tier_for_points(total_points, tier_rules),
            "community_rank": ranking["user_rank"],
            "total_participants": ranking["total_participants"],
        },
        "events": event_entries,
        "community_rankings": ranking["top_rankings"],
    }

    if output_path is not None:
        target = Path(output_path)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(id_card, indent=2), encoding="utf-8")

    return id_card
