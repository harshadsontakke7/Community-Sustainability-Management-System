"""Highly customizable, thread-safe Matplotlib SVG renderer for low-end mobile screens."""

from dataclasses import dataclass, field
import io
from typing import Dict, Optional

from matplotlib.backends.backend_svg import FigureCanvasSVG
from matplotlib.figure import Figure
from matplotlib.patches import FancyBboxPatch

from processor import ProcessedResourceReport


@dataclass(frozen=True)
class ChartTheme:
    """Centralized visual design config for Matplotlib charts."""

    fig_width: float = 4.4
    fig_height: float = 2.75
    gauge_height: float = 0.82
    bg_color: str = "#FFFFFF"
    plot_bg_color: str = "#F8FAFC"
    grid_color: str = "#E2E8F0"
    text_color: str = "#0F172A"
    muted_text_color: str = "#64748B"
    history_bar_color: str = "#94A3B8"
    missing_bar_color: str = "#E2E8F0"
    limit_line_color: str = "#DC2626"
    cohort_line_color: str = "#0284C7"
    font_family: str = "DejaVu Sans"
    title_size: float = 10.0
    label_size: float = 8.0
    tick_size: float = 7.5
    status_colors: Dict[str, str] = field(
        default_factory=lambda: {
            "normal": "#16A34A",
            "warning": "#D97706",
            "exceeded": "#DC2626",
            "no_limit": "#2563EB",
            "empty": "#94A3B8",
            "error": "#DC2626",
        }
    )


DEFAULT_THEME = ChartTheme()


def _fig_to_svg(fig: Figure) -> str:
    """Serialize a Matplotlib Figure into a clean SVG string without pyplot global state."""
    FigureCanvasSVG(fig)
    buf = io.StringIO()
    fig.savefig(buf, format="svg", facecolor=fig.get_facecolor())
    svg_text = buf.getvalue()
    buf.close()
    fig.clear()
    return svg_text


def _add_rounded_bar(
    ax,
    x_center: float,
    height: float,
    width: float,
    y_max: float,
    facecolor: str,
    edgecolor: str = "none",
    alpha: float = 1.0,
    hatch: Optional[str] = None,
    zorder: int = 3,
) -> None:
    """Draw a bar with rounded top corners using data-scaled FancyBboxPatch."""
    if height <= 0:
        return
    # Scale rounding radius proportionally to axes data ranges so bars never distort.
    aspect = (y_max / 12.0) * 0.55 if y_max > 0 else 1.0
    rounding = min(width * 0.28, (height / max(aspect, 1e-6)) * 0.45)
    patch = FancyBboxPatch(
        (x_center - width / 2.0, 0.0),
        width,
        height,
        boxstyle=f"round,pad=0,rounding_size={rounding}",
        mutation_aspect=aspect,
        facecolor=facecolor,
        edgecolor=edgecolor,
        linewidth=0.8 if edgecolor != "none" else 0.0,
        alpha=alpha,
        hatch=hatch,
        zorder=zorder,
    )
    ax.add_patch(patch)


def render_12_month_bar_svg(
    report: ProcessedResourceReport,
    theme: ChartTheme = DEFAULT_THEME,
) -> str:
    """Render a customizable 12-month comparison bar chart as a compact mobile SVG."""
    fig = Figure(figsize=(theme.fig_width, theme.fig_height), facecolor=theme.bg_color)
    ax = fig.add_subplot(111, facecolor=theme.plot_bg_color)

    if report.status in ("empty", "error") or not report.bars:
        ax.set_axis_off()
        msg = (
            report.warnings[0]
            if report.warnings
            else f"No {report.resource_type} bills available for this 12-month window."
        )
        ax.text(
            0.5,
            0.52,
            msg,
            ha="center",
            va="center",
            wrap=True,
            fontsize=theme.title_size - 0.5,
            color=theme.muted_text_color,
            fontfamily=theme.font_family,
            transform=ax.transAxes,
        )
        fig.subplots_adjust(left=0.06, right=0.94, top=0.90, bottom=0.10)
        return _fig_to_svg(fig)

    y_max = max(report.y_max, 1.0)
    bar_width = 0.62
    accent_color = theme.status_colors.get(report.status, "#2563EB")

    # Find peak bar index to avoid crowding mobile screens with 12 overlapping labels.
    valid_points = [(idx, b.std_value) for idx, b in enumerate(report.bars) if b.std_value is not None]
    peak_idx = max(valid_points, key=lambda item: item[1])[0] if valid_points else -1

    for idx, bar in enumerate(report.bars):
        if bar.std_value is None:
            # Subtle empty slot baseline for missing backfill months.
            ax.plot(
                [idx - bar_width * 0.4, idx + bar_width * 0.4],
                [y_max * 0.015, y_max * 0.015],
                color=theme.missing_bar_color,
                linewidth=2.2,
                solid_capstyle="round",
                zorder=2,
            )
            continue

        color = accent_color if bar.is_latest else theme.history_bar_color
        alpha = 0.95 if bar.is_latest else (0.68 if bar.is_prorated else 0.85)
        hatch = "//" if bar.is_prorated else None
        edge = theme.bg_color if bar.is_prorated else "none"

        _add_rounded_bar(
            ax,
            x_center=float(idx),
            height=bar.std_value,
            width=bar_width,
            y_max=y_max,
            facecolor=color,
            edgecolor=edge,
            alpha=alpha,
            hatch=hatch,
            zorder=3,
        )

        if bar.is_latest or idx == peak_idx:
            val_text = f"{bar.std_value:.0f}" if bar.std_value >= 100 else f"{bar.std_value:.1f}"
            ax.text(
                idx,
                bar.std_value + y_max * 0.025,
                val_text,
                ha="center",
                va="bottom",
                fontsize=theme.tick_size,
                fontweight="bold" if bar.is_latest else "normal",
                color=accent_color if bar.is_latest else theme.text_color,
                fontfamily=theme.font_family,
                zorder=6,
            )

    # User-set limit reference line.
    if report.monthly_limit_std is not None and report.monthly_limit_std > 0:
        ax.axhline(
            report.monthly_limit_std,
            color=theme.limit_line_color,
            linestyle="--",
            linewidth=1.35,
            zorder=4,
        )
        ax.text(
            11.4,
            report.monthly_limit_std + y_max * 0.018,
            f"Limit {report.monthly_limit_std:g}",
            ha="right",
            va="bottom",
            fontsize=theme.tick_size - 0.5,
            fontweight="bold",
            color=theme.limit_line_color,
            fontfamily=theme.font_family,
            bbox=dict(boxstyle="round,pad=0.18", facecolor=theme.bg_color, edgecolor="none", alpha=0.85),
            zorder=7,
        )

    # All-users cohort average reference line.
    if report.cohort_status == "ok" and report.cohort_avg_std is not None:
        ax.axhline(
            report.cohort_avg_std,
            color=theme.cohort_line_color,
            linestyle=":",
            linewidth=1.45,
            zorder=4,
        )
        ax.text(
            -0.4,
            report.cohort_avg_std + y_max * 0.018,
            f"All-Users Avg {report.cohort_avg_std:g}",
            ha="left",
            va="bottom",
            fontsize=theme.tick_size - 0.5,
            fontweight="bold",
            color=theme.cohort_line_color,
            fontfamily=theme.font_family,
            bbox=dict(boxstyle="round,pad=0.18", facecolor=theme.bg_color, edgecolor="none", alpha=0.85),
            zorder=7,
        )

    ax.set_xlim(-0.65, 11.65)
    ax.set_ylim(0.0, y_max)
    ax.set_xticks(range(len(report.bars)))
    # Alternate/compact month letters so 12 ticks fit cleanly on 360px phones.
    ax.set_xticklabels(
        [b.short_label[0] if idx % 2 == 1 and not b.is_latest else b.short_label for idx, b in enumerate(report.bars)],
        fontsize=theme.tick_size,
        color=theme.muted_text_color,
        fontfamily=theme.font_family,
    )
    ax.tick_params(axis="y", labelsize=theme.tick_size, colors=theme.muted_text_color, length=0)
    ax.tick_params(axis="x", length=0, pad=5)
    ax.yaxis.grid(True, color=theme.grid_color, linewidth=0.7, zorder=1)
    ax.set_axisbelow(True)

    for spine_name in ("top", "right", "left"):
        ax.spines[spine_name].set_visible(False)
    ax.spines["bottom"].set_color(theme.grid_color)
    ax.spines["bottom"].set_linewidth(0.9)

    title_res = "Electricity" if report.resource_type == "electricity" else "Water"
    ax.set_title(
        f"{title_res} — 12-Month Trend ({report.std_unit}/mo)",
        loc="left",
        fontsize=theme.title_size,
        fontweight="bold",
        color=theme.text_color,
        fontfamily=theme.font_family,
        pad=10,
    )

    fig.subplots_adjust(left=0.13, right=0.97, top=0.84, bottom=0.15)
    return _fig_to_svg(fig)


def render_progress_gauge_svg(
    report: ProcessedResourceReport,
    theme: ChartTheme = DEFAULT_THEME,
) -> str:
    """Render a compact horizontal limit-progress bar with cohort average tick."""
    fig = Figure(figsize=(theme.fig_width, theme.gauge_height), facecolor=theme.bg_color)
    ax = fig.add_subplot(111, facecolor=theme.bg_color)
    ax.set_axis_off()

    if report.latest_std_value is None or report.monthly_limit_std is None or report.monthly_limit_std <= 0:
        ax.text(
            0.0,
            0.5,
            "Set a monthly limit to track usage progress.",
            ha="left",
            va="center",
            fontsize=theme.label_size,
            color=theme.muted_text_color,
            fontfamily=theme.font_family,
            transform=ax.transAxes,
        )
        fig.subplots_adjust(left=0.02, right=0.98, top=0.92, bottom=0.08)
        return _fig_to_svg(fig)

    max_scale = max(report.latest_std_value, report.monthly_limit_std, report.cohort_avg_std or 0.0) * 1.12
    accent = theme.status_colors.get(report.status, "#2563EB")

    # Background track
    ax.barh([0.5], [max_scale], height=0.34, color=theme.missing_bar_color, zorder=1)
    # Current usage fill
    ax.barh([0.5], [report.latest_std_value], height=0.34, color=accent, zorder=2)

    # 80% warning tick & 100% limit marker
    warn_x = report.monthly_limit_std * report.warning_ratio
    ax.plot([warn_x, warn_x], [0.28, 0.72], color="#D97706", linewidth=1.2, linestyle=":", zorder=3)
    ax.plot(
        [report.monthly_limit_std, report.monthly_limit_std],
        [0.24, 0.76],
        color=theme.limit_line_color,
        linewidth=1.8,
        zorder=4,
    )

    if report.cohort_status == "ok" and report.cohort_avg_std is not None:
        ax.scatter(
            [report.cohort_avg_std],
            [0.84],
            marker="v",
            s=36,
            color=theme.cohort_line_color,
            zorder=5,
        )

    ax.set_xlim(0.0, max_scale)
    ax.set_ylim(0.05, 1.0)
    pct_label = f"{report.limit_usage_pct:.0f}% of limit" if report.limit_usage_pct is not None else ""
    ax.text(
        0.0,
        0.08,
        f"{report.latest_std_value:g} / {report.monthly_limit_std:g} {report.std_unit}",
        fontsize=theme.label_size,
        fontweight="bold",
        color=theme.text_color,
        fontfamily=theme.font_family,
    )
    ax.text(
        max_scale,
        0.08,
        pct_label,
        ha="right",
        fontsize=theme.label_size,
        fontweight="bold",
        color=accent,
        fontfamily=theme.font_family,
    )

    fig.subplots_adjust(left=0.02, right=0.98, top=0.95, bottom=0.05)
    return _fig_to_svg(fig)
