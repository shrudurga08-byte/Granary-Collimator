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
        LEVEL_CLEAR: "LEVEL_CLEAR",
        GAME_OVER: "GAME_OVER",
        VICTORY: "VICTORY"
    });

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
        levelBtns: Array.from(document.querySelectorAll(".lvl-btn")),
        btnPhases: document.getElementById("btn-phases"),
        btnMute: document.getElementById("btn-mute"),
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
        if (state.mode !== GAME_STATE.PLAYING) {
            return;
        }
        state.levelTime += dt;
        state.phaseTimer += dt;
        if (state.phaseTimer >= PHASE_STEP_DURATION) {
            state.phaseTimer -= PHASE_STEP_DURATION;
            state.harmonicPhase = (state.harmonicPhase % PHASE_COUNT) + 1;
        }
        updateSelectedChuteFromKeys(dt);
    }

    function render() {
        ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        drawTerracedElevatorBackdrop();
        if (state.level) {
            state.level.collimators.forEach((chute, idx) => {
                drawCollimator(chute, idx === state.selectedChute);
            });
        }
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

    function init() {
        initDustMotes();
        bindBaseEvents();
        requestAnimationFrame(gameLoop);
    }

    init();
})();
