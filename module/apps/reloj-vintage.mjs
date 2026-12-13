// module/apps/reloj-vintage.mjs

const SYSTEM_ID = "dorso_oscuro";
const SETTING_KEY = "relojEstado";
const ENABLED_SETTING_KEY = "relojHabilitado";
const WIDGET_ID = "do-reloj-vintage";
const POS_STORAGE_KEY = "do_reloj_vintage_pos";

const DEFAULT_STATE = {
    visible: true,
    running: false,
    speed: 1,
    baseSeconds: 23 * 3600 + 45 * 60, // 23:45 por defecto (muy Dorso Oscuro)
    startedAt: 0
};

let _tickTimer = null;
let _panelOpen = false;

function isClockSystemEnabled() {
    try {
        return Boolean(game.settings.get(SYSTEM_ID, ENABLED_SETTING_KEY));
    } catch {
        return true;
    }
}

function getClockState() {
    try {
        const raw = game.settings.get(SYSTEM_ID, SETTING_KEY);
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        return foundry.utils.mergeObject(foundry.utils.deepClone(DEFAULT_STATE), parsed || {});
    } catch {
        return foundry.utils.deepClone(DEFAULT_STATE);
    }
}

function computeCurrentSeconds(state) {
    let sec = Number(state.baseSeconds || 0);
    if (state.running && state.startedAt > 0) {
        const elapsed = Math.max(0, (Date.now() - state.startedAt) / 1000);
        sec += elapsed * Number(state.speed || 1);
    }
    sec = ((sec % 86400) + 86400) % 86400;
    return sec;
}

function formatHHMM(totalSeconds) {
    const whole = Math.floor(totalSeconds);
    const h = Math.floor(whole / 3600) % 24;
    const m = Math.floor((whole % 3600) / 60);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function formatSS(totalSeconds) {
    const whole = Math.floor(totalSeconds);
    const s = whole % 60;
    return `:${String(s).padStart(2, "0")}`;
}

function getDayPeriod(totalSeconds) {
    const h = Math.floor(totalSeconds / 3600) % 24;
    if (h >= 0 && h < 6) return { icon: "fa-moon", label: "Madrugada" };
    if (h >= 6 && h < 9) return { icon: "fa-sun", label: "Amanecer" };
    if (h >= 9 && h < 19) return { icon: "fa-sun", label: "Día" };
    if (h >= 19 && h < 21) return { icon: "fa-cloud-sun", label: "Atardecer" };
    return { icon: "fa-moon", label: "Noche" };
}

async function updateClockState(updater) {
    if (!game.user?.isGM) return;
    const current = getClockState();
    const nowSec = computeCurrentSeconds(current);
    const next = updater(current, nowSec);
    await game.settings.set(SYSTEM_ID, SETTING_KEY, JSON.stringify(next));
    renderRelojVintage();
}

function loadSavedPos() {
    try {
        const raw = localStorage.getItem(POS_STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function savePos(pos) {
    try {
        if (!pos) localStorage.removeItem(POS_STORAGE_KEY);
        else localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(pos));
    } catch {
        // ignore
    }
}

function buildDialSvg() {
    const ticks = [];
    for (let i = 0; i < 60; i++) {
        const isHour = i % 5 === 0;
        const angle = i * 6;
        const r1 = isHour ? 37 : 40;
        const r2 = 43;
        ticks.push(
            `<line x1="50" y1="${50 - r1}" x2="50" y2="${50 - r2}" transform="rotate(${angle} 50 50)" class="${isHour ? "do-clk-tick-h" : "do-clk-tick-m"}" />`
        );
    }
    return `
    <svg class="do-clk-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
            <radialGradient id="doClkFace" cx="45%" cy="40%" r="62%">
                <stop offset="0%" stop-color="#f6ebd0"/>
                <stop offset="72%" stop-color="#dfcaa0"/>
                <stop offset="100%" stop-color="#b99c6b"/>
            </radialGradient>
            <linearGradient id="doClkBrass" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#e3be7a"/>
                <stop offset="45%" stop-color="#9e7438"/>
                <stop offset="100%" stop-color="#4e3415"/>
            </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill="url(#doClkBrass)" stroke="#241509" stroke-width="2"/>
        <circle cx="50" cy="50" r="44" fill="url(#doClkFace)" stroke="#5c3d1e" stroke-width="1.2"/>
        <circle cx="50" cy="50" r="34" fill="none" stroke="rgba(72,48,24,0.22)" stroke-width="0.6"/>
        ${ticks.join("")}
        <text x="50" y="21" text-anchor="middle" class="do-clk-num">XII</text>
        <text x="81" y="53" text-anchor="middle" class="do-clk-num">III</text>
        <text x="50" y="85" text-anchor="middle" class="do-clk-num">VI</text>
        <text x="19" y="53" text-anchor="middle" class="do-clk-num">IX</text>
        <line x1="50" y1="53" x2="50" y2="27" class="do-clk-hand-hour" data-hand="hour"/>
        <line x1="50" y1="54" x2="50" y2="18" class="do-clk-hand-min" data-hand="min"/>
        <line x1="50" y1="56" x2="50" y2="15" class="do-clk-hand-sec" data-hand="sec"/>
        <circle cx="50" cy="50" r="3.4" fill="#3a2310" stroke="#e3be7a" stroke-width="1.2"/>
    </svg>`;
}

function updateClockVisuals(widget, state) {
    if (!widget) return;
    const sec = computeCurrentSeconds(state);
    const hours = (sec / 3600) % 12;
    const mins = (sec % 3600) / 60;
    const secs = sec % 60;

    const hDeg = hours * 30;
    const mDeg = mins * 6;
    const sDeg = secs * 6;

    const hHand = widget.querySelector('[data-hand="hour"]');
    const mHand = widget.querySelector('[data-hand="min"]');
    const sHand = widget.querySelector('[data-hand="sec"]');
    if (hHand) hHand.setAttribute("transform", `rotate(${hDeg.toFixed(2)} 50 50)`);
    if (mHand) mHand.setAttribute("transform", `rotate(${mDeg.toFixed(2)} 50 50)`);
    if (sHand) sHand.setAttribute("transform", `rotate(${sDeg.toFixed(2)} 50 50)`);

    const digitalEl = widget.querySelector(".do-clk-digital-hm");
    if (digitalEl) digitalEl.textContent = formatHHMM(sec);
    const secEl = widget.querySelector(".do-clk-digital-sec");
    if (secEl) secEl.textContent = formatSS(sec);

    const period = getDayPeriod(sec);
    const periodEl = widget.querySelector(".do-clk-period");
    if (periodEl) {
        periodEl.innerHTML = `<i class="fas ${period.icon}"></i> ${period.label}`;
    }

    widget.classList.toggle("is-running", Boolean(state.running));
    const speedBadge = widget.querySelector(".do-clk-speed-badge");
    if (speedBadge) {
        speedBadge.textContent = state.running ? `${state.speed}×` : "PAUSA";
    }
}

function startTicker() {
    if (_tickTimer) clearInterval(_tickTimer);
    _tickTimer = setInterval(() => {
        const widget = document.getElementById(WIDGET_ID);
        if (!widget) return;
        if (!isClockSystemEnabled()) {
            widget.remove();
            return;
        }
        const state = getClockState();
        if (!state.visible) return;
        updateClockVisuals(widget, state);
    }, 200);
}

export function renderRelojVintage() {
    const state = getClockState();
    const isGM = Boolean(game.user?.isGM);

    let widget = document.getElementById(WIDGET_ID);

    if (!isClockSystemEnabled() || !state.visible) {
        widget?.remove();
        return;
    }

    if (!widget) {
        widget = document.createElement("div");
        widget.id = WIDGET_ID;
        document.body.appendChild(widget);

        const savedPos = loadSavedPos();
        if (savedPos && Number.isFinite(savedPos.left) && Number.isFinite(savedPos.top)) {
            widget.style.left = `${Math.min(Math.max(savedPos.left, 8), window.innerWidth - 160)}px`;
            widget.style.top = `${Math.min(Math.max(savedPos.top, 8), window.innerHeight - 90)}px`;
            widget.style.right = "auto";
        }
    }

    const curHHMM = formatHHMM(computeCurrentSeconds(state));
    const speeds = [1, 2, 5, 10];

    const gmControlsHtml = isGM
        ? `
        <div class="do-clk-gm-quick">
            <button type="button" class="do-clk-btn-play ${state.running ? "is-playing" : ""}" data-action="toggle-play"
                    title="${state.running ? "Pausar reloj" : "Reanudar reloj"}">
                <i class="fas ${state.running ? "fa-pause" : "fa-play"}"></i>
            </button>
            <button type="button" class="do-clk-btn-gear ${_panelOpen ? "is-open" : ""}" data-action="toggle-panel"
                    title="Ajustar hora, incrementos y velocidad">
                <i class="fas fa-sliders-h"></i>
            </button>
        </div>`
        : "";

    const gmPanelHtml =
        isGM && _panelOpen
            ? `
        <div class="do-clk-panel">
            <div class="do-clk-panel-row">
                <span class="do-clk-panel-lbl">Velocidad</span>
                <div class="do-clk-btn-group">
                    ${speeds
                        .map(
                            (sp) =>
                                `<button type="button" class="do-clk-chip ${Number(state.speed) === sp ? "is-active" : ""}" data-speed="${sp}">${sp === 1 ? "Normal" : `${sp}×`}</button>`
                        )
                        .join("")}
                </div>
            </div>
            <div class="do-clk-panel-row">
                <span class="do-clk-panel-lbl">Avanzar</span>
                <div class="do-clk-btn-group">
                    <button type="button" class="do-clk-chip" data-add-min="-15">-15m</button>
                    <button type="button" class="do-clk-chip" data-add-min="15">+15m</button>
                    <button type="button" class="do-clk-chip" data-add-min="30">+30m</button>
                    <button type="button" class="do-clk-chip" data-add-min="60">+1h</button>
                    <button type="button" class="do-clk-chip" data-add-min="120">+2h</button>
                </div>
            </div>
            <div class="do-clk-panel-row">
                <span class="do-clk-panel-lbl">Fijar hora</span>
                <div class="do-clk-set-time-wrap">
                    <input type="time" class="do-clk-time-input" value="${curHHMM}" />
                    <button type="button" class="do-clk-chip is-accent" data-action="apply-time">Aplicar</button>
                </div>
            </div>
            <div class="do-clk-panel-foot">
                <button type="button" class="do-clk-link-btn" data-action="hide-clock">
                    <i class="fas fa-eye-slash"></i> Ocultar a todos
                </button>
            </div>
        </div>`
            : "";

    widget.innerHTML = `
        <div class="do-clk-main" data-drag-handle title="Arrastra para mover · Doble clic para restablecer posición">
            <div class="do-clk-dial-wrap">
                ${buildDialSvg()}
            </div>
            <div class="do-clk-readout">
                <div class="do-clk-digital">
                    <span class="do-clk-digital-hm">${curHHMM}</span><span class="do-clk-digital-sec">${formatSS(computeCurrentSeconds(state))}</span>
                </div>
                <div class="do-clk-sub">
                    <span class="do-clk-period"></span>
                    <span class="do-clk-speed-badge"></span>
                </div>
            </div>
            ${gmControlsHtml}
        </div>
        ${gmPanelHtml}
    `;

    updateClockVisuals(widget, state);

    // Arrastrar widget (cualquier usuario puede mover su propio reloj)
    const dragHandle = widget.querySelector("[data-drag-handle]");
    dragHandle?.addEventListener("pointerdown", (ev) => {
        if (ev.target.closest("button, input")) return;
        ev.preventDefault();
        const startX = ev.clientX;
        const startY = ev.clientY;
        const rect = widget.getBoundingClientRect();
        const onMove = (e) => {
            const nx = Math.min(Math.max(rect.left + (e.clientX - startX), 6), window.innerWidth - rect.width - 6);
            const ny = Math.min(Math.max(rect.top + (e.clientY - startY), 6), window.innerHeight - rect.height - 6);
            widget.style.left = `${nx}px`;
            widget.style.top = `${ny}px`;
            widget.style.right = "auto";
        };
        const onUp = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            const r = widget.getBoundingClientRect();
            savePos({ left: Math.round(r.left), top: Math.round(r.top) });
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
    });

    dragHandle?.addEventListener("dblclick", (ev) => {
        if (ev.target.closest("button, input")) return;
        savePos(null);
        widget.style.left = "";
        widget.style.top = "";
        widget.style.right = "";
    });

    if (isGM) {
        widget.querySelector('[data-action="toggle-play"]')?.addEventListener("click", async (ev) => {
            ev.stopPropagation();
            await updateClockState((cur, nowSec) => ({
                ...cur,
                running: !cur.running,
                baseSeconds: nowSec,
                startedAt: Date.now()
            }));
        });

        widget.querySelector('[data-action="toggle-panel"]')?.addEventListener("click", (ev) => {
            ev.stopPropagation();
            _panelOpen = !_panelOpen;
            renderRelojVintage();
        });

        widget.querySelectorAll("[data-speed]").forEach((btn) => {
            btn.addEventListener("click", async (ev) => {
                ev.stopPropagation();
                const speed = Number(btn.dataset.speed) || 1;
                await updateClockState((cur, nowSec) => ({
                    ...cur,
                    speed,
                    baseSeconds: nowSec,
                    startedAt: Date.now()
                }));
            });
        });

        widget.querySelectorAll("[data-add-min]").forEach((btn) => {
            btn.addEventListener("click", async (ev) => {
                ev.stopPropagation();
                const deltaSec = Number(btn.dataset.addMin || 0) * 60;
                await updateClockState((cur, nowSec) => ({
                    ...cur,
                    baseSeconds: (((nowSec + deltaSec) % 86400) + 86400) % 86400,
                    startedAt: Date.now()
                }));
            });
        });

        widget.querySelector('[data-action="apply-time"]')?.addEventListener("click", async (ev) => {
            ev.stopPropagation();
            const val = widget.querySelector(".do-clk-time-input")?.value || "";
            const m = val.match(/^(\d{1,2}):(\d{2})$/);
            if (!m) return;
            const h = Math.min(23, Math.max(0, Number(m[1])));
            const min = Math.min(59, Math.max(0, Number(m[2])));
            await updateClockState((cur) => ({
                ...cur,
                baseSeconds: h * 3600 + min * 60,
                startedAt: Date.now()
            }));
        });

        widget.querySelector('[data-action="hide-clock"]')?.addEventListener("click", async (ev) => {
            ev.stopPropagation();
            _panelOpen = false;
            await updateClockState((cur, nowSec) => ({
                ...cur,
                visible: false,
                baseSeconds: nowSec,
                startedAt: Date.now()
            }));
        });
    }
}

export function inicializarRelojVintage() {
    game.settings.register(SYSTEM_ID, ENABLED_SETTING_KEY, {
        name: "Activar Reloj Vintage de Partida",
        hint: "Muestra el reloj vintage sincronizado en una esquina para toda la mesa. Si se desactiva, se oculta por completo.",
        scope: "world",
        config: true,
        type: Boolean,
        default: true,
        onChange: () => renderRelojVintage()
    });

    game.settings.register(SYSTEM_ID, SETTING_KEY, {
        name: "Estado del Reloj Vintage",
        scope: "world",
        config: false,
        type: String,
        default: JSON.stringify(DEFAULT_STATE),
        onChange: () => renderRelojVintage()
    });

    Hooks.once("ready", () => {
        renderRelojVintage();
        startTicker();
    });

    // Botón del GM en la barra izquierda (pestaña Notas) para mostrar/ocultar el Reloj Vintage
    Hooks.on("getSceneControlButtons", (controls) => {
        if (!game.user?.isGM) return;
        const isV13Plus = Number(game.release?.generation || 12) >= 13;
        const toggleVisible = async () => {
            await updateClockState((cur, nowSec) => ({
                ...cur,
                visible: !cur.visible,
                baseSeconds: nowSec,
                startedAt: Date.now()
            }));
        };
        const tool = {
            name: "do-reloj-vintage-toggle",
            title: "Mostrar / Ocultar Reloj Vintage de Partida",
            icon: "fa-solid fa-clock",
            order: 13,
            visible: true,
            button: true,
            ...(isV13Plus ? { onChange: toggleVisible } : { onClick: toggleVisible })
        };

        if (Array.isArray(controls)) {
            const group = controls.find((c) => c.name === "notes" || c.name === "tokens") || controls[0];
            if (group?.tools && !group.tools.some((t) => t.name === tool.name)) {
                group.tools.push(tool);
            }
        } else if (controls && typeof controls === "object") {
            const group = controls.notes || controls.tokens || Object.values(controls)[0];
            if (group?.tools) {
                group.tools[tool.name] = tool;
            }
        }
    });
}
