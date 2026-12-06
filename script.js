(() => {
    "use strict";

    // =========================================================================
    // CONSTANTS & GAME CONFIGURATION
    // =========================================================================
    const LOGICAL_WIDTH = 1080;
    const LOGICAL_HEIGHT = 640;
    const PHASE_COUNT = 20;
    const PHASE_STEP_DURATION = 0.42; // 8.4s per full 20-phase harmonic cycle

    const GAME_STATE = Object.freeze({
        MENU: "MENU",
        PLAYING: "PLAYING",
        PAUSED: "PAUSED",
        LEVEL_CLEAR: "LEVEL_CLEAR",
        GAME_OVER: "GAME_OVER",
        VICTORY: "VICTORY"
    });
    const BEST_TIMES_KEY = "granary_collimator_best_times_v1";

    const PHASES_CATALOG = [
        { id: 1, name: "Stage Shell & DOM", band: "CYAN", detail: "Single-screen HTML5 stage and HUD layout" },
        { id: 2, name: "Granary Theme", band: "CYAN", detail: "Terraced elevator steel, brass & wheat palette" },
        { id: 3, name: "Loop & State Core", band: "CYAN", detail: "Fixed-step animation loop and state machine" },
        { id: 4, name: "Terrace Architecture", band: "CYAN", detail: "Corrugated silo chutes and structural terraces" },
        { id: 5, name: "Elevator Atmosphere", band: "CYAN", detail: "Ambient grain dust motes and warm depth lighting" },
        { id: 6, name: "Collimator Jaws", band: "CYAN", detail: "Movable silo-chute rails, angle & jaw width" },
        { id: 7, name: "Ray Optics Solver", band: "CYAN", detail: "Beam narrowing into parallel collimated rays" },
        { id: 8, name: "Particle Stream", band: "CYAN", detail: "Animated luminous grain particles along rays" },
        { id: 9, name: "Target Apertures", band: "AMBER", detail: "Precision aperture alignment and lock-in charge" },
        { id: 10, name: "20-Phase Harmonic", band: "AMBER", detail: "Red, amber, and cyan barrier phase scheduler" },
        { id: 11, name: "Auger Hoppers", band: "AMBER", detail: "Clogged auger obstacles and jam collision physics" },
        { id: 12, name: "Level 1 Tutorial", band: "AMBER", detail: "Controlled alignment before auger cycling" },
        { id: 13, name: "Level 2 Relay", band: "AMBER", detail: "Cycling barriers and static hopper avoidance" },
        { id: 14, name: "Moving Augers", band: "RED", detail: "Oscillating auger hoppers along terrace tracks" },
        { id: 15, name: "Level 3 Finale", band: "RED", detail: "Multi-barrier out-of-phase auger gauntlet" },
        { id: 16, name: "Procedural Audio", band: "RED", detail: "Web Audio collimator, barrier & jam SFX" },
        { id: 17, name: "Telemetry HUD", band: "RED", detail: "Live alignment, phase dial and integrity meters" },
        { id: 18, name: "Input & Restart", band: "RED", detail: "Keyboard/mouse drag, dock sliders and instant R" },
        { id: 19, name: "Visual Polish", band: "RED", detail: "Patterned barriers, sparks and feedback shake" },
        { id: 20, name: "Final Calibration", band: "RED", detail: "Documentation, level balance and verification" }
    ];

    // =========================================================================
    // DOM REFERENCES
    // =========================================================================
    const canvas = document.getElementById("game-canvas");
    const ctx = canvas.getContext("2d");

    const dom = {
        levelName: document.getElementById("hud-level-name"),
        phaseColor: document.getElementById("hud-phase-color"),
        phaseNum: document.getElementById("hud-phase-num"),
        phaseStrip: document.getElementById("hud-phase-strip"),
        alignBar: document.getElementById("hud-align-bar"),
        alignPct: document.getElementById("hud-align-pct"),
        lockBar: document.getElementById("hud-lock-bar"),
        lockPct: document.getElementById("hud-lock-pct"),
        integrityBar: document.getElementById("hud-integrity-bar"),
        integrityPct: document.getElementById("hud-integrity-pct"),
        timer: document.getElementById("hud-timer"),
        best: document.getElementById("hud-best"),
        levelBtns: Array.from(document.querySelectorAll(".lvl-btn")),
        btnPhases: document.getElementById("btn-phases"),
        btnMute: document.getElementById("btn-mute"),
        btnLogin: document.getElementById("btn-login"),
        btnRestart: document.getElementById("btn-restart"),
        chutePills: document.getElementById("chute-pills"),
        sliderSlit: document.getElementById("slider-slit"),
        sliderAngle: document.getElementById("slider-angle"),
        sliderPos: document.getElementById("slider-pos"),
        valSlit: document.getElementById("val-slit"),
        valAngle: document.getElementById("val-angle"),
        valPos: document.getElementById("val-pos"),
        overlayScreen: document.getElementById("overlay-screen"),
        overlayTag: document.getElementById("overlay-tag"),
        overlayTitle: document.getElementById("overlay-title"),
        overlayDesc: document.getElementById("overlay-desc"),
        overlayStats: document.getElementById("overlay-stats"),
        overlayPrimary: document.getElementById("overlay-primary"),
        overlaySecondary: document.getElementById("overlay-secondary"),
        phasesModal: document.getElementById("phases-modal"),
        phaseModalGrid: document.getElementById("phase-modal-grid"),
        btnClosePhases: document.getElementById("btn-close-phases")
    };

    // =========================================================================
    // MATH & GEOMETRY UTILITIES
    // =========================================================================
    function clamp(val, min, max) {
        return Math.max(min, Math.min(max, val));
    }

    function degToRad(deg) {
        return (deg * Math.PI) / 180;
    }

    function radToDeg(rad) {
        return (rad * 180) / Math.PI;
    }

    // =========================================================================
    // RUNTIME STATE
    // =========================================================================
    const state = {
        mode: GAME_STATE.MENU,
        levelIndex: 0,
        elapsed: 0,
        levelTime: 0,
        phaseTimer: 0,
        harmonicPhase: 1, // 1..20
        integrity: 100,
        alignmentPct: 0,
        apertureLock: 0,
        selectedChute: 0,
        muted: false,
        shakeTime: 0,
        shakeMagnitude: 0,
        keys: new Set(),
        pointer: {
            x: 0,
            y: 0,
            down: false,
            dragMode: null, // "pos" | "angle" | "slit"
            chuteIndex: -1
        },
        level: null,
        rays: [],
        sparks: [],
        dustMotes: []
    };

    // =========================================================================
    // TERRACED ELEVATOR ARCHITECTURE & ATMOSPHERE (Phases 4-5)
    // =========================================================================
    function initDustMotes() {
        state.dustMotes = [];
        for (let i = 0; i < 42; i++) {
            state.dustMotes.push({
                x: Math.random() * LOGICAL_WIDTH,
                y: Math.random() * LOGICAL_HEIGHT,
                r: 0.9 + Math.random() * 1.9,
                vx: 5 + Math.random() * 11,
                vy: -3 + Math.random() * 6,
                alpha: 0.14 + Math.random() * 0.25
            });
        }
    }

    function updateDustMotes(dt) {
        for (const mote of state.dustMotes) {
            mote.x += mote.vx * dt;
            mote.y += mote.vy * dt;
            if (mote.x > LOGICAL_WIDTH + 10) mote.x = -10;
            if (mote.y < -10) mote.y = LOGICAL_HEIGHT + 10;
            if (mote.y > LOGICAL_HEIGHT + 10) mote.y = -10;
        }
    }

    function drawTerracedElevatorBackdrop() {
        const bgGrad = ctx.createLinearGradient(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        bgGrad.addColorStop(0, "#131b24");
        bgGrad.addColorStop(0.55, "#111820");
        bgGrad.addColorStop(1, "#0b1016");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

        // Subtle engineering blueprint grid
        ctx.strokeStyle = "rgba(74, 102, 130, 0.11)";
        ctx.lineWidth = 1;
        for (let x = 0; x <= LOGICAL_WIDTH; x += 40) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, LOGICAL_HEIGHT);
            ctx.stroke();
        }
        for (let y = 0; y <= LOGICAL_HEIGHT; y += 40) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(LOGICAL_WIDTH, y);
            ctx.stroke();
        }

        // Terraced grain elevator silo silhouettes & stepped deck tiers
        const terraces = [
            { x: 0, y: 500, w: 360, h: 140 },
            { x: 340, y: 530, w: 380, h: 110 },
            { x: 700, y: 555, w: 380, h: 85 }
        ];
        for (const t of terraces) {
            const tGrad = ctx.createLinearGradient(0, t.y, 0, LOGICAL_HEIGHT);
            tGrad.addColorStop(0, "#1c2633");
            tGrad.addColorStop(1, "#0d131a");
            ctx.fillStyle = tGrad;
            ctx.fillRect(t.x, t.y, t.w, t.h);
            ctx.strokeStyle = "#314154";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(t.x, t.y);
            ctx.lineTo(t.x + t.w, t.y);
            ctx.stroke();
        }

        // Overhead terraced gantry beams & silo drum silhouettes
        const silos = [
            { x: 42, w: 68, top: 24, bottom: 500 },
            { x: 122, w: 54, top: 52, bottom: 500 },
            { x: 960, w: 76, top: 30, bottom: 555 }
        ];
        for (const s of silos) {
            const sGrad = ctx.createLinearGradient(s.x, 0, s.x + s.w, 0);
            sGrad.addColorStop(0, "rgba(32, 43, 56, 0.55)");
            sGrad.addColorStop(0.45, "rgba(56, 72, 92, 0.35)");
            sGrad.addColorStop(1, "rgba(20, 27, 36, 0.65)");
            ctx.fillStyle = sGrad;
            ctx.fillRect(s.x, s.top, s.w, s.bottom - s.top);

            // Corrugation ribs
            ctx.strokeStyle = "rgba(130, 155, 180, 0.08)";
            ctx.lineWidth = 1;
            for (let ry = s.top + 16; ry < s.bottom; ry += 18) {
                ctx.beginPath();
                ctx.moveTo(s.x + 2, ry);
                ctx.lineTo(s.x + s.w - 2, ry);
                ctx.stroke();
            }
        }

        // Warm overhead wheat-amber light shaft
        const glow = ctx.createRadialGradient(130, 120, 20, 240, 260, 520);
        glow.addColorStop(0, "rgba(231, 180, 72, 0.10)");
        glow.addColorStop(1, "rgba(231, 180, 72, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

        // Ambient floating grain dust motes
        for (const mote of state.dustMotes) {
            ctx.fillStyle = `rgba(242, 205, 124, ${mote.alpha})`;
            ctx.beginPath();
            ctx.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // =========================================================================
    // SILO-CHUTE COLLIMATORS & DIRECT MANIPULATION (Phase 6)
    // =========================================================================
    const COLLIMATOR_MIN_SLIT = 16;
    const COLLIMATOR_MAX_SLIT = 84;
    const COLLIMATOR_FUNNEL = 108;

    function createCollimator(cfg) {
        return {
            id: cfg.id,
            x: cfg.x,
            y: cfg.y,
            minY: cfg.minY,
            maxY: cfg.maxY,
            angle: degToRad(cfg.angleDeg || 0),
            slitWidth: cfg.slitWidth || 68,
            hitCount: 0,
            collimatedRatio: 0
        };
    }

    function getCollimatorHandles(chute) {
        const cosA = Math.cos(chute.angle);
        const sinA = Math.sin(chute.angle);
        const nx = -sinA;
        const ny = cosA;
        const jawOffset = chute.slitWidth * 0.5 + 10;
        return {
            aimX: chute.x + cosA * 48,
            aimY: chute.y + sinA * 48,
            topJawX: chute.x + nx * jawOffset,
            topJawY: chute.y + ny * jawOffset,
            botJawX: chute.x - nx * jawOffset,
            botJawY: chute.y - ny * jawOffset
        };
    }

    function pickCollimatorControl(px, py) {
        if (!state.level) return null;
        for (let i = state.level.collimators.length - 1; i >= 0; i--) {
            const c = state.level.collimators[i];
            const h = getCollimatorHandles(c);
            if (Math.hypot(px - h.aimX, py - h.aimY) <= 16) {
                return { index: i, mode: "angle" };
            }
            if (
                Math.hypot(px - h.topJawX, py - h.topJawY) <= 15 ||
                Math.hypot(px - h.botJawX, py - h.botJawY) <= 15
            ) {
                return { index: i, mode: "slit" };
            }
            if (Math.hypot(px - c.x, py - c.y) <= 36) {
                return { index: i, mode: "pos" };
            }
        }
        return null;
    }

    function applyCollimatorDrag(px, py) {
        if (!state.level || state.pointer.chuteIndex < 0) return;
        const chute = state.level.collimators[state.pointer.chuteIndex];
        if (!chute) return;

        if (state.pointer.dragMode === "pos") {
            chute.y = clamp(py, chute.minY, chute.maxY);
        } else if (state.pointer.dragMode === "angle") {
            const dx = Math.max(18, px - chute.x);
            const dy = py - chute.y;
            chute.angle = clamp(Math.atan2(dy, dx), degToRad(-35), degToRad(35));
        } else if (state.pointer.dragMode === "slit") {
            const nx = -Math.sin(chute.angle);
            const ny = Math.cos(chute.angle);
            const proj = Math.abs((px - chute.x) * nx + (py - chute.y) * ny);
            chute.slitWidth = clamp(Math.round((proj - 10) * 2), COLLIMATOR_MIN_SLIT, COLLIMATOR_MAX_SLIT);
        }
    }

    function updateSelectedChuteFromKeys(dt) {
        if (!state.level || state.level.collimators.length === 0) return;
        const chute = state.level.collimators[state.selectedChute];
        if (!chute) return;

        const moveSpeed = 165;
        const rotSpeed = degToRad(42);
        const slitSpeed = 52;

        if (state.keys.has("KeyW") || state.keys.has("ArrowUp")) {
            chute.y = clamp(chute.y - moveSpeed * dt, chute.minY, chute.maxY);
        }
        if (state.keys.has("KeyS") || state.keys.has("ArrowDown")) {
            chute.y = clamp(chute.y + moveSpeed * dt, chute.minY, chute.maxY);
        }
        if (state.keys.has("KeyA") || state.keys.has("ArrowLeft")) {
            chute.angle = clamp(chute.angle - rotSpeed * dt, degToRad(-35), degToRad(35));
        }
        if (state.keys.has("KeyD") || state.keys.has("ArrowRight")) {
            chute.angle = clamp(chute.angle + rotSpeed * dt, degToRad(-35), degToRad(35));
        }
        if (state.keys.has("KeyQ") || state.keys.has("BracketLeft")) {
            chute.slitWidth = clamp(chute.slitWidth - slitSpeed * dt, COLLIMATOR_MIN_SLIT, COLLIMATOR_MAX_SLIT);
        }
        if (state.keys.has("KeyE") || state.keys.has("BracketRight")) {
            chute.slitWidth = clamp(chute.slitWidth + slitSpeed * dt, COLLIMATOR_MIN_SLIT, COLLIMATOR_MAX_SLIT);
        }
    }

    function drawCollimator(chute, isSelected) {
        // Vertical terrace guide rail
        ctx.save();
        ctx.strokeStyle = isSelected ? "rgba(46, 230, 214, 0.45)" : "rgba(125, 148, 173, 0.24)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(chute.x, chute.minY - 22);
        ctx.lineTo(chute.x, chute.maxY + 22);
        ctx.stroke();

        // Rail end stops
        ctx.fillStyle = "#394a5c";
        ctx.fillRect(chute.x - 8, chute.minY - 24, 16, 6);
        ctx.fillRect(chute.x - 8, chute.maxY + 18, 16, 6);

        // Chute housing rotated by chute.angle
        ctx.translate(chute.x, chute.y);
        ctx.rotate(chute.angle);

        const halfFunnel = COLLIMATOR_FUNNEL * 0.5;
        const halfSlit = chute.slitWidth * 0.5;
        const isTight = chute.slitWidth <= 28;

        // Selection halo
        if (isSelected) {
            ctx.strokeStyle = "rgba(46, 230, 214, 0.5)";
            ctx.lineWidth = 2;
            ctx.strokeRect(-26, -halfFunnel - 6, 54, COLLIMATOR_FUNNEL + 12);
        }

        // Outer intake funnel flanks
        ctx.fillStyle = "#24303e";
        ctx.strokeStyle = isSelected ? "#2ee6d6" : "#5d748d";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-22, -halfFunnel);
        ctx.lineTo(8, -halfSlit);
        ctx.lineTo(8, -halfFunnel);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-22, halfFunnel);
        ctx.lineTo(8, halfSlit);
        ctx.lineTo(8, halfFunnel);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Sliding brass collimator jaws
        const jawH = Math.max(12, halfFunnel - halfSlit);
        ctx.fillStyle = isTight ? "#2ee6d6" : "#d99b38";
        ctx.fillRect(-4, -halfSlit - jawH, 22, jawH);
        ctx.fillRect(-4, halfSlit, 22, jawH);

        // Jaw inner lips
        ctx.fillStyle = "#0e141b";
        ctx.fillRect(2, -halfSlit - 3, 14, 3);
        ctx.fillRect(2, halfSlit, 14, 3);

        // Aim guide nozzle rod & handle
        if (isSelected) {
            ctx.save();
            ctx.setLineDash([5, 7]);
            ctx.strokeStyle = "rgba(46, 230, 214, 0.32)";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(48, 0);
            ctx.lineTo(360, 0);
            ctx.stroke();
            ctx.restore();
        }

        ctx.strokeStyle = isTight ? "rgba(46, 230, 214, 0.75)" : "rgba(231, 180, 72, 0.65)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(48, 0);
        ctx.stroke();

        ctx.fillStyle = isSelected ? "#2ee6d6" : "#e7b448";
        ctx.beginPath();
        ctx.arc(48, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();

        // Jaw grip dots
        ctx.fillStyle = "#fff1c9";
        ctx.beginPath();
        ctx.arc(7, -halfSlit - 10, 4, 0, Math.PI * 2);
        ctx.arc(7, halfSlit + 10, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Label badge
        ctx.save();
        ctx.font = "700 11px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = isSelected ? "#2ee6d6" : "#9db0c4";
        ctx.fillText(`${chute.id} · ${Math.round(chute.slitWidth)}px`, chute.x, chute.y - COLLIMATOR_FUNNEL * 0.5 - 12);
        ctx.restore();
    }

    // =========================================================================
    // PARALLEL-RAY OPTICAL SOLVER & PARTICLE STREAM (Phases 7-8)
    // =========================================================================
    const RAY_COUNT = 11;

    function normalizeAngle(a) {
        while (a > Math.PI) a -= Math.PI * 2;
        while (a < -Math.PI) a += Math.PI * 2;
        return a;
    }

    function intersectRaySegment(ox, oy, dx, dy, ax, ay, bx, by) {
        const sx = bx - ax;
        const sy = by - ay;
        const denom = dx * sy - dy * sx;
        if (Math.abs(denom) < 1e-6) return null;
        const qpx = ax - ox;
        const qpy = ay - oy;
        const t = (qpx * sy - qpy * sx) / denom;
        const u = (qpx * dy - qpy * dx) / denom;
        if (t > 1.0 && u >= 0 && u <= 1) {
            return { t, u, x: ox + dx * t, y: oy + dy * t };
        }
        return null;
    }

    function intersectRayCircle(ox, oy, dx, dy, cx, cy, r) {
        const fx = ox - cx;
        const fy = oy - cy;
        const b = 2 * (fx * dx + fy * dy);
        const c = fx * fx + fy * fy - r * r;
        const disc = b * b - 4 * c;
        if (disc < 0) return null;
        const sqrtD = Math.sqrt(disc);
        const t1 = (-b - sqrtD) / 2;
        const t2 = (-b + sqrtD) / 2;
        const t = t1 > 1.0 ? t1 : t2 > 1.0 ? t2 : -1;
        if (t <= 1.0) return null;
        return { t, x: ox + dx * t, y: oy + dy * t };
    }

    function intersectRayBounds(ox, oy, dx, dy) {
        let bestT = 2000;
        if (dx > 1e-5) bestT = Math.min(bestT, (LOGICAL_WIDTH - ox) / dx);
        else if (dx < -1e-5) bestT = Math.min(bestT, (0 - ox) / dx);
        if (dy > 1e-5) bestT = Math.min(bestT, (LOGICAL_HEIGHT - oy) / dy);
        else if (dy < -1e-5) bestT = Math.min(bestT, (0 - oy) / dy);
        bestT = Math.max(2, bestT);
        return { t: bestT, x: ox + dx * bestT, y: oy + dy * bestT };
    }

    function traceAllRays() {
        state.rays = [];
        if (!state.level) return;

        const em = state.level.emitter;
        const baseAngle = degToRad(em.angleDeg);
        const spread = degToRad(em.spreadDeg);

        for (const c of state.level.collimators) {
            c.hitCount = 0;
        }

        let targetHits = 0;
        let parallelScoreSum = 0;
        let activeHopperHits = 0;
        let standbyHopperHits = 0;

        for (let i = 0; i < RAY_COUNT; i++) {
            const norm = RAY_COUNT === 1 ? 0 : (i / (RAY_COUNT - 1)) * 2 - 1;
            const emNx = -Math.sin(baseAngle);
            const emNy = Math.cos(baseAngle);

            let ox = em.x + emNx * norm * (em.sourceWidth * 0.5);
            let oy = em.y + emNy * norm * (em.sourceWidth * 0.5);
            let angle = baseAngle + norm * spread;
            let collimated = false;
            let lastCollimator = -1;
            let lastBarrier = -1;

            const segments = [];
            let hitTarget = false;
            let jammed = false;

            for (let step = 0; step < 9; step++) {
                const dx = Math.cos(angle);
                const dy = Math.sin(angle);

                let nearest = { kind: "bounds", ...intersectRayBounds(ox, oy, dx, dy) };

                // Check silo-chute collimators
                state.level.collimators.forEach((c, idx) => {
                    if (idx === lastCollimator) return;
                    const nx = -Math.sin(c.angle);
                    const ny = Math.cos(c.angle);
                    const half = COLLIMATOR_FUNNEL * 0.5;
                    const hit = intersectRaySegment(
                        ox, oy, dx, dy,
                        c.x - nx * half, c.y - ny * half,
                        c.x + nx * half, c.y + ny * half
                    );
                    if (hit && hit.t < nearest.t) {
                        nearest = { kind: "collimator", index: idx, chute: c, ...hit };
                    }
                });

                // Check phase barriers (hook for Phase 10)
                if (state.level.barriers) {
                    state.level.barriers.forEach((b, idx) => {
                        if (idx === lastBarrier) return;
                        const hit = intersectRaySegment(
                            ox, oy, dx, dy,
                            b.x, b.y - b.height * 0.5,
                            b.x, b.y + b.height * 0.5
                        );
                        if (hit && hit.t < nearest.t) {
                            nearest = { kind: "barrier", index: idx, barrier: b, ...hit };
                        }
                    });
                }

                // Check clogged auger hoppers (hook for Phase 11)
                if (state.level.hoppers) {
                    state.level.hoppers.forEach((h) => {
                        const hit = intersectRayCircle(ox, oy, dx, dy, h.x, h.y, h.r);
                        if (hit && hit.t < nearest.t) {
                            nearest = { kind: "hopper", hopper: h, ...hit };
                        }
                    });
                }

                // Check target aperture receiver (hook for Phase 9)
                if (state.level.target) {
                    const tgt = state.level.target;
                    const hit = intersectRaySegment(
                        ox, oy, dx, dy,
                        tgt.x, tgt.y - tgt.height * 0.5,
                        tgt.x, tgt.y + tgt.height * 0.5
                    );
                    if (hit && hit.t < nearest.t) {
                        nearest = { kind: "target", target: tgt, ...hit };
                    }
                }

                segments.push({
                    x1: ox,
                    y1: oy,
                    x2: nearest.x,
                    y2: nearest.y,
                    collimated
                });

                if (nearest.kind === "collimator") {
                    const c = nearest.chute;
                    c.hitCount++;
                    lastCollimator = nearest.index;
                    const ratio = (nearest.u - 0.5) * 2; // -1..+1
                    const divFactor = clamp(
                        (c.slitWidth - COLLIMATOR_MIN_SLIT) / (COLLIMATOR_MAX_SLIT - COLLIMATOR_MIN_SLIT),
                        0,
                        1
                    );
                    const nx = -Math.sin(c.angle);
                    const ny = Math.cos(c.angle);
                    const exitOffset = ratio * (c.slitWidth * 0.5);
                    const relAngle = normalizeAngle(angle - c.angle);

                    ox = c.x + nx * exitOffset + Math.cos(c.angle) * 14;
                    oy = c.y + ny * exitOffset + Math.sin(c.angle) * 14;
                    angle = c.angle + relAngle * (0.04 + 0.58 * divFactor) + ratio * degToRad(8 * divFactor);
                    collimated = c.slitWidth <= 30;
                } else if (nearest.kind === "barrier") {
                    const b = nearest.barrier;
                    lastBarrier = nearest.index;
                    const phaseInfo = typeof getBarrierPhaseState === "function" ? getBarrierPhaseState(b) : { mode: "CYAN" };
                    const localOffset = Math.abs(nearest.y - b.y);
                    const passable =
                        phaseInfo.mode === "CYAN" ||
                        (phaseInfo.mode === "AMBER" && localOffset <= 15);
                    if (passable) {
                        ox = nearest.x + dx * 2;
                        oy = nearest.y + dy * 2;
                    } else {
                        break;
                    }
                } else if (nearest.kind === "hopper") {
                    jammed = true;
                    if (nearest.hopper.standby) {
                        standbyHopperHits++;
                    } else {
                        activeHopperHits++;
                    }
                    if (Math.random() < 0.25 && typeof spawnSpark === "function") {
                        spawnSpark(nearest.x, nearest.y, nearest.hopper.standby ? "#ffb830" : "#ff4d5a");
                    }
                    break;
                } else if (nearest.kind === "target") {
                    hitTarget = true;
                    targetHits++;
                    const angDiff = Math.abs(normalizeAngle(angle - degToRad(nearest.target.idealAngleDeg || 0)));
                    const rayFocus = clamp(1 - angDiff / degToRad(16), 0, 1) * (collimated ? 1 : 0.6);
                    parallelScoreSum += rayFocus;
                    break;
                } else {
                    break;
                }
            }

            state.rays.push({ segments, hitTarget, jammed, index: i });
        }

        const rawAlign = (parallelScoreSum / RAY_COUNT) * 100;
        state.alignmentPct = Math.round(clamp(rawAlign, 0, 100));
        state.lastRayStats = {
            targetHits,
            activeHopperHits,
            standbyHopperHits
        };
    }

    function drawEmitter(em) {
        ctx.save();
        ctx.translate(em.x, em.y);
        ctx.rotate(degToRad(em.angleDeg));

        // Silo emitter drum
        ctx.fillStyle = "#263342";
        ctx.strokeStyle = "#d99b38";
        ctx.lineWidth = 2.5;
        ctx.fillRect(-38, -36, 42, 72);
        ctx.strokeRect(-38, -36, 42, 72);

        // Glowing wheat-energy core
        const coreGrad = ctx.createLinearGradient(-10, 0, 12, 0);
        coreGrad.addColorStop(0, "#ffb830");
        coreGrad.addColorStop(1, "#ffe596");
        ctx.fillStyle = coreGrad;
        ctx.fillRect(-6, -24, 12, 48);

        ctx.restore();

        ctx.save();
        ctx.font = "700 10px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#e7b448";
        ctx.fillText("SILO EMITTER", em.x - 10, em.y - 46);
        ctx.restore();
    }

    function drawParticleRays() {
        for (const ray of state.rays) {
            for (const seg of ray.segments) {
                const beamColor = ray.jammed
                    ? "rgba(255, 77, 90, 0.72)"
                    : seg.collimated
                        ? "rgba(46, 230, 214, 0.78)"
                        : "rgba(255, 192, 66, 0.56)";

                // Outer glow
                ctx.strokeStyle = beamColor;
                ctx.lineWidth = seg.collimated ? 3.2 : 2.2;
                ctx.beginPath();
                ctx.moveTo(seg.x1, seg.y1);
                ctx.lineTo(seg.x2, seg.y2);
                ctx.stroke();

                // Crisp inner core
                ctx.strokeStyle = seg.collimated ? "rgba(218, 255, 250, 0.85)" : "rgba(255, 240, 194, 0.65)";
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(seg.x1, seg.y1);
                ctx.lineTo(seg.x2, seg.y2);
                ctx.stroke();

                // Streaming grain particles along ray
                const segLen = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
                if (segLen > 12) {
                    const ux = (seg.x2 - seg.x1) / segLen;
                    const uy = (seg.y2 - seg.y1) / segLen;
                    const spacing = 44;
                    const offset = (state.elapsed * 210 + ray.index * 17) % spacing;
                    ctx.fillStyle = ray.jammed ? "#ff7b85" : seg.collimated ? "#aafff6" : "#ffe6a3";
                    for (let d = offset; d < segLen; d += spacing) {
                        ctx.beginPath();
                        ctx.arc(seg.x1 + ux * d, seg.y1 + uy * d, seg.collimated ? 2.1 : 1.7, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }
        }
    }

    // =========================================================================
    // TARGET APERTURE RECEIVER & LOCK-IN SCORING (Phase 9)
    // =========================================================================
    function updateTargetLock(dt) {
        if (!state.level || !state.level.target) return;
        const stats = state.lastRayStats || { targetHits: 0, activeHopperHits: 0 };
        const threshold = state.level.alignThreshold || 75;
        const isAligned = state.alignmentPct >= threshold && stats.activeHopperHits === 0;

        if (isAligned) {
            state.apertureLock = clamp(state.apertureLock + 58 * dt, 0, 100);
            if (Math.random() < 0.35) {
                spawnSpark(
                    state.level.target.x + 2,
                    state.level.target.y + (Math.random() - 0.5) * state.level.target.height * 0.7,
                    "#2ee6d6"
                );
            }
        } else {
            state.apertureLock = clamp(state.apertureLock - 14 * dt, 0, 100);
        }

        if (state.apertureLock >= 100) {
            if (typeof handleLevelComplete === "function") {
                handleLevelComplete();
            }
        }
    }

    function drawTargetAperture(tgt) {
        const halfH = tgt.height * 0.5;
        const lockedRatio = state.apertureLock / 100;
        const isCharging = state.alignmentPct >= (state.level.alignThreshold || 75) &&
            (!state.lastRayStats || state.lastRayStats.activeHopperHits === 0);

        ctx.save();
        // Receiver bulkhead
        ctx.fillStyle = "#1d2733";
        ctx.strokeStyle = isCharging ? "#2ee6d6" : "#5c728a";
        ctx.lineWidth = 2.5;
        ctx.fillRect(tgt.x, tgt.y - halfH - 22, 46, tgt.height + 44);
        ctx.strokeRect(tgt.x, tgt.y - halfH - 22, 46, tgt.height + 44);

        // Inner aperture slot
        ctx.fillStyle = isCharging ? "rgba(46, 230, 214, 0.25)" : "rgba(15, 21, 28, 0.9)";
        ctx.fillRect(tgt.x - 4, tgt.y - halfH, 16, tgt.height);
        ctx.strokeStyle = isCharging ? "#2ee6d6" : "#e7b448";
        ctx.lineWidth = 2;
        ctx.strokeRect(tgt.x - 4, tgt.y - halfH, 16, tgt.height);

        // Lock-in circular progress gauge
        const gaugeX = tgt.x + 26;
        const gaugeY = tgt.y;
        ctx.strokeStyle = "#263342";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(gaugeX, gaugeY, 15, 0, Math.PI * 2);
        ctx.stroke();

        if (lockedRatio > 0) {
            ctx.strokeStyle = lockedRatio > 0.75 ? "#2ee6d6" : "#ffb830";
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(gaugeX, gaugeY, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lockedRatio);
            ctx.stroke();
        }

        ctx.font = "700 10px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = isCharging ? "#2ee6d6" : "#e7b448";
        ctx.fillText("TARGET APERTURE", tgt.x + 18, tgt.y - halfH - 30);
        ctx.fillStyle = "#eef3f7";
        ctx.fillText(`${Math.round(state.apertureLock)}%`, gaugeX, gaugeY + 3.5);
        ctx.restore();
    }

    // =========================================================================
    // 20-PHASE HARMONIC BARRIERS (Phase 10)
    // =========================================================================
    function getPhaseBand(phaseNumber) {
        if (phaseNumber <= 8) return "CYAN";
        if (phaseNumber <= 13) return "AMBER";
        return "RED";
    }

    function getBarrierPhaseState(barrier) {
        const offset = barrier.phaseOffset || 0;
        const localPhase = ((state.harmonicPhase - 1 + offset) % PHASE_COUNT) + 1;
        const mode = getPhaseBand(localPhase);
        return { localPhase, mode };
    }

    function drawPhaseBarrier(barrier) {
        const { localPhase, mode } = getBarrierPhaseState(barrier);
        const halfH = barrier.height * 0.5;
        const colorMap = {
            CYAN: "#2ee6d6",
            AMBER: "#ffb830",
            RED: "#ff4d5a"
        };
        const col = colorMap[mode];

        ctx.save();
        // Barrier frame posts
        ctx.fillStyle = "#1f2935";
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.fillRect(barrier.x - 9, barrier.y - halfH - 12, 18, 12);
        ctx.strokeRect(barrier.x - 9, barrier.y - halfH - 12, 18, 12);
        ctx.fillRect(barrier.x - 9, barrier.y + halfH, 18, 12);
        ctx.strokeRect(barrier.x - 9, barrier.y + halfH, 18, 12);

        if (mode === "CYAN") {
            ctx.setLineDash([6, 6]);
            ctx.strokeStyle = "rgba(46, 230, 214, 0.48)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(barrier.x, barrier.y - halfH);
            ctx.lineTo(barrier.x, barrier.y + halfH);
            ctx.stroke();
            ctx.setLineDash([]);
        } else if (mode === "AMBER") {
            const slitHalf = 15;
            ctx.fillStyle = "rgba(255, 184, 48, 0.75)";
            ctx.fillRect(barrier.x - 4, barrier.y - halfH, 8, halfH - slitHalf);
            ctx.fillRect(barrier.x - 4, barrier.y + slitHalf, 8, halfH - slitHalf);
            ctx.strokeStyle = "#ffe29a";
            ctx.lineWidth = 1.5;
            ctx.strokeRect(barrier.x - 5, barrier.y - slitHalf, 10, slitHalf * 2);
        } else {
            ctx.fillStyle = "rgba(255, 77, 90, 0.72)";
            ctx.fillRect(barrier.x - 5, barrier.y - halfH, 10, barrier.height);
            ctx.strokeStyle = "#ff9ea5";
            ctx.lineWidth = 1.5;
            for (let y = barrier.y - halfH + 8; y < barrier.y + halfH - 4; y += 14) {
                ctx.beginPath();
                ctx.moveTo(barrier.x - 5, y);
                ctx.lineTo(barrier.x + 5, y + 7);
                ctx.stroke();
            }
        }

        const label = mode === "CYAN" ? "OPEN" : mode === "AMBER" ? "NARROW" : "SEALED";
        const glyph = mode === "CYAN" ? "○" : mode === "AMBER" ? "||" : "×";
        ctx.font = "700 10px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = col;
        ctx.fillText(`P${String(localPhase).padStart(2, "0")} · ${glyph} ${label}`, barrier.x, barrier.y - halfH - 18);
        ctx.restore();
    }

    // =========================================================================
    // CLOGGED AUGER HOPPERS & JAM COLLISION PHYSICS (Phase 11)
    // =========================================================================
    function spawnSpark(x, y, color) {
        if (state.sparks.length > 90) return;
        const ang = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 110;
        state.sparks.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0.35 + Math.random() * 0.25,
            maxLife: 0.6,
            color
        });
    }

    function updateSparks(dt) {
        for (let i = state.sparks.length - 1; i >= 0; i--) {
            const s = state.sparks[i];
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.vx *= 0.94;
            s.vy *= 0.94;
            s.life -= dt;
            if (s.life <= 0) {
                state.sparks.splice(i, 1);
            }
        }
    }

    function drawSparks() {
        for (const s of state.sparks) {
            const alpha = clamp(s.life / s.maxLife, 0, 1);
            ctx.fillStyle = s.color;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(s.x, s.y, 2.2, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    function updateHoppersAndIntegrity(dt) {
        if (!state.level || !state.level.hoppers) return;
        for (const h of state.level.hoppers) {
            if (h.moveAmp && h.moveSpeed) {
                const phase = h.movePhase || 0;
                h.y = h.baseY + Math.sin(state.levelTime * h.moveSpeed + phase) * h.moveAmp;
            }
        }

        const stats = state.lastRayStats || { activeHopperHits: 0, standbyHopperHits: 0 };
        if (stats.activeHopperHits > 0) {
            const drain = (8 + stats.activeHopperHits * 3.8) * dt;
            state.integrity = clamp(state.integrity - drain, 0, 100);
            state.shakeTime = 0.09;
            state.shakeMagnitude = 3.2;
            audioEngine.playJamBuzz();
            if (state.integrity <= 0 && typeof handleGameOver === "function") {
                handleGameOver();
            }
        } else {
            state.integrity = clamp(state.integrity + 5 * dt, 0, 100);
        }
    }

    function drawAugerHopper(h) {
        ctx.save();
        // If moving hopper, draw its vertical patrol track
        if (h.moveAmp) {
            ctx.strokeStyle = "rgba(255, 77, 90, 0.25)";
            ctx.setLineDash([4, 5]);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(h.x, h.baseY - h.moveAmp);
            ctx.lineTo(h.x, h.baseY + h.moveAmp);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        ctx.translate(h.x, h.y);

        // Outer rusted hopper casing
        const ringColor = h.standby ? "#9e7a34" : "#ff4d5a";
        ctx.fillStyle = "#1d1a1c";
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Rotating clogged auger screw blades
        ctx.save();
        const spin = h.standby ? state.elapsed * 0.4 : state.elapsed * 3.1;
        ctx.rotate(spin);
        ctx.strokeStyle = h.standby ? "#c89d4c" : "#d46a4e";
        ctx.lineWidth = 4;
        for (let k = 0; k < 3; k++) {
            const a = (k * Math.PI * 2) / 3;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * (h.r - 6), Math.sin(a) * (h.r - 6));
            ctx.stroke();
        }
        ctx.restore();

        // Jammed wheat grain cluster center
        ctx.fillStyle = h.standby ? "#b38c3e" : "#78312a";
        ctx.beginPath();
        ctx.arc(0, 0, h.r * 0.36, 0, Math.PI * 2);
        ctx.fill();

        // Warning tag
        ctx.font = "700 9px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = h.standby ? "#ffd57a" : "#ff8b94";
        ctx.fillText(h.standby ? "STANDBY AUGER" : "CLOGGED AUGER", 0, h.r + 14);
        ctx.restore();
    }

    // =========================================================================
    // LEVEL DEFINITIONS & LOADER (Phases 12-15)
    // =========================================================================
    const LEVEL_DEFINITIONS = [
        {
            id: 1,
            name: "LEVEL 1/3 · TERRACED INTAKE (TUTORIAL)",
            shortTitle: "Terraced Intake",
            brief: "Master silo-chute narrowing and parallel alignment before clogged auger hoppers begin cycling.",
            hint: "Drag C1 & C2 to Y=320, straighten Angle to 0°, and narrow Slit Width below 30px to clear standby augers.",
            alignThreshold: 72,
            emitter: { x: 92, y: 320, angleDeg: 0, spreadDeg: 6, sourceWidth: 32 },
            collimators: [
                { id: "C1", x: 330, y: 215, minY: 165, maxY: 475, angleDeg: 10, slitWidth: 74 },
                { id: "C2", x: 650, y: 420, minY: 165, maxY: 475, angleDeg: -10, slitWidth: 70 }
            ],
            barriers: [],
            hoppers: [
                { x: 495, y: 225, baseY: 225, r: 32, standby: true },
                { x: 495, y: 415, baseY: 415, r: 32, standby: true },
                { x: 820, y: 235, baseY: 235, r: 30, standby: true },
                { x: 820, y: 405, baseY: 405, r: 30, standby: true }
            ],
            target: { x: 970, y: 320, height: 48, idealAngleDeg: 0 }
        },
        {
            id: 2,
            name: "LEVEL 2/3 · CHUTE PHASE RELAY",
            shortTitle: "Chute Phase Relay",
            brief: "Steer narrowed parallel rays across cycling Red, Amber, and Cyan barriers while avoiding active auger hoppers.",
            hint: "Narrow C1 & C2 below 26px to thread Amber slits, angle C1 down (+14°) through Barrier A, and level C2 into the target.",
            alignThreshold: 76,
            emitter: { x: 88, y: 195, angleDeg: 8, spreadDeg: 7, sourceWidth: 32 },
            collimators: [
                { id: "C1", x: 280, y: 315, minY: 145, maxY: 365, angleDeg: -10, slitWidth: 78 },
                { id: "C2", x: 650, y: 400, minY: 235, maxY: 430, angleDeg: 14, slitWidth: 74 }
            ],
            barriers: [
                { x: 465, y: 268, height: 150, phaseOffset: 0 },
                { x: 820, y: 314, height: 148, phaseOffset: 2 }
            ],
            hoppers: [
                { x: 465, y: 132, baseY: 132, r: 30, standby: false },
                { x: 465, y: 400, baseY: 400, r: 30, standby: false },
                { x: 650, y: 185, baseY: 185, r: 30, standby: false },
                { x: 650, y: 472, baseY: 472, r: 30, standby: false }
            ],
            target: { x: 970, y: 314, height: 42, idealAngleDeg: 0 }
        },
        {
            id: 3,
            name: "LEVEL 3/3 · HIGH-PRESSURE FINALE",
            shortTitle: "High-Pressure Finale",
            brief: "Combine 3 silo-chute collimators with oscillating clogged auger hoppers and out-of-phase Red/Amber/Cyan barriers.",
            hint: "Thread C1 (-18°) & C2 (-21°) with slit <= 24px between oscillating augers, then level C3 into the upper aperture.",
            alignThreshold: 78,
            emitter: { x: 85, y: 425, angleDeg: -10, spreadDeg: 8, sourceWidth: 34 },
            collimators: [
                { id: "C1", x: 250, y: 310, minY: 255, maxY: 465, angleDeg: 10, slitWidth: 80 },
                { id: "C2", x: 595, y: 205, minY: 165, maxY: 385, angleDeg: 12, slitWidth: 76 },
                { id: "C3", x: 875, y: 275, minY: 135, maxY: 310, angleDeg: -14, slitWidth: 70 }
            ],
            barriers: [
                { x: 490, y: 318, height: 150, phaseOffset: 0 },
                { x: 805, y: 203, height: 144, phaseOffset: 3 }
            ],
            hoppers: [
                { x: 390, y: 230, baseY: 230, moveAmp: 52, moveSpeed: 1.6, movePhase: 0, r: 28, standby: false },
                { x: 390, y: 470, baseY: 470, moveAmp: 52, moveSpeed: 1.6, movePhase: Math.PI, r: 28, standby: false },
                { x: 720, y: 120, baseY: 120, moveAmp: 32, moveSpeed: 1.5, movePhase: 0.4, r: 26, standby: false },
                { x: 720, y: 345, baseY: 345, moveAmp: 50, moveSpeed: 1.85, movePhase: 1.1, r: 28, standby: false }
            ],
            target: { x: 975, y: 180, height: 38, idealAngleDeg: 0 }
        }
    ];

    function loadLevel(index) {
        const safeIndex = clamp(index, 0, LEVEL_DEFINITIONS.length - 1);
        const def = LEVEL_DEFINITIONS[safeIndex];
        state.levelIndex = safeIndex;
        state.levelTime = 0;
        state.phaseTimer = 0;
        state.harmonicPhase = 1;
        state.integrity = 100;
        state.alignmentPct = 0;
        state.apertureLock = 0;
        state.selectedChute = 0;
        state.sparks = [];

        state.level = {
            ...def,
            emitter: { ...def.emitter },
            collimators: def.collimators.map(createCollimator),
            barriers: def.barriers.map((b) => ({ ...b })),
            hoppers: def.hoppers.map((h) => ({ ...h })),
            target: { ...def.target }
        };

        if (typeof rebuildChutePills === "function") {
            rebuildChutePills();
        }
        traceAllRays();
    }

    function drawLevelBanner() {
        if (!state.level) return;
        ctx.save();
        ctx.fillStyle = "rgba(15, 22, 30, 0.82)";
        ctx.strokeStyle = "rgba(231, 180, 72, 0.35)";
        ctx.lineWidth = 1;
        ctx.fillRect(20, 14, 740, 30);
        ctx.strokeRect(20, 14, 740, 30);

        ctx.font = "600 12px Segoe UI, sans-serif";
        ctx.fillStyle = "#e7d9b8";
        ctx.textAlign = "left";
        ctx.fillText(state.level.hint, 32, 33);

        // Live tutorial/jam status pill on top right of playfield
        const stats = state.lastRayStats || { standbyHopperHits: 0, activeHopperHits: 0 };
        if (stats.activeHopperHits > 0) {
            ctx.fillStyle = "rgba(255, 77, 90, 0.9)";
            ctx.fillRect(776, 14, 284, 30);
            ctx.fillStyle = "#ffffff";
            ctx.font = "700 12px Segoe UI, sans-serif";
            ctx.fillText("WARNING: AUGER JAM DRAINING INTEGRITY!", 790, 33);
        } else if (stats.standbyHopperHits > 0) {
            ctx.fillStyle = "rgba(255, 184, 48, 0.9)";
            ctx.fillRect(776, 14, 284, 30);
            ctx.fillStyle = "#10161d";
            ctx.font = "700 12px Segoe UI, sans-serif";
            ctx.fillText("STANDBY AUGER HIT — NARROW SLIT TO CLEAR", 788, 33);
        }
        ctx.restore();
    }

    // =========================================================================
    // PROCEDURAL WEB AUDIO SYNTHESIZER (Phase 16)
    // =========================================================================
    const audioEngine = {
        ctx: null,
        lastJamAt: 0,
        lastClickAt: 0,
        ensureContext() {
            if (state.muted) return null;
            if (!this.ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) {
                    this.ctx = new AudioCtx();
                }
            }
            if (this.ctx && this.ctx.state === "suspended") {
                this.ctx.resume().catch(() => {});
            }
            return this.ctx;
        },
        playTone(freq, duration, type = "sine", gainPeak = 0.08, slideTo = null) {
            const ac = this.ensureContext();
            if (!ac) return;
            const now = ac.currentTime;
            const osc = ac.createOscillator();
            const gain = ac.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            if (slideTo) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
            }
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
            osc.connect(gain);
            gain.connect(ac.destination);
            osc.start(now);
            osc.stop(now + duration + 0.02);
        },
        playClick() {
            const now = performance.now();
            if (now - this.lastClickAt < 75) return;
            this.lastClickAt = now;
            this.playTone(540, 0.045, "triangle", 0.045, 360);
        },
        playPhaseChime(band) {
            if (band === "CYAN") this.playTone(660, 0.14, "sine", 0.06, 780);
            else if (band === "AMBER") this.playTone(440, 0.12, "triangle", 0.05);
            else this.playTone(220, 0.14, "sawtooth", 0.035, 175);
        },
        playJamBuzz() {
            const now = performance.now();
            if (now - this.lastJamAt < 240) return;
            this.lastJamAt = now;
            this.playTone(130, 0.14, "sawtooth", 0.06, 85);
        },
        playLevelClear() {
            [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
                setTimeout(() => this.playTone(freq, 0.22, "triangle", 0.08), idx * 90);
            });
        },
        playGameOver() {
            [320, 240, 165].forEach((freq, idx) => {
                setTimeout(() => this.playTone(freq, 0.24, "sawtooth", 0.06), idx * 110);
            });
        }
    };

    // =========================================================================
    // HUD TELEMETRY, OVERLAYS & INTERACTION FLOW (Phases 17-18)
    // =========================================================================
    function buildPhaseStripAndModal() {
        dom.phaseStrip.innerHTML = "";
        for (let p = 1; p <= PHASE_COUNT; p++) {
            const pip = document.createElement("span");
            const band = getPhaseBand(p);
            pip.className = "phase-pip";
            pip.style.background = band === "CYAN" ? "#2ee6d6" : band === "AMBER" ? "#ffb830" : "#ff4d5a";
            pip.style.color = pip.style.background;
            pip.dataset.phase = String(p);
            dom.phaseStrip.appendChild(pip);
        }

        dom.phaseModalGrid.innerHTML = "";
        for (const item of PHASES_CATALOG) {
            const cell = document.createElement("div");
            cell.className = "phase-cell";
            cell.innerHTML = `<strong>Phase ${String(item.id).padStart(2, "0")} · ${item.name}</strong><span>${item.detail}</span>`;
            dom.phaseModalGrid.appendChild(cell);
        }
    }

    function rebuildChutePills() {
        if (!state.level) return;
        dom.chutePills.innerHTML = "";
        state.level.collimators.forEach((c, idx) => {
            const btn = document.createElement("button");
            btn.className = `chute-pill${idx === state.selectedChute ? " active" : ""}`;
            btn.textContent = c.id;
            btn.addEventListener("click", () => {
                state.selectedChute = idx;
                audioEngine.playClick();
                syncDockFromChute();
            });
            dom.chutePills.appendChild(btn);
        });
        syncDockFromChute();
    }

    function syncDockFromChute() {
        if (!state.level) return;
        const pills = dom.chutePills.querySelectorAll(".chute-pill");
        pills.forEach((p, idx) => p.classList.toggle("active", idx === state.selectedChute));

        const chute = state.level.collimators[state.selectedChute];
        if (!chute) return;

        const slitRounded = Math.round(chute.slitWidth);
        const angleRounded = Math.round(radToDeg(chute.angle));
        const posPct = Math.round(((chute.y - chute.minY) / Math.max(1, chute.maxY - chute.minY)) * 100);

        if (document.activeElement !== dom.sliderSlit) {
            dom.sliderSlit.value = String(slitRounded);
        }
        if (document.activeElement !== dom.sliderAngle) {
            dom.sliderAngle.value = String(angleRounded);
        }
        if (document.activeElement !== dom.sliderPos) {
            dom.sliderPos.value = String(posPct);
        }

        dom.valSlit.textContent = `${slitRounded} px`;
        dom.valAngle.textContent = `${angleRounded}°`;
        dom.valPos.textContent = `${posPct}%`;
    }

    function updateHudTelemetry() {
        if (!state.level) return;
        dom.levelName.textContent = state.level.name;

        const band = getPhaseBand(state.harmonicPhase);
        dom.phaseColor.textContent = band;
        dom.phaseColor.className = `phase-pill phase-${band.toLowerCase()}`;
        dom.phaseNum.textContent = `${String(state.harmonicPhase).padStart(2, "0")} / 20`;

        const pips = dom.phaseStrip.children;
        for (let i = 0; i < pips.length; i++) {
            pips[i].classList.toggle("active", i + 1 === state.harmonicPhase);
        }

        dom.alignBar.style.width = `${state.alignmentPct}%`;
        dom.alignPct.textContent = `${state.alignmentPct}%`;

        const lockRounded = Math.round(state.apertureLock);
        dom.lockBar.style.width = `${lockRounded}%`;
        dom.lockPct.textContent = `${lockRounded}%`;

        const intRounded = Math.round(state.integrity);
        dom.integrityBar.style.width = `${intRounded}%`;
        dom.integrityBar.classList.toggle("low", intRounded < 40);
        dom.integrityPct.textContent = `${intRounded}%`;

        dom.timer.textContent = `${state.levelTime.toFixed(1)}s`;
        const bestMap = loadBestTimes();
        const bestVal = bestMap[state.levelIndex];
        dom.best.textContent = bestVal ? `BEST ${bestVal.toFixed(1)}s` : "BEST --";

        dom.levelBtns.forEach((btn, idx) => {
            btn.classList.toggle("active", idx === state.levelIndex);
        });

        syncDockFromChute();
    }

    function loadBestTimes() {
        try {
            const raw = localStorage.getItem(BEST_TIMES_KEY);
            return raw ? JSON.parse(raw) : {};
        } catch {
            return {};
        }
    }

    function saveBestTime(levelIndex, seconds) {
        try {
            const map = loadBestTimes();
            if (!map[levelIndex] || seconds < map[levelIndex]) {
                map[levelIndex] = Number(seconds.toFixed(1));
                localStorage.setItem(BEST_TIMES_KEY, JSON.stringify(map));
            }
        } catch {
            // Ignore storage errors in private contexts
        }
    }

    function showOverlay(mode) {
        state.mode = mode;
        dom.overlayScreen.classList.remove("hidden");
        dom.overlaySecondary.classList.add("hidden");
        dom.overlayStats.innerHTML = "";

        if (mode === GAME_STATE.MENU) {
            dom.overlayTag.textContent = "TERRACED GRAIN ELEVATOR · 3 LEVELS · 20 PHASES";
            dom.overlayTitle.textContent = "GRANARY COLLIMATOR";
            dom.overlayDesc.textContent =
                "Narrow diverging particle beams through silo-chute collimator arrays and align parallel rays into target apertures as color-coded barriers cycle through Red, Amber, and Cyan phases.";
            dom.overlayStats.innerHTML = `
                <div class="stat-chip">SLIT WIDTH<strong>Q / E or Drag Jaws</strong></div>
                <div class="stat-chip">ANGLE &amp; HEIGHT<strong>WASD or Drag Hub</strong></div>
                <div class="stat-chip">SWITCH / RESET<strong>Tab · R Instant</strong></div>
            `;
            dom.overlayPrimary.textContent = "Start Level 1";
        } else if (mode === GAME_STATE.LEVEL_CLEAR) {
            const lvlNum = state.levelIndex + 1;
            dom.overlayTag.textContent = `STAGE ${lvlNum} CALIBRATED`;
            dom.overlayTitle.textContent = `${state.level.shortTitle.toUpperCase()} CLEAR!`;
            dom.overlayDesc.textContent = "Parallel grain-ray collimation locked cleanly into the target aperture.";
            dom.overlayStats.innerHTML = `
                <div class="stat-chip">TIME<strong>${state.levelTime.toFixed(1)}s</strong></div>
                <div class="stat-chip">SILO INTEGRITY<strong>${Math.round(state.integrity)}%</strong></div>
                <div class="stat-chip">ALIGNMENT<strong>${state.alignmentPct}%</strong></div>
            `;
            dom.overlayPrimary.textContent = `Advance to Level ${lvlNum + 1}`;
            dom.overlaySecondary.textContent = "Replay Level";
            dom.overlaySecondary.classList.remove("hidden");
        } else if (mode === GAME_STATE.VICTORY) {
            dom.overlayTag.textContent = "ALL 3 TERRACED ELEVATORS COMPLETE";
            dom.overlayTitle.textContent = "COLLIMATOR MASTERED!";
            dom.overlayDesc.textContent =
                "Every terraced silo array is synchronized across all 20 harmonic phases with zero auger overload.";
            dom.overlayStats.innerHTML = `
                <div class="stat-chip">FINAL TIME<strong>${state.levelTime.toFixed(1)}s</strong></div>
                <div class="stat-chip">INTEGRITY<strong>${Math.round(state.integrity)}%</strong></div>
                <div class="stat-chip">LEVELS<strong>3 / 3 CLEAR</strong></div>
            `;
            dom.overlayPrimary.textContent = "Play Again (Level 1)";
        } else if (mode === GAME_STATE.GAME_OVER) {
            dom.overlayTag.textContent = "AUGER JAM OVERLOAD";
            dom.overlayTitle.textContent = "SILO INTEGRITY LOST";
            dom.overlayDesc.textContent =
                "Particle rays struck clogged auger hoppers for too long. Narrow your collimator slit and steer clear of spinning augers.";
            dom.overlayStats.innerHTML = `
                <div class="stat-chip">LEVEL<strong>${state.levelIndex + 1} / 3</strong></div>
                <div class="stat-chip">LOCK REACHED<strong>${Math.round(state.apertureLock)}%</strong></div>
            `;
            dom.overlayPrimary.textContent = "Instant Retry (R)";
        }
    }

    function startLevel(index) {
        loadLevel(index);
        state.mode = GAME_STATE.PLAYING;
        dom.overlayScreen.classList.add("hidden");
        updateHudTelemetry();
    }

    function handleLevelComplete() {
        if (state.mode !== GAME_STATE.PLAYING) return;
        saveBestTime(state.levelIndex, state.levelTime);
        audioEngine.playLevelClear();
        if (state.levelIndex < LEVEL_DEFINITIONS.length - 1) {
            showOverlay(GAME_STATE.LEVEL_CLEAR);
        } else {
            showOverlay(GAME_STATE.VICTORY);
        }
    }

    function handleGameOver() {
        if (state.mode !== GAME_STATE.PLAYING) return;
        audioEngine.playGameOver();
        showOverlay(GAME_STATE.GAME_OVER);
    }

    function bindUiEvents() {
        dom.sliderSlit.addEventListener("input", () => {
            if (!state.level) return;
            const chute = state.level.collimators[state.selectedChute];
            if (!chute) return;
            chute.slitWidth = Number(dom.sliderSlit.value);
            audioEngine.playClick();
            syncDockFromChute();
        });

        dom.sliderAngle.addEventListener("input", () => {
            if (!state.level) return;
            const chute = state.level.collimators[state.selectedChute];
            if (!chute) return;
            chute.angle = degToRad(Number(dom.sliderAngle.value));
            syncDockFromChute();
        });

        dom.sliderPos.addEventListener("input", () => {
            if (!state.level) return;
            const chute = state.level.collimators[state.selectedChute];
            if (!chute) return;
            const pct = Number(dom.sliderPos.value) / 100;
            chute.y = chute.minY + pct * (chute.maxY - chute.minY);
            syncDockFromChute();
        });

        dom.levelBtns.forEach((btn, idx) => {
            btn.addEventListener("click", () => {
                audioEngine.playClick();
                startLevel(idx);
            });
        });

        dom.btnRestart.addEventListener("click", () => {
            audioEngine.playClick();
            startLevel(state.levelIndex);
        });

        dom.btnMute.addEventListener("click", () => {
            state.muted = !state.muted;
            dom.btnMute.textContent = state.muted ? "SFX: OFF" : "SFX: ON";
        });

        dom.btnPhases.addEventListener("click", () => {
            dom.phasesModal.classList.remove("hidden");
        });

        dom.btnClosePhases.addEventListener("click", () => {
            dom.phasesModal.classList.add("hidden");
        });

        dom.overlayPrimary.addEventListener("click", () => {
            audioEngine.playClick();
            if (state.mode === GAME_STATE.MENU || state.mode === GAME_STATE.VICTORY) {
                startLevel(0);
            } else if (state.mode === GAME_STATE.LEVEL_CLEAR) {
                startLevel(state.levelIndex + 1);
            } else {
                startLevel(state.levelIndex);
            }
        });

        dom.overlaySecondary.addEventListener("click", () => {
            audioEngine.playClick();
            startLevel(state.levelIndex);
        });
    }

    // =========================================================================
    // INPUT & LOOP BOOTSTRAP
    // =========================================================================
    function toCanvasCoords(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: ((clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
            y: ((clientY - rect.top) / rect.height) * LOGICAL_HEIGHT
        };
    }

    function bindBaseEvents() {
        window.addEventListener("keydown", (e) => {
            state.keys.add(e.code);
            if (e.code === "Escape" && !dom.phasesModal.classList.contains("hidden")) {
                dom.phasesModal.classList.add("hidden");
            } else if (e.code === "Enter" && state.mode !== GAME_STATE.PLAYING && state.mode !== GAME_STATE.PAUSED) {
                e.preventDefault();
                dom.overlayPrimary.click();
            } else if (e.code === "KeyR") {
                e.preventDefault();
                startLevel(state.levelIndex);
            } else if (e.code === "KeyM") {
                state.muted = !state.muted;
                dom.btnMute.textContent = state.muted ? "SFX: OFF" : "SFX: ON";
            } else if (e.code === "KeyP" || (e.code === "Space" && (state.mode === GAME_STATE.PLAYING || state.mode === GAME_STATE.PAUSED))) {
                e.preventDefault();
                state.mode = state.mode === GAME_STATE.PLAYING ? GAME_STATE.PAUSED : GAME_STATE.PLAYING;
                audioEngine.playClick();
            } else if (e.code === "Tab" && state.level) {
                e.preventDefault();
                state.selectedChute = (state.selectedChute + 1) % state.level.collimators.length;
                audioEngine.playClick();
                syncDockFromChute();
            } else if (e.code === "Digit1" || e.code === "Digit2" || e.code === "Digit3") {
                const idx = Number(e.code.replace("Digit", "")) - 1;
                if (state.level && idx < state.level.collimators.length) {
                    state.selectedChute = idx;
                    audioEngine.playClick();
                    syncDockFromChute();
                }
            }
        });
        window.addEventListener("keyup", (e) => {
            state.keys.delete(e.code);
        });
        canvas.addEventListener("pointerdown", (e) => {
            const pt = toCanvasCoords(e.clientX, e.clientY);
            state.pointer.x = pt.x;
            state.pointer.y = pt.y;
            state.pointer.down = true;
            if (state.mode === GAME_STATE.PLAYING) {
                const picked = pickCollimatorControl(pt.x, pt.y);
                if (picked) {
                    state.selectedChute = picked.index;
                    state.pointer.chuteIndex = picked.index;
                    state.pointer.dragMode = picked.mode;
                }
            }
        });
        window.addEventListener("pointermove", (e) => {
            const pt = toCanvasCoords(e.clientX, e.clientY);
            state.pointer.x = pt.x;
            state.pointer.y = pt.y;
            if (state.pointer.down && state.mode === GAME_STATE.PLAYING) {
                applyCollimatorDrag(pt.x, pt.y);
            } else if (state.mode === GAME_STATE.PLAYING) {
                const hover = pickCollimatorControl(pt.x, pt.y);
                canvas.style.cursor = hover ? "pointer" : "default";
            }
        });
        canvas.addEventListener("wheel", (e) => {
            if (state.mode !== GAME_STATE.PLAYING || !state.level) return;
            e.preventDefault();
            const chute = state.level.collimators[state.selectedChute];
            if (!chute) return;
            const delta = e.deltaY > 0 ? 4 : -4;
            chute.slitWidth = clamp(chute.slitWidth + delta, COLLIMATOR_MIN_SLIT, COLLIMATOR_MAX_SLIT);
        }, { passive: false });
        window.addEventListener("pointerup", () => {
            state.pointer.down = false;
            state.pointer.dragMode = null;
            state.pointer.chuteIndex = -1;
        });
    }

    function update(dt) {
        state.elapsed += dt;
        updateDustMotes(dt);
        updateSparks(dt);
        if (state.shakeTime > 0) {
            state.shakeTime = Math.max(0, state.shakeTime - dt);
        }
        if (state.mode !== GAME_STATE.PLAYING) {
            return;
        }
        state.levelTime += dt;
        state.phaseTimer += dt;
        if (state.phaseTimer >= PHASE_STEP_DURATION) {
            state.phaseTimer -= PHASE_STEP_DURATION;
            const prevBand = getPhaseBand(state.harmonicPhase);
            state.harmonicPhase = (state.harmonicPhase % PHASE_COUNT) + 1;
            const nextBand = getPhaseBand(state.harmonicPhase);
            if (prevBand !== nextBand && state.level.barriers && state.level.barriers.length > 0) {
                audioEngine.playPhaseChime(nextBand);
            }
        }
        updateSelectedChuteFromKeys(dt);
        updateHoppersAndIntegrity(dt);
        traceAllRays();
        updateTargetLock(dt);
        updateHudTelemetry();
    }

    function render() {
        ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        ctx.save();
        if (state.shakeTime > 0) {
            const dx = (Math.random() - 0.5) * state.shakeMagnitude * 2;
            const dy = (Math.random() - 0.5) * state.shakeMagnitude * 2;
            ctx.translate(dx, dy);
        }
        drawTerracedElevatorBackdrop();
        if (state.level) {
            drawParticleRays();
            if (state.level.barriers) {
                state.level.barriers.forEach(drawPhaseBarrier);
            }
            if (state.level.hoppers) {
                state.level.hoppers.forEach(drawAugerHopper);
            }
            drawEmitter(state.level.emitter);
            if (state.level.target) {
                drawTargetAperture(state.level.target);
            }
            state.level.collimators.forEach((chute, idx) => {
                drawCollimator(chute, idx === state.selectedChute);
            });
            drawSparks();
            drawLevelBanner();
        }
        if (state.mode === GAME_STATE.PAUSED) {
            ctx.fillStyle = "rgba(10, 15, 22, 0.58)";
            ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
            ctx.font = "800 28px Segoe UI, sans-serif";
            ctx.textAlign = "center";
            ctx.fillStyle = "#e7b448";
            ctx.fillText("PAUSED — PRESS P OR SPACE TO RESUME", LOGICAL_WIDTH * 0.5, LOGICAL_HEIGHT * 0.5);
        }
        ctx.restore();
    }

    let lastTimestamp = 0;
    function gameLoop(timestamp) {
        if (!lastTimestamp) {
            lastTimestamp = timestamp;
        }
        const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
        lastTimestamp = timestamp;
        update(dt);
        render();
        requestAnimationFrame(gameLoop);
    }

    function syncOperatorBadge() {
        if (!dom.btnLogin) return;
        try {
            const raw = localStorage.getItem("granary_collimator_operator_v1") ||
                sessionStorage.getItem("granary_collimator_operator_v1");
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (parsed && parsed.operator) {
                const shortName = parsed.operator.split("@")[0].slice(0, 14);
                dom.btnLogin.textContent = shortName;
                dom.btnLogin.title = `Signed in as ${parsed.operator} (Click to switch)`;
            }
        } catch {
            // Ignore storage errors
        }
    }

    function init() {
        buildPhaseStripAndModal();
        syncOperatorBadge();
        initDustMotes();
        bindBaseEvents();
        bindUiEvents();
        loadLevel(0);
        updateHudTelemetry();
        showOverlay(GAME_STATE.MENU);
        requestAnimationFrame(gameLoop);
    }

    init();
})();
