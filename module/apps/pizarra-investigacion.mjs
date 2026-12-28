// module/apps/pizarra-investigacion.mjs
import { TrasfondoEquipoApp } from "./trasfondo-equipo.mjs";
import {
    DEFAULT_OSLO_EMPTY_MAP,
    abrirMapaInteractivo,
    cerrarMapaInteractivo,
    inicializarSocketMapaInteractivo,
    refrescarMapaInteractivoSiAbierto
} from "./mapa-interactivo.mjs";

const SYSTEM_ID = "dorso_oscuro";
const OVERLAY_ID = "do-pizarra-investigacion";
const MAP_LAYOUT_KEY = "__MAPA__";
const DEFAULT_OSLO_MAP = "systems/dorso_oscuro/assets/mapa_oslo.jpeg";

let _redThreadMode = false;
let _redThreadStartActorId = null;

function stripHtml(html) {
    const div = document.createElement("div");
    div.innerHTML = html || "";
    return (div.textContent || "").replace(/\s+/g, " ").trim();
}

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function getScenePizarraConfig(scene) {
    if (!scene) return null;
    const active = Boolean(scene.getFlag(SYSTEM_ID, "pizarraActiva"));
    if (!active) return null;
    const mapa = scene.getFlag(SYSTEM_ID, "pizarraMapa") || "";
    const mapaActivoFlag = scene.getFlag(SYSTEM_ID, "pizarraMapaActivo");
    const mapaActivo = mapaActivoFlag === undefined ? Boolean(mapa) : Boolean(mapaActivoFlag);
    return {
        active: true,
        titulo: scene.getFlag(SYSTEM_ID, "pizarraTitulo") || game.world?.title || "Expedientes de Investigación",
        subtitulo: scene.getFlag(SYSTEM_ID, "pizarraSubtitulo") || "Tablero de casos e investigadores",
        actorIds: scene.getFlag(SYSTEM_ID, "pizarraActorIds") || null,
        layout: scene.getFlag(SYSTEM_ID, "pizarraLayout") || {},
        hilos: scene.getFlag(SYSTEM_ID, "pizarraHilos") || [],
        notas: scene.getFlag(SYSTEM_ID, "pizarraNotas") || {},
        fondoPersonalizado: scene.getFlag(SYSTEM_ID, "pizarraFondo") || "",
        mapa,
        mapaActivo,
        mapaTitulo: scene.getFlag(SYSTEM_ID, "pizarraMapaTitulo") || "Mapa de Investigación"
    };
}

function getPizarraActors(cfg) {
    const allPJs = game.actors
        .filter((a) => a.type === "personaje" && !a.system?.esFichaMesa)
        .sort((a, b) => a.name.localeCompare(b.name, "es"));

    if (Array.isArray(cfg.actorIds) && cfg.actorIds.length > 0) {
        const set = new Set(cfg.actorIds);
        return allPJs.filter((a) => set.has(a.id));
    }
    return allPJs;
}

function computeDefaultPositions(actors, stageW, stageH) {
    const count = Math.max(1, actors.length);
    const cols = count <= 3 ? count : count <= 6 ? 3 : 4;
    const rows = Math.ceil(count / cols);

    const cardW = count <= 3 ? 255 : 230;
    const cardH = Math.round(cardW * 1.38);
    const gapX = 28;
    const gapY = 26;

    const totalW = cols * cardW + (cols - 1) * gapX;
    const totalH = rows * cardH + (rows - 1) * gapY;
    const startX = Math.max(36, Math.round((stageW - totalW) / 2));
    const startY = Math.max(108, Math.round((stageH - totalH) / 2) + 28);

    const tilts = [-1.6, 1.3, -1.1, 1.5, -1.4, 1.1, -0.9, 1.4];
    const result = {};

    actors.forEach((actor, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const itemsInRow = row === rows - 1 ? count - row * cols : cols;
        const rowW = itemsInRow * cardW + (itemsInRow - 1) * gapX;
        const rowStartX = Math.max(36, Math.round((stageW - rowW) / 2));

        const x = rowStartX + col * (cardW + gapX);
        const y = startY + row * (cardH + gapY);
        result[actor.id] = {
            xPct: Number(((x / Math.max(1, stageW)) * 100).toFixed(2)),
            yPct: Number(((y / Math.max(1, stageH)) * 100).toFixed(2)),
            rot: tilts[idx % tilts.length]
        };
    });
    return result;
}

function buildDossierSummary(actor, customNotesMap) {
    const custom = customNotesMap?.[actor.id];
    if (typeof custom === "string" && custom.trim()) {
        return custom.trim();
    }
    const trasfondo = stripHtml(actor.system?.trasfondo || "");
    if (trasfondo) {
        return trasfondo.length > 145 ? `${trasfondo.slice(0, 142).trim()}…` : trasfondo;
    }
    const notas = stripHtml(actor.system?.notas || "");
    if (notas) {
        return notas.length > 145 ? `${notas.slice(0, 142).trim()}…` : notas;
    }
    return "Expediente en curso. Haz clic para abrir su ficha de Trasfondo y Equipo.";
}

export function destruirPizarraInvestigacion() {
    _redThreadMode = false;
    _redThreadStartActorId = null;
    cerrarMapaInteractivo();
    document.getElementById("do-piz-map-lightbox")?.remove();
    document.getElementById(OVERLAY_ID)?.remove();
    document.body.classList.remove("do-pizarra-active");
}

function abrirMapaAmpliado(src, titulo = "Mapa") {
    if (!src) return;
    document.getElementById("do-piz-map-lightbox")?.remove();

    const lb = document.createElement("div");
    lb.id = "do-piz-map-lightbox";
    lb.innerHTML = `
        <div class="do-piz-lb-stage">
            <img class="do-piz-lb-img" src="${escapeHtml(src)}" alt="${escapeHtml(titulo)}" />
        </div>
        <div class="do-piz-lb-bar">
            <span><i class="fas fa-map-marked-alt"></i> ${escapeHtml(titulo)}</span>
            <button type="button" class="do-piz-lb-close"><i class="fas fa-times"></i> Cerrar</button>
        </div>
    `;

    const stage = lb.querySelector(".do-piz-lb-stage");
    const img = lb.querySelector(".do-piz-lb-img");
    const closeLb = () => {
        window.removeEventListener("keydown", onEsc);
        lb.remove();
    };
    const onEsc = (e) => {
        if (e.key === "Escape") closeLb();
    };

    img.addEventListener("click", (e) => {
        e.stopPropagation();
        stage.classList.toggle("is-zoomed");
    });

    lb.querySelector(".do-piz-lb-close").addEventListener("click", closeLb);
    lb.addEventListener("click", (e) => {
        if (e.target === lb) closeLb();
    });
    window.addEventListener("keydown", onEsc);

    document.body.appendChild(lb);
}

export function renderizarPizarraInvestigacion(scene = canvas?.scene) {
    const cfg = getScenePizarraConfig(scene);
    if (!cfg) {
        destruirPizarraInvestigacion();
        return;
    }

    document.body.classList.add("do-pizarra-active");

    let overlay = document.getElementById(OVERLAY_ID);
    if (!overlay) {
        overlay = document.createElement("div");
        overlay.id = OVERLAY_ID;
        document.body.appendChild(overlay);
    }

    const bgUrl = cfg.fondoPersonalizado || "systems/dorso_oscuro/assets/pizarra_corcho.jpg";
    overlay.style.backgroundImage = `url('${bgUrl}')`;

    const actors = getPizarraActors(cfg);
    const stageW = overlay.clientWidth || window.innerWidth;
    const stageH = overlay.clientHeight || window.innerHeight;
    const defaults = computeDefaultPositions(actors, stageW, stageH);

    const isGM = Boolean(game.user?.isGM);

    const gmToolbarHtml = isGM
        ? `
        <div class="do-piz-gm-bar">
            <button type="button" class="do-piz-gm-btn" data-action="config" title="Configurar título, personajes y notas de la pizarra">
                <i class="fas fa-sliders-h"></i> Configurar
            </button>
            <button type="button" class="do-piz-gm-btn" data-action="arrange" title="Ordenar todos los folios automáticamente">
                <i class="fas fa-th-large"></i> Ordenar
            </button>
            <button type="button" class="do-piz-gm-btn ${_redThreadMode ? "is-active" : ""}" data-action="thread" title="Conectar dos expedientes con un hilo rojo (clic en un hilo para borrarlo)">
                <i class="fas fa-project-diagram"></i> Hilo rojo
            </button>
        </div>`
        : "";

    const foliosHtml = actors
        .map((actor, idx) => {
            const pos = cfg.layout?.[actor.id] || defaults[actor.id] || { xPct: 10 + idx * 14, yPct: 20, rot: 0 };
            const img = actor.system?.imagenCuerpoCompleto || actor.img || "icons/svg/mystery-man.svg";
            const edad = actor.system?.edad ? `${actor.system.edad} años` : "";
            const ocupacion = actor.system?.ocupacion || "";
            const procedencia = actor.system?.procedencia || "";
            const metaLine = [ocupacion, edad, procedencia].filter(Boolean).join(" · ");
            const summary = buildDossierSummary(actor, cfg.notas);
            const caseNum = String(idx + 1).padStart(2, "0");
            const isSelectedStart = _redThreadMode && _redThreadStartActorId === actor.id;

            return `
            <article class="do-piz-folio ${isGM ? "is-draggable" : ""} ${isSelectedStart ? "is-thread-origin" : ""}"
                     data-actor-id="${escapeHtml(actor.id)}"
                     style="left:${pos.xPct}%; top:${pos.yPct}%; --do-rot:${pos.rot ?? 0}deg;">
                <span class="do-piz-pin" aria-hidden="true"></span>
                <div class="do-piz-folio-head">
                    <span class="do-piz-case-stamp">EXP. #${caseNum}</span>
                    <h3 class="do-piz-folio-name">${escapeHtml(actor.name)}</h3>
                </div>
                <div class="do-piz-photo-wrap">
                    <span class="do-piz-clip" aria-hidden="true"></span>
                    <img class="do-piz-photo" src="${escapeHtml(img)}" alt="${escapeHtml(actor.name)}" draggable="false" />
                </div>
                ${metaLine ? `<div class="do-piz-meta">${escapeHtml(metaLine)}</div>` : ""}
                <p class="do-piz-summary">${escapeHtml(summary)}</p>
                <div class="do-piz-folio-foot ${actor.isOwner || isGM ? "has-owner-actions" : ""}">
                    ${actor.isOwner || isGM
                        ? `<button type="button" class="do-piz-foot-btn is-sheet" data-piz-open="sheet"><i class="fas fa-id-card"></i> Ficha</button>
                           <button type="button" class="do-piz-foot-btn is-lore" data-piz-open="trasfondo"><i class="fas fa-book-open"></i> Trasfondo / Equipo</button>`
                        : `<span><i class="fas fa-book-open"></i> Ver expediente</span>`
                    }
                </div>
            </article>`;
        })
        .join("");

    const mapaPos = cfg.layout?.[MAP_LAYOUT_KEY] || { xPct: 72, yPct: 14, rot: 1.4 };
    const isMapStart = _redThreadMode && _redThreadStartActorId === MAP_LAYOUT_KEY;
    const mapaHtml = cfg.mapaActivo && cfg.mapa
        ? `
        <article class="do-piz-map-card ${isGM ? "is-draggable" : ""} ${isMapStart ? "is-thread-origin" : ""}"
                 data-actor-id="${MAP_LAYOUT_KEY}"
                 style="left:${mapaPos.xPct}%; top:${mapaPos.yPct}%; --do-rot:${mapaPos.rot ?? 1.4}deg;">
            <span class="do-piz-pin do-piz-pin-l" aria-hidden="true"></span>
            <span class="do-piz-pin-r" aria-hidden="true"></span>
            <div class="do-piz-map-img-wrap">
                <img src="${escapeHtml(cfg.mapa)}" alt="${escapeHtml(cfg.mapaTitulo)}" draggable="false" />
                <span class="do-piz-map-zoom-badge"><i class="fas fa-search-plus"></i> Ampliar</span>
            </div>
            <div class="do-piz-map-label">${escapeHtml(cfg.mapaTitulo)}</div>
        </article>`
        : "";

    overlay.innerHTML = `
        <div class="do-piz-vignette"></div>
        <header class="do-piz-header">
            <div class="do-piz-title-paper">
                <span class="do-piz-tape do-piz-tape-l"></span>
                <span class="do-piz-tape do-piz-tape-r"></span>
                <h1 class="do-piz-title">${escapeHtml(cfg.titulo)}</h1>
                ${cfg.subtitulo ? `<div class="do-piz-subtitle">${escapeHtml(cfg.subtitulo)}</div>` : ""}
            </div>
        </header>
        ${gmToolbarHtml}
        <svg class="do-piz-threads-svg" xmlns="http://www.w3.org/2000/svg"></svg>
        <div class="do-piz-stage">
            ${foliosHtml || (!mapaHtml ? `<div class="do-piz-empty">No hay personajes configurados en esta pizarra.</div>` : "")}
            ${mapaHtml}
        </div>
    `;

    // Dibujar hilos rojos entre chinchetas
    dibujarHilosRojos(overlay, scene, cfg.hilos || [], isGM);

    // Eventos de botones GM
    if (isGM) {
        overlay.querySelector('[data-action="config"]')?.addEventListener("click", () => {
            abrirConfiguradorPizarra(scene);
        });
        overlay.querySelector('[data-action="arrange"]')?.addEventListener("click", async () => {
            const fresh = computeDefaultPositions(actors, overlay.clientWidth || window.innerWidth, overlay.clientHeight || window.innerHeight);
            await scene.setFlag(SYSTEM_ID, "pizarraLayout", fresh);
        });
        overlay.querySelector('[data-action="thread"]')?.addEventListener("click", (ev) => {
            _redThreadMode = !_redThreadMode;
            _redThreadStartActorId = null;
            ev.currentTarget.classList.toggle("is-active", _redThreadMode);
            overlay.querySelectorAll(".do-piz-folio.is-thread-origin").forEach((el) => el.classList.remove("is-thread-origin"));
            if (_redThreadMode) {
                ui.notifications?.info("Modo Hilo Rojo: haz clic en un folio y luego en otro para unirlos. Clic en un hilo para borrarlo.");
            }
        });
    }

    // Interacción con el mapa clavado (arrastre para GM + clic para abrir en grande o conectar hilo rojo)
    const mapCardEl = overlay.querySelector(".do-piz-map-card");
    if (mapCardEl) {
        let mapMoved = false;
        if (isGM) {
            mapCardEl.addEventListener("pointerdown", (ev) => {
                if (ev.button !== 0 || _redThreadMode) return;
                mapMoved = false;
                const startX = ev.clientX;
                const startY = ev.clientY;
                const stageRect = overlay.getBoundingClientRect();
                const cardRect = mapCardEl.getBoundingClientRect();
                const offsetX = startX - cardRect.left;
                const offsetY = startY - cardRect.top;

                const onMove = (e) => {
                    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 5) {
                        mapMoved = true;
                        mapCardEl.classList.add("is-dragging");
                    }
                    if (!mapMoved) return;
                    const nx = Math.min(Math.max(e.clientX - stageRect.left - offsetX, 8), stageRect.width - cardRect.width - 8);
                    const ny = Math.min(Math.max(e.clientY - stageRect.top - offsetY, 72), stageRect.height - cardRect.height - 8);
                    const xPct = (nx / Math.max(1, stageRect.width)) * 100;
                    const yPct = (ny / Math.max(1, stageRect.height)) * 100;
                    mapCardEl.style.left = `${xPct.toFixed(2)}%`;
                    mapCardEl.style.top = `${yPct.toFixed(2)}%`;
                    dibujarHilosRojos(overlay, scene, cfg.hilos || [], isGM);
                };

                const onUp = async () => {
                    window.removeEventListener("pointermove", onMove);
                    window.removeEventListener("pointerup", onUp);
                    mapCardEl.classList.remove("is-dragging");
                    if (!mapMoved) return;
                    const prevLayout = foundry.utils.deepClone(scene.getFlag(SYSTEM_ID, "pizarraLayout") || {});
                    prevLayout[MAP_LAYOUT_KEY] = {
                        xPct: parseFloat(mapCardEl.style.left) || 72,
                        yPct: parseFloat(mapCardEl.style.top) || 14,
                        rot: prevLayout[MAP_LAYOUT_KEY]?.rot ?? 1.4
                    };
                    await scene.setFlag(SYSTEM_ID, "pizarraLayout", prevLayout);
                };

                window.addEventListener("pointermove", onMove);
                window.addEventListener("pointerup", onUp);
            });
        }

        mapCardEl.addEventListener("click", async (ev) => {
            if (mapMoved) {
                mapMoved = false;
                return;
            }
            ev.preventDefault();

            if (isGM && _redThreadMode) {
                if (!_redThreadStartActorId) {
                    _redThreadStartActorId = MAP_LAYOUT_KEY;
                    mapCardEl.classList.add("is-thread-origin");
                    return;
                }
                if (_redThreadStartActorId === MAP_LAYOUT_KEY) {
                    _redThreadStartActorId = null;
                    mapCardEl.classList.remove("is-thread-origin");
                    return;
                }
                const hilos = foundry.utils.deepClone(scene.getFlag(SYSTEM_ID, "pizarraHilos") || []);
                const exists = hilos.some(
                    (h) =>
                        (h.from === _redThreadStartActorId && h.to === MAP_LAYOUT_KEY) ||
                        (h.from === MAP_LAYOUT_KEY && h.to === _redThreadStartActorId)
                );
                if (!exists) {
                    hilos.push({ from: _redThreadStartActorId, to: MAP_LAYOUT_KEY });
                    await scene.setFlag(SYSTEM_ID, "pizarraHilos", hilos);
                }
                _redThreadStartActorId = null;
                overlay.querySelectorAll(".is-thread-origin").forEach((el) => el.classList.remove("is-thread-origin"));
                return;
            }

            abrirMapaInteractivo(scene, cfg.mapa, cfg.mapaTitulo);
        });
    }

    // Interacción con cada folio (arrastre para GM + clic para abrir Trasfondo/Equipo o conectar hilo)
    overlay.querySelectorAll(".do-piz-folio").forEach((folioEl) => {
        const actorId = folioEl.dataset.actorId;
        let moved = false;

        if (isGM) {
            folioEl.addEventListener("pointerdown", (ev) => {
                if (ev.button !== 0 || _redThreadMode) return;
                if (ev.target.closest("[data-piz-open]")) return;
                moved = false;
                const startX = ev.clientX;
                const startY = ev.clientY;
                const stageRect = overlay.getBoundingClientRect();
                const folioRect = folioEl.getBoundingClientRect();
                const offsetX = startX - folioRect.left;
                const offsetY = startY - folioRect.top;

                const onMove = (e) => {
                    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 5) {
                        moved = true;
                        folioEl.classList.add("is-dragging");
                    }
                    if (!moved) return;
                    const nx = Math.min(Math.max(e.clientX - stageRect.left - offsetX, 8), stageRect.width - folioRect.width - 8);
                    const ny = Math.min(Math.max(e.clientY - stageRect.top - offsetY, 72), stageRect.height - folioRect.height - 8);
                    const xPct = (nx / Math.max(1, stageRect.width)) * 100;
                    const yPct = (ny / Math.max(1, stageRect.height)) * 100;
                    folioEl.style.left = `${xPct.toFixed(2)}%`;
                    folioEl.style.top = `${yPct.toFixed(2)}%`;
                    dibujarHilosRojos(overlay, scene, cfg.hilos || [], isGM);
                };

                const onUp = async () => {
                    window.removeEventListener("pointermove", onMove);
                    window.removeEventListener("pointerup", onUp);
                    folioEl.classList.remove("is-dragging");
                    if (!moved) return;
                    const prevLayout = foundry.utils.deepClone(scene.getFlag(SYSTEM_ID, "pizarraLayout") || {});
                    const curRot = prevLayout[actorId]?.rot ?? defaults[actorId]?.rot ?? 0;
                    prevLayout[actorId] = {
                        xPct: parseFloat(folioEl.style.left) || 10,
                        yPct: parseFloat(folioEl.style.top) || 15,
                        rot: curRot
                    };
                    await scene.setFlag(SYSTEM_ID, "pizarraLayout", prevLayout);
                };

                window.addEventListener("pointermove", onMove);
                window.addEventListener("pointerup", onUp);
            });
        }

        folioEl.addEventListener("click", async (ev) => {
            if (moved) {
                moved = false;
                return;
            }
            ev.preventDefault();

            // Modo hilo rojo (solo GM)
            if (isGM && _redThreadMode) {
                if (!_redThreadStartActorId) {
                    _redThreadStartActorId = actorId;
                    folioEl.classList.add("is-thread-origin");
                    return;
                }
                if (_redThreadStartActorId === actorId) {
                    _redThreadStartActorId = null;
                    folioEl.classList.remove("is-thread-origin");
                    return;
                }
                const hilos = foundry.utils.deepClone(scene.getFlag(SYSTEM_ID, "pizarraHilos") || []);
                const exists = hilos.some(
                    (h) =>
                        (h.from === _redThreadStartActorId && h.to === actorId) ||
                        (h.from === actorId && h.to === _redThreadStartActorId)
                );
                if (!exists) {
                    hilos.push({ from: _redThreadStartActorId, to: actorId });
                    await scene.setFlag(SYSTEM_ID, "pizarraHilos", hilos);
                }
                _redThreadStartActorId = null;
                overlay.querySelectorAll(".do-piz-folio.is-thread-origin").forEach((el) => el.classList.remove("is-thread-origin"));
                return;
            }

            // Abrir Ficha o Trasfondo y Equipo del personaje
            const actor = game.actors.get(actorId);
            if (!actor) return;
            const actionBtn = ev.target.closest("[data-piz-open]");
            const openKind = actionBtn?.dataset?.pizOpen || "trasfondo";

            if (openKind === "sheet" && (actor.isOwner || game.user.isGM)) {
                const sheet = actor.sheet;
                if (sheet) {
                    if (sheet.rendered) {
                        if (typeof sheet.bringToFront === "function") sheet.bringToFront();
                        else if (typeof sheet.bringToTop === "function") sheet.bringToTop();
                        else sheet.render(true, { focus: true });
                    } else {
                        sheet.render(true, { focus: true });
                    }
                }
                return;
            }

            if (actor.isOwner || actor.testUserPermission?.(game.user, "OBSERVER") || game.user.isGM) {
                TrasfondoEquipoApp.abrirParaActor(actor, "trasfondo");
            } else {
                // Si el jugador no tiene permiso Observer, al menos mostrar su retrato en grande
                const src = actor.system?.imagenCuerpoCompleto || actor.img;
                const PopoutClass = foundry.applications?.apps?.ImagePopout ?? globalThis.ImagePopout;
                if (src && PopoutClass) {
                    new PopoutClass({ src, window: { title: actor.name }, uuid: actor.uuid }).render(true);
                }
            }
        });
    });
}

function dibujarHilosRojos(overlay, scene, hilos, isGM) {
    const svg = overlay.querySelector(".do-piz-threads-svg");
    if (!svg) return;
    const rect = overlay.getBoundingClientRect();
    svg.setAttribute("viewBox", `0 0 ${Math.max(1, rect.width)} ${Math.max(1, rect.height)}`);
    svg.innerHTML = "";

    for (let i = 0; i < hilos.length; i++) {
        const h = hilos[i];
        const aEl = overlay.querySelector(`[data-actor-id="${h.from}"] .do-piz-pin`);
        const bEl = overlay.querySelector(`[data-actor-id="${h.to}"] .do-piz-pin`);
        if (!aEl || !bEl) continue;

        const ra = aEl.getBoundingClientRect();
        const rb = bEl.getBoundingClientRect();
        const x1 = ra.left + ra.width / 2 - rect.left;
        const y1 = ra.top + ra.height / 2 - rect.top;
        const x2 = rb.left + rb.width / 2 - rect.left;
        const y2 = rb.top + rb.height / 2 - rect.top;

        // Ligera curva catenaria realista de cuerda colgando
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2 + Math.min(48, Math.hypot(x2 - x1, y2 - y1) * 0.09);

        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`);
        path.setAttribute("class", `do-piz-thread-line ${isGM ? "is-clickable" : ""}`);
        if (isGM) {
            path.addEventListener("click", async (ev) => {
                ev.stopPropagation();
                const next = hilos.filter((_, idx) => idx !== i);
                await scene.setFlag(SYSTEM_ID, "pizarraHilos", next);
            });
        }
        svg.appendChild(path);
    }
}

export function abrirConfiguradorPizarra(scene = canvas?.scene) {
    if (!scene || !game.user?.isGM) return;

    const allPJs = game.actors
        .filter((a) => a.type === "personaje" && !a.system?.esFichaMesa)
        .sort((a, b) => a.name.localeCompare(b.name, "es"));

    const active = Boolean(scene.getFlag(SYSTEM_ID, "pizarraActiva"));
    const titulo = scene.getFlag(SYSTEM_ID, "pizarraTitulo") || game.world?.title || "";
    const subtitulo = scene.getFlag(SYSTEM_ID, "pizarraSubtitulo") || "Tablero de casos e investigadores";
    const selectedIds = scene.getFlag(SYSTEM_ID, "pizarraActorIds");
    const notas = scene.getFlag(SYSTEM_ID, "pizarraNotas") || {};
    const mapa = scene.getFlag(SYSTEM_ID, "pizarraMapa") || "";
    const mapaActivoFlag = scene.getFlag(SYSTEM_ID, "pizarraMapaActivo");
    const mapaActivo = mapaActivoFlag === undefined ? Boolean(mapa) : Boolean(mapaActivoFlag);
    const mapaTitulo = scene.getFlag(SYSTEM_ID, "pizarraMapaTitulo") || "Mapa de Oslo";

    const checksHtml = allPJs
        .map((a) => {
            const checked = !Array.isArray(selectedIds) || selectedIds.length === 0 || selectedIds.includes(a.id);
            const noteVal = notas[a.id] || "";
            return `
            <div style="display:flex;flex-direction:column;gap:4px;padding:7px 9px;border:1px solid rgba(139,92,46,0.35);border-radius:6px;background:rgba(0,0,0,0.06);">
                <label style="display:flex;align-items:center;gap:8px;font-weight:700;cursor:pointer;">
                    <input type="checkbox" class="do-piz-actor-chk" value="${escapeHtml(a.id)}" ${checked ? "checked" : ""} />
                    <img src="${escapeHtml(a.img)}" style="width:24px;height:24px;border-radius:50%;object-fit:cover;border:none;" />
                    <span>${escapeHtml(a.name)}</span>
                </label>
                <input type="text" class="do-piz-actor-note" data-actor-id="${escapeHtml(a.id)}"
                       value="${escapeHtml(noteVal)}"
                       placeholder="Resumen visible en el folio (si se deja vacío usa el inicio del trasfondo)..."
                       style="font-size:12px;" />
            </div>`;
        })
        .join("");

    const content = `
        <style>
            .do-piz-cfg input[type="text"] {
                color: #f1f5f9 !important;
                background: rgba(15, 23, 36, 0.88) !important;
                border: 1px solid rgba(148, 163, 184, 0.45) !important;
                caret-color: #f1f5f9 !important;
                padding: 4px 8px;
                border-radius: 4px;
            }
            .do-piz-cfg input[type="text"]:focus {
                border-color: #60a5fa !important;
                box-shadow: 0 0 0 1px rgba(96, 165, 250, 0.45) !important;
            }
            .do-piz-cfg input[type="text"]::placeholder {
                color: #94a3b8 !important;
                opacity: 1 !important;
            }
            .do-piz-cfg .do-piz-map-fields.is-disabled {
                opacity: 0.5;
            }
        </style>
        <div class="do-piz-cfg" style="display:flex;flex-direction:column;gap:10px;padding:4px 2px;">
            <label style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px;cursor:pointer;">
                <input type="checkbox" name="pizarraActiva" ${active ? "checked" : ""} />
                Activar Pizarra de Investigación en esta escena («${escapeHtml(scene.name)}»)
            </label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div>
                    <label style="font-size:12px;font-weight:700;display:block;margin-bottom:3px;">Título escrito a mano en la pizarra</label>
                    <input type="text" name="pizarraTitulo" value="${escapeHtml(titulo)}" placeholder="Ej. El Último Vagón" style="width:100%;" />
                </div>
                <div>
                    <label style="font-size:12px;font-weight:700;display:block;margin-bottom:3px;">Subtítulo (opcional)</label>
                    <input type="text" name="pizarraSubtitulo" value="${escapeHtml(subtitulo)}" placeholder="Ej. Expedientes — Oslo 2026" style="width:100%;" />
                </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;padding:8px 10px;border:1px solid rgba(139,92,46,0.45);border-radius:6px;background:rgba(0,0,0,0.08);">
                <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;cursor:pointer;">
                    <input type="checkbox" name="pizarraMapaActivo" ${mapaActivo ? "checked" : ""} />
                    <span><i class="fas fa-map-marked-alt"></i> Mostrar mapa clavado en la pizarra (clic para ampliar)</span>
                </label>
                <div class="do-piz-map-fields ${mapaActivo ? "" : "is-disabled"}" style="display:flex;flex-direction:column;gap:6px;">
                    <div style="display:flex;gap:6px;align-items:center;">
                        <input type="text" name="pizarraMapa" value="${escapeHtml(mapa)}" placeholder="Ruta de imagen del mapa" style="flex:1;font-size:12px;" />
                        <button type="button" class="do-piz-browse-map" style="width:auto;padding:3px 8px;font-size:12px;" title="Elegir imagen del servidor"><i class="fas fa-folder-open"></i></button>
                        <button type="button" class="do-piz-preset-oslo-empty" style="width:auto;padding:3px 8px;font-size:12px;" title="Mapa interactivo limpio de Oslo (recomendado)">Oslo Interactivo</button>
                        <button type="button" class="do-piz-preset-oslo" style="width:auto;padding:3px 8px;font-size:12px;" title="Mapa ilustrado con texto de Oslo">Oslo Clásico</button>
                    </div>
                    <input type="text" name="pizarraMapaTitulo" value="${escapeHtml(mapaTitulo)}" placeholder="Etiqueta bajo el mapa (ej. Mapa de Oslo)" style="font-size:12px;" />
                </div>
            </div>
            <div>
                <div style="font-size:12px;font-weight:700;margin-bottom:5px;">Personajes en la pizarra y nota corta opcional:</div>
                <div style="display:flex;flex-direction:column;gap:6px;max-height:260px;overflow-y:auto;padding-right:4px;">
                    ${checksHtml || "<em>No hay personajes creados en el mundo.</em>"}
                </div>
            </div>
        </div>
    `;

    new Dialog(
        {
            title: `Pizarra de Investigación — ${scene.name}`,
            content,
            buttons: {
                save: {
                    icon: '<i class="fas fa-save"></i>',
                    label: "Guardar",
                    callback: async (html) => {
                        const root = html[0];
                        const nextActive = Boolean(root.querySelector('input[name="pizarraActiva"]')?.checked);
                        const nextTitulo = root.querySelector('input[name="pizarraTitulo"]')?.value?.trim() || "";
                        const nextSub = root.querySelector('input[name="pizarraSubtitulo"]')?.value?.trim() || "";
                        const nextMapa = root.querySelector('input[name="pizarraMapa"]')?.value?.trim() || "";
                        const nextMapaActivo = Boolean(root.querySelector('input[name="pizarraMapaActivo"]')?.checked);
                        const nextMapaTitulo = root.querySelector('input[name="pizarraMapaTitulo"]')?.value?.trim() || "Mapa de Investigación";
                        const chosenIds = Array.from(root.querySelectorAll(".do-piz-actor-chk:checked")).map((c) => c.value);
                        const nextNotas = {};
                        root.querySelectorAll(".do-piz-actor-note").forEach((inp) => {
                            const v = inp.value?.trim();
                            if (v) nextNotas[inp.dataset.actorId] = v;
                        });

                        await scene.update({
                            [`flags.${SYSTEM_ID}.pizarraActiva`]: nextActive,
                            [`flags.${SYSTEM_ID}.pizarraTitulo`]: nextTitulo,
                            [`flags.${SYSTEM_ID}.pizarraSubtitulo`]: nextSub,
                            [`flags.${SYSTEM_ID}.pizarraMapa`]: nextMapa,
                            [`flags.${SYSTEM_ID}.pizarraMapaActivo`]: nextMapaActivo,
                            [`flags.${SYSTEM_ID}.pizarraMapaTitulo`]: nextMapaTitulo,
                            [`flags.${SYSTEM_ID}.pizarraActorIds`]: chosenIds,
                            [`flags.${SYSTEM_ID}.pizarraNotas`]: nextNotas
                        });
                        renderizarPizarraInvestigacion(scene);
                    }
                },
                cancel: {
                    icon: '<i class="fas fa-times"></i>',
                    label: "Cancelar"
                }
            },
            default: "save",
            render: (html) => {
                const root = html[0];
                const mapChk = root?.querySelector('input[name="pizarraMapaActivo"]');
                const mapFields = root?.querySelector(".do-piz-map-fields");
                const mapInput = root?.querySelector('input[name="pizarraMapa"]');
                const titleInput = root?.querySelector('input[name="pizarraMapaTitulo"]');

                mapChk?.addEventListener("change", () => {
                    mapFields?.classList.toggle("is-disabled", !mapChk.checked);
                });

                root?.querySelector(".do-piz-browse-map")?.addEventListener("click", async () => {
                    const FP = foundry?.applications?.apps?.FilePicker?.implementation || globalThis.FilePicker;
                    if (!FP) return;
                    const fp = new FP({
                        type: "image",
                        current: mapInput?.value || "",
                        callback: (path) => {
                            if (mapInput) mapInput.value = path;
                            if (mapChk && path) {
                                mapChk.checked = true;
                                mapFields?.classList.remove("is-disabled");
                            }
                        }
                    });
                    await fp.browse();
                });
                root?.querySelector(".do-piz-preset-oslo-empty")?.addEventListener("click", () => {
                    if (mapInput) mapInput.value = DEFAULT_OSLO_EMPTY_MAP;
                    if (titleInput && !titleInput.value.trim()) titleInput.value = "Mapa de Oslo";
                    if (mapChk) {
                        mapChk.checked = true;
                        mapFields?.classList.remove("is-disabled");
                    }
                });
                root?.querySelector(".do-piz-preset-oslo")?.addEventListener("click", () => {
                    if (mapInput) mapInput.value = DEFAULT_OSLO_MAP;
                    if (titleInput && !titleInput.value.trim()) titleInput.value = "Mapa de Oslo";
                    if (mapChk) {
                        mapChk.checked = true;
                        mapFields?.classList.remove("is-disabled");
                    }
                });
            }
        },
        { width: 580 }
    ).render(true);
}

export function inicializarPizarraInvestigacion() {
    inicializarSocketMapaInteractivo();

    Hooks.on("canvasReady", () => {
        renderizarPizarraInvestigacion(canvas?.scene);
    });

    Hooks.on("updateScene", (scene) => {
        if (canvas?.scene && scene.id === canvas.scene.id) {
            renderizarPizarraInvestigacion(scene);
            refrescarMapaInteractivoSiAbierto(scene);
        }
    });

    Hooks.on("updateActor", (actor) => {
        if (actor?.type === "personaje" && document.getElementById(OVERLAY_ID)) {
            renderizarPizarraInvestigacion(canvas?.scene);
        }
    });

    window.addEventListener("resize", () => {
        const overlay = document.getElementById(OVERLAY_ID);
        if (!overlay || !canvas?.scene) return;
        const cfg = getScenePizarraConfig(canvas.scene);
        if (cfg) dibujarHilosRojos(overlay, canvas.scene, cfg.hilos || [], Boolean(game.user?.isGM));
    });

    // Botón rápido para el GM en la pestaña "El Taller de Meix" / barra de controles de escena
    Hooks.on("getSceneControlButtons", (controls) => {
        if (!game.user?.isGM) return;
        const isV13Plus = Number(game.release?.generation || 12) >= 13;
        const tool = {
            name: "do-pizarra-investigacion",
            title: "Pizarra de Investigación (Folios de Personajes)",
            icon: "fa-solid fa-thumbtack",
            order: 12,
            visible: true,
            button: true,
            ...(isV13Plus
                ? { onChange: () => abrirConfiguradorPizarra(canvas?.scene) }
                : { onClick: () => abrirConfiguradorPizarra(canvas?.scene) })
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
