"""Lightweight Flask mobile web server for the Resource Consumption Monitoring machine."""

import gzip
import math
from typing import Optional

from flask import Flask, Response, jsonify, redirect, render_template, request, url_for

from chart_renderer import ChartTheme, DEFAULT_THEME, render_12_month_bar_svg, render_progress_gauge_svg
from db_adapter import DatabaseAdapter, InMemorySampleAdapter
from processor import ProcessedResourceReport, UnrealInputError, _parse_month, process_resource_bills
from units import STATE_NAMES, UNIT_TO_CANONICAL, convert_to_canonical


def _report_to_dict(report: ProcessedResourceReport) -> dict:
    """Serialize ProcessedResourceReport into a compact JSON-safe dictionary."""
    return {
        "entity_id": report.entity.entity_id,
        "display_name": report.entity.display_name,
        "entity_type": report.entity.entity_type,
        "state_code": report.entity.state_code.strip().upper(),
        "is_gated_society": report.entity.is_gated_society,
        "resource_type": report.resource_type,
        "std_unit": report.std_unit,
        "state_bill_unit": report.state_bill_unit,
        "state_billing_cycle": report.state_billing_cycle,
        "status": report.status,
        "latest_month": report.latest_month,
        "latest_std_value": report.latest_std_value,
        "latest_raw_value": report.latest_raw_value,
        "monthly_limit_std": report.monthly_limit_std,
        "limit_usage_pct": report.limit_usage_pct,
        "overage_std": report.overage_std,
        "cohort_avg_std": report.cohort_avg_std,
        "cohort_user_count": report.cohort_user_count,
        "cohort_status": report.cohort_status,
        "vs_cohort_pct": report.vs_cohort_pct,
        "trend_note": report.trend_note,
        "society_prompt": report.society_prompt,
        "warnings": report.warnings,
        "bars": [
            {
                "billing_month": b.billing_month,
                "short_label": b.short_label,
                "std_value": b.std_value,
                "raw_value": b.raw_value,
                "is_latest": b.is_latest,
                "is_prorated": b.is_prorated,
            }
            for b in report.bars
        ],
    }


def _svg_response(svg_text: str) -> Response:
    """Return an SVG response, gzip-compressed when supported by the mobile browser."""
    raw_bytes = svg_text.encode("utf-8")
    accept_enc = request.headers.get("Accept-Encoding", "")
    if "gzip" in accept_enc:
        compressed = gzip.compress(raw_bytes, compresslevel=6)
        resp = Response(compressed, mimetype="image/svg+xml")
        resp.headers["Content-Encoding"] = "gzip"
    else:
        resp = Response(raw_bytes, mimetype="image/svg+xml")
    resp.headers["Cache-Control"] = "no-cache"
    return resp


def _limit_in_bill_unit(report: ProcessedResourceReport) -> Optional[float]:
    """Convert canonical limit back to State bill unit for the mobile input box."""
    if report.monthly_limit_std is None:
        return None
    factor = UNIT_TO_CANONICAL.get(report.resource_type, {}).get(report.state_bill_unit, 1.0)
    if factor <= 0:
        return report.monthly_limit_std
    return round(report.monthly_limit_std / factor, 2)


def _resolve_ref_month(db: DatabaseAdapter, entity_id: str, explicit_ref: Optional[str]) -> Optional[str]:
    """Keep Electricity and Water 12-month charts aligned to the same latest bill month."""
    if explicit_ref is not None:
        return explicit_ref
    months = [
        b.billing_month
        for res in ("electricity", "water")
        for b in db.get_bills(entity_id, res)
        if _parse_month(b.billing_month) is not None
    ]
    return max(months) if months else None


def create_app(
    adapter: Optional[DatabaseAdapter] = None,
    theme: ChartTheme = DEFAULT_THEME,
    ref_month: Optional[str] = None,
) -> Flask:
    """Create and configure the Flask app around a pluggable DatabaseAdapter."""
    app = Flask(__name__)
    db: DatabaseAdapter = adapter if adapter is not None else InMemorySampleAdapter()

    @app.get("/")
    def index():
        entities = db.list_entities()
        if not entities:
            return "No entities configured in database adapter.", 404

        selected_id = request.args.get("entity_id") or entities[0].entity_id
        if db.get_entity_profile(selected_id) is None:
            selected_id = entities[0].entity_id

        shared_ref = _resolve_ref_month(db, selected_id, ref_month)
        elec_report = process_resource_bills(db, selected_id, "electricity", ref_month=shared_ref)
        water_report = process_resource_bills(db, selected_id, "water", ref_month=shared_ref)
        state_code = elec_report.entity.state_code.strip().upper()
        active_window_end = (
            elec_report.bars[-1].billing_month
            if elec_report.bars
            else (ref_month or "2026-12")
        )
        error_window = (
            request.args.get("error")
            or elec_report.error_window
            or water_report.error_window
        )

        return render_template(
            "index.html",
            entities=entities,
            selected_id=selected_id,
            entity=elec_report.entity,
            state_code=state_code,
            state_name=STATE_NAMES.get(state_code, state_code),
            elec=elec_report,
            water=water_report,
            elec_limit_bill=_limit_in_bill_unit(elec_report),
            water_limit_bill=_limit_in_bill_unit(water_report),
            ref_month=active_window_end,
            error_window=error_window,
        )

    @app.post("/limits")
    def update_limit():
        entity_id = request.form.get("entity_id", "").strip()
        resource_type = request.form.get("resource_type", "").strip()
        raw_limit = request.form.get("monthly_limit", request.form.get("monthly_limit_std", "")).strip()

        entity = db.get_entity_profile(entity_id)
        if entity is not None and resource_type in ("electricity", "water"):
            try:
                limit_val = float(raw_limit)
                if not math.isfinite(limit_val) or limit_val <= 0 or limit_val > 1_000_000_000:
                    raise UnrealInputError("Are you high?")
                if "monthly_limit" in request.form:
                    std_limit, _, _ = convert_to_canonical(entity.state_code, resource_type, limit_val)
                else:
                    std_limit = limit_val
                if std_limit is None or not math.isfinite(std_limit) or std_limit <= 0:
                    raise UnrealInputError("Are you high?")
                db.set_user_limit(entity_id, resource_type, std_limit)
            except (ValueError, UnrealInputError):
                return redirect(url_for("index", entity_id=entity_id, error="Are you high?"))

        return redirect(url_for("index", entity_id=entity_id))

    @app.get("/chart/<entity_id>/<resource_type>/<chart_kind>.svg")
    def chart_svg(entity_id: str, resource_type: str, chart_kind: str):
        if resource_type not in ("electricity", "water"):
            return Response("Invalid resource type", status=400)
        shared_ref = _resolve_ref_month(db, entity_id, ref_month)
        report = process_resource_bills(db, entity_id, resource_type, ref_month=shared_ref)
        if chart_kind == "history":
            svg = render_12_month_bar_svg(report, theme=theme)
        elif chart_kind == "gauge":
            svg = render_progress_gauge_svg(report, theme=theme)
        else:
            return Response("Invalid chart kind", status=400)
        return _svg_response(svg)

    @app.get("/api/report/<entity_id>")
    def api_report(entity_id: str):
        shared_ref = _resolve_ref_month(db, entity_id, ref_month)
        elec = process_resource_bills(db, entity_id, "electricity", ref_month=shared_ref)
        if elec.status == "error":
            return jsonify({"error": elec.warnings[0] if elec.warnings else "Entity not found"}), 404
        water = process_resource_bills(db, entity_id, "water", ref_month=shared_ref)
        return jsonify({
            "ref_month": elec.bars[-1].billing_month if elec.bars else ref_month,
            "electricity": _report_to_dict(elec),
            "water": _report_to_dict(water),
        })

    return app


if __name__ == "__main__":
    application = create_app()
    application.run(host="127.0.0.1", port=5000, debug=False)
