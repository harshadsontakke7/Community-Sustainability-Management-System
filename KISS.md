---
name: kiss-module-design
description: >-
  Use when designing or building modular components, processors, plotters, or
  feature packages where simplicity, clear boundaries with a host app, and
  minimal boilerplate are required.
---

# KISS Module Skill (Keep It Simple, Stupid)

Build focused, composable components—not the whole computer.

## Core Principles

1. **Be a Component, Not the Host App**
   - Accept clean, pre-formatted inputs from the host app via one small adapter/interface (for example, `db_adapter.py`).
   - Do **not** build unrequested ingestion pipelines (PDF parsers, scraping, complex UI forms) or generate host-owned identifiers (ID numbers, serials, UUIDs).
   - Emit **indicating signals** (`status`, `signal_code`, `warnings`, JSON payloads) and let the host app render its own UI indicators.

2. **Flat `if`-Branching Over Clever Abstractions**
   - Group rules explicitly by simple membership lists (`if state in ["TN", "KL"]:`) rather than inventing multi-variable math formulas or deep inheritance trees.
   - Keep rules deterministic and readable at a glance.
   - Use a targeted `try / except` boundary only for truly invalid/unreal values (for example, `NaN`, `Inf`, non-numeric inputs) instead of over-defending against problems the host app already prevents.

3. **One Feature, One Folder**
   - Keep each feature self-contained in its own package (`resource_monitoring/`, `sustainability_challenges/`, `latveria_control/`) with its own processor, plotter, templates, and static data.
   - Share only thin cross-cutting glue (`db_adapter.py`, `app.py`) at the root.

4. **Persist Static Catalogs in JSON**
   - Store static or editable lists (events, predefined point/tier rules, state presets) in plain `.json` files rather than hardcoding them in Python modules.
   - Keep output artifacts (like ID cards) as clean, deterministic JSON.

5. **Lightweight, Thread-Safe Output**
   - For Matplotlib in web backends, use the object-oriented API (`Figure` + `FigureCanvasSVG`)—never global `pyplot` state.
   - Output compact, gzip-ready SVG and minimal HTML/CSS with zero heavy client-side JS frameworks so low-end phones stay fast.

## Checklist Before Finishing Any Module

- [ ] Can the module's public entry function be called in 3–5 lines with plain dicts or a thin adapter?
- [ ] Are there any unrequested ID generators, extra dependencies, or over-engineered edge-case layers?
- [ ] Are static lists/rules stored in JSON or simple flat Python mappings?
- [ ] Do all processors/plotters recompute cleanly when underlying DB records are corrected?
- [ ] Did a quick smoke check (`python -B`) pass without leaving `__pycache__` or stray test files behind?
