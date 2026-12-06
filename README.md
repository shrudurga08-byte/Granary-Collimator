# Granary Collimator

A single-screen 2D HTML5 Canvas puzzle game set inside terraced grain elevators. Narrow diverging particle beams through silo-chute collimator arrays and align parallel rays into target apertures while color-coded barriers cycle through Red, Amber, and Cyan phases and clogged auger hoppers guard the chutes.

## Core Mechanics

- **Silo-Chute Collimators (`C1`, `C2`, `C3`)**: Slide chutes vertically along terrace rails, tilt deflection angles, and narrow brass collimator jaws (`16px`–`84px`) to compress diverging grain-energy rays into tight parallel beams.
- **20-Phase Harmonic Cycle**: Barriers step through 20 harmonic phases (`01/20`–`20/20`):
  - **Phases 01–08 (`CYAN · OPEN`)**: Full flow channel open.
  - **Phases 09–13 (`AMBER · NARROW`)**: Narrow central slit (`30px`) passes tightly collimated beams only.
  - **Phases 14–20 (`RED · SEALED`)**: Barrier sealed; particle rays pause cleanly.
- **Clogged Auger Hoppers**: Spinning jammed auger hazards. Grazing or hitting active clogged augers drains **Silo Integrity**; reaching `0%` triggers an Auger Jam Overload game over.

## 3 Playable Levels

1. **Level 1 — Terraced Intake (Tutorial)**: Master collimator rail positioning, jaw narrowing, and parallel ray alignment while standby auger hoppers mark the corridor before barrier cycling begins.
2. **Level 2 — Chute Phase Relay**: Thread narrowed parallel rays across cycling Red/Amber/Cyan phase barriers while steering clear of active clogged auger hoppers.
3. **Level 3 — High-Pressure Finale**: Combine three terraced silo-chute collimators with oscillating moving clogged auger hoppers and out-of-phase cycling barriers.

## Controls

- **Mouse Drag**:
  - Drag the **collimator hub** to slide up/down its vertical terrace rail.
  - Drag the **nozzle handle** to rotate the chute deflection angle (`-35°` to `+35°`).
  - Drag the **jaw grips** (or scroll **Mouse Wheel**) to narrow/widen the collimator slit.
- **Keyboard**:
  - `W` / `S` or `↑` / `↓`: Move active collimator along rail
  - `A` / `D` or `←` / `→`: Adjust chute angle
  - `Q` / `E` or `[` / `]`: Narrow / widen collimator slit
  - `Tab` or `1` / `2` / `3`: Switch active collimator chute
  - `P` or `Space`: Pause / Resume operations
  - `Enter` / `Escape`: Confirm active overlay / close 20-Phase Matrix modal
  - `R`: Instant restart current level
  - `M`: Toggle Web Audio SFX
- **Dock Sliders & Telemetry**: Precision sliders for Slit Width, Chute Angle, and Rail Height, plus live **Run Timer** and per-level **Best Time** tracking (`localStorage`), barrier phase glyphs (`○`, `||`, `×`), and active collimator trajectory sightline.

## 20-Phase Engineering Roadmap (15 Commits)

| Commit | Phases Covered | Summary |
| --- | --- | --- |
| 1 | Phases 1–2 | Semantic HTML5 stage shell, HUD layout, and terraced granary CSS theme |
| 2 | Phase 3 | Fixed-step animation loop, state machine, and input bootstrap |
| 3 | Phases 4–5 | Terraced elevator silos, blueprint grid, lighting, and grain dust motes |
| 4 | Phase 6 | Silo-chute collimator entities, terrace rails, and jaw narrowing |
| 5 | Phases 7–8 | Parallel-ray optical solver and animated grain particle stream |
| 6 | Phase 9 | Precision target aperture receiver and lock-in charge gauge |
| 7 | Phase 10 | 20-Phase Harmonic Cycle scheduler and Red/Amber/Cyan barriers |
| 8 | Phase 11 | Clogged auger hoppers, spiral rendering, sparks, and jam physics |
| 9 | Phase 12 | Level 1 — Controlled Tutorial Room and level loader |
| 10 | Phase 13 | Level 2 — Chute Phase Relay with cycling barriers and active augers |
| 11 | Phases 14–15 | Level 3 — High-Pressure Finale with oscillating moving auger hoppers |
| 12 | Phase 16 | Procedural Web Audio synthesizer for clicks, phase chimes, and jams |
| 13 | Phases 17–18 | Live HUD telemetry, dock sliders, overlays, and instant `R` restart |
| 14 | Phase 19 | Target lock sparks, hover cursors, and live jam warning banners |
| 15 | Phase 20 | Ray spread calibration, slider focus polish, and README documentation |
| 16 | Post-Release | Run timer HUD, per-level best-time persistence, and `P`/`Space` pause |
| 17 | Post-Release | Colorblind phase barrier glyphs (`○`, `\|\|`, `×`) and aim trajectory sightline |
| 18 | Post-Release | Documentation update for telemetry, pause flow, and accessibility features |
| 19 | Post-Release | Keyboard `Enter` overlay confirm and `Escape` modal close shortcuts |
