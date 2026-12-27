// module/apps/mapa-interactivo.mjs
// Mapa Interactivo de Oslo para la Pizarra de Investigación (Dorso Oscuro)

const SYSTEM_ID = "dorso_oscuro";
const SOCKET_CHANNEL = `system.${SYSTEM_ID}`;
const MODAL_ID = "do-mapa-interactivo";
const FLAG_KEY = "pizarraMapaData";

export const DEFAULT_OSLO_EMPTY_MAP = "systems/dorso_oscuro/assets/mapa_oslo_vacio.jpeg";
const DEFAULT_PREV_TEAM_IMG = "systems/dorso_oscuro/assets/notas_equipo_anterior.png";

export const DEFAULT_LOCATIONS = [
    {
        id: "linea_3_metro",
        name: "Línea 3 de Metro",
        subtitle: "Tramo Nationaltheatret – Stortinget (23:45)",
        desc: "El último vagón de la noche donde comenzó todo. Un traqueteo metálico, un apagón y un folleto caído en el suelo.",
        xPct: 48.5,
        yPct: 50.5,
        visible: true,
        img: "",
        icon: "fa-train-subway"
    },
    {
        id: "hospital_leo",
        name: "Hospital de Leo",
        subtitle: "Hospital Universitario (Zona Ullevål)",
        desc: "El centro hospitalario donde permanece ingresado Leo. Pasillos fríos de fluorescentes y una sala de calderas que guarda algo más.",
        xPct: 37.5,
        yPct: 24.5,
        visible: true,
        img: "",
        icon: "fa-hospital"
    },
    {
        id: "krystall_teatret",
        name: "Krystall Teatret",
        subtitle: "Antiguo teatro abandonado (tapiado desde 1990)",
        desc: "Escenario del espectáculo «La Puerta Invisible» de Valdemar Krog. Tras el accidente del tanque de agua nunca volvió a abrir.",
        xPct: 53.0,
        yPct: 44.5,
        visible: false,
        img: "",
        icon: "fa-masks-theater"
    },
    {
        id: "casa_vk",
        name: "Casa de VK",
        subtitle: "Residencia abandonada en la ladera de Ekeberg",
        desc: "La antigua casa de Valdemar Krog. Los vecinos evitan acercarse por las extrañas distorsiones que se sienten en torno al sótano.",
        xPct: 68.5,
        yPct: 67.0,
        visible: false,
        img: "",
        icon: "fa-house-chimney"
    },
    {
        id: "isla_bleikoya",
        name: "Isla de Bleikøya",
        subtitle: "Fiordo de Oslo — Embarcadero solitario",
        desc: "Pequeña isla cubierta de pinos y cabañas cerradas fuera de temporada. Al caer la noche, el lago parece reflejar algo que no está ahí.",
        xPct: 48.0,
        yPct: 77.5,
        visible: false,
        img: "",
        icon: "fa-water"
    },
    {
        id: "hospital_psiquiatrico",
        name: "Hospital Psiquiátrico de Oslo",
        subtitle: "Pabellón antiguo (Zona Gaustad)",
        desc: "Centro donde permanece ingresado Eric Johanson en completo silencio desde hace décadas.",
        xPct: 26.5,
        yPct: 19.5,
        visible: false,
        img: "",
        icon: "fa-brain"
    },
    {
        id: "ruta_maridalen",
        name: "Ruta de Maridalen",
        subtitle: "Sendero boscoso hacia el norte",
        desc: "Camino de tierra y bosque cerrado que se interna hacia el valle de Maridalen y las antiguas ruinas del norte.",
        xPct: 62.0,
        yPct: 14.5,
        visible: false,
        img: "",
        icon: "fa-tree"
    },
    {
        id: "cabana_maridalen",
        name: "Cabaña en Ruta Maridalen",
        subtitle: "Claro oculto en el bosque del norte",
        desc: "Refugio de madera apartado del sendero principal. Un lugar donde el antiguo grupo de VK se reunía en los años 80.",
        xPct: 76.0,
        yPct: 12.5,
        visible: false,
        img: "",
        icon: "fa-campground"
    },
    {
        id: "iglesia_santa_margarita",
        name: "Iglesia de Santa Margarita",
        subtitle: "Ruinas medievales al norte (fuera del mapa)",
        desc: "Antiguas ruinas de piedra al norte del valle de Maridalen, siguiendo el sendero más allá de los límites de Oslo.",
        xPct: 68.0,
        yPct: 4.5,
        visible: false,
        isNorthArrow: true,
        img: "",
        icon: "fa-church"
    },
    {
        id: "parque_ekeberg",
        name: "Parque de Ekeberg",
        subtitle: "Colina boscosa y esculturas al sureste",
        desc: "Senderos entre pinos, antiguos petroglifos y claros donde la piedra parece resonar con un pulso extraño.",
        xPct: 64.5,
        yPct: 76.5,
        visible: false,
        img: "",
        icon: "fa-monument"
    },
    {
        id: "cementerio_salvador",
        name: "Cementerio de Nuestro Salvador",
        subtitle: "Vår Frelsers gravlund — Centro-norte",
        desc: "Extenso cementerio histórico cubierto de obeliscos, criptas de piedra y caminos silenciosos entre árboles viejos.",
        xPct: 44.5,
        yPct: 30.5,
        visible: false,
        img: "",
        icon: "fa-cross"
    },
    // --- 8 Lugares emblemáticos de Oslo (ambientación, visibles desde el inicio) ---
    {
        id: "oslo_palacio_real",
        name: "Palacio Real (Slottet)",
        subtitle: "Slottsparken — Centro-oeste",
        desc: "Residencia oficial de la monarquía noruega, coronando la colina al final de Karl Johans gate y rodeada por los jardines de Slottsparken.",
        xPct: 41.5,
        yPct: 45.5,
        visible: true,
        isLandmark: true,
        img: "systems/dorso_oscuro/assets/oslo_lugares/palacio_real.jpg",
        icon: "fa-crown"
    },
    {
        id: "oslo_ayuntamiento",
        name: "Ayuntamiento de Oslo",
        subtitle: "Rådhuset — Muelle de Aker Brygge",
        desc: "Inconfundible edificio de ladrillo rojo con dos torres gemelas frente al fiordo, sede cada diciembre de la ceremonia del Premio Nobel de la Paz.",
        xPct: 45.5,
        yPct: 55.5,
        visible: true,
        isLandmark: true,
        img: "systems/dorso_oscuro/assets/oslo_lugares/ayuntamiento_oslo.jpg",
        icon: "fa-landmark"
    },
    {
        id: "oslo_fortaleza_akershus",
        name: "Fortaleza de Akershus",
        subtitle: "Promontorio del puerto — Siglo XIV",
        desc: "Antiguo castillo medieval y bastión militar que vigila la entrada marítima de Oslo, con murallas de piedra, fosos y vistas al fiordo.",
        xPct: 50.0,
        yPct: 60.5,
        visible: true,
        isLandmark: true,
        img: "systems/dorso_oscuro/assets/oslo_lugares/fortaleza_akershus.jpg",
        icon: "fa-chess-rook"
    },
    {
        id: "oslo_catedral",
        name: "Catedral de Oslo (Domkirke)",
        subtitle: "Stortorvet — Casco antiguo",
        desc: "Templo barroco consagrado en 1697 en pleno corazón de la ciudad, rodeado de soportales antiguos, floristerías y el trasiego del centro.",
        xPct: 52.0,
        yPct: 48.0,
        visible: true,
        isLandmark: true,
        img: "systems/dorso_oscuro/assets/oslo_lugares/catedral_oslo.jpg",
        icon: "fa-place-of-worship"
    },
    {
        id: "oslo_opera",
        name: "Ópera de Oslo (Operahuset)",
        subtitle: "Bjørvika — Frente marítimo",
        desc: "Icónico edificio contemporáneo de mármol blanco y cristal que parece emerger directamente de las aguas frías del fiordo de Oslo.",
        xPct: 58.5,
        yPct: 58.0,
        visible: true,
        isLandmark: true,
        img: "systems/dorso_oscuro/assets/oslo_lugares/opera_oslo.jpg",
        icon: "fa-music"
    },
    {
        id: "oslo_estacion_central",
        name: "Estación Central (Oslo S)",
        subtitle: "Jernbanetorget — Nodo ferroviario",
        desc: "Principal estación de trenes de Noruega y enlace con todas las líneas de metro. Un hervidero constante de viajeros a cualquier hora.",
        xPct: 57.5,
        yPct: 52.5,
        visible: true,
        isLandmark: true,
        img: "systems/dorso_oscuro/assets/oslo_lugares/estacion_central.jpg",
        icon: "fa-train"
    },
    {
        id: "oslo_parque_vigeland",
        name: "Parque Vigeland",
        subtitle: "Frognerparken — Oeste de Oslo",
        desc: "El mayor parque escultórico del mundo dedicado a un solo artista, poblado por más de doscientas figuras de granito y bronce al aire libre.",
        xPct: 30.5,
        yPct: 38.0,
        visible: true,
        isLandmark: true,
        img: "systems/dorso_oscuro/assets/oslo_lugares/parque_vigeland.jpg",
        icon: "fa-leaf"
    },
    {
        id: "oslo_mercado_mathallen",
        name: "Mercado de Mathallen",
        subtitle: "Vulkan — Orilla del río Akerselva",
        desc: "Antigua nave industrial de ladrillo junto al río Akerselva reconvertida en animado mercado gastronómico, cafés y puestos locales.",
        xPct: 53.5,
        yPct: 33.5,
        visible: true,
        isLandmark: true,
        img: "systems/dorso_oscuro/assets/oslo_lugares/mercado_mathallen.jpg",
        icon: "fa-store"
    }
];

// Capa caótica de anotaciones manuscritas del «Equipo Anterior» (Lore del Dorso Oscuro)
const PREVIOUS_TEAM_NOTES = [
    { xPct: 14, yPct: 36, rot: -11, kind: "crossed", text: "¿Posible puerta? — FALSA" },
    { xPct: 82, yPct: 24, rot: 7,   kind: "door",    text: "PUERTA → Acceso al Bosque de Ghilliam" },
    { xPct: 28, yPct: 68, rot: -6,  kind: "door",    text: "Acceso Isla Aletehia (NO IR SOLOS)" },
    { xPct: 56, yPct: 60, rot: 9,   kind: "danger",  text: "✕ ZONA PELIGROSA · Carroñeros" },
    { xPct: 19, yPct: 53, rot: -8,  kind: "note",    text: "En el fondo del canal… otra puerta" },
    { xPct: 77, yPct: 47, rot: -14, kind: "crossed", text: "Posible puerta (sellada 1985)" },
    { xPct: 38, yPct: 12, rot: 5,   kind: "note",    text: "¿Vigila el CAC esta zona?" },
    { xPct: 83, yPct: 61, rot: -7,  kind: "danger",  text: "NO ENTRAR DE NOCHE" },
    { xPct: 32, yPct: 41, rot: 12,  kind: "note",    text: "Ojo con los espejos · Cu' Sith" },
    { xPct: 56, yPct: 87, rot: -4,  kind: "crossed", text: "¿Salida hacia la Jaula de Yhound?" }
];

let _state = {
    sceneId: null,
    mapSrc: "",
    mapTitle: "",
    selectedId: null,
    editingLocId: null,
    moveMode: false,
    gmDrawerOpen: false,
    sharedAll: false
};

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function getMergedMapData(scene) {
    const saved = scene?.getFlag(SYSTEM_ID, FLAG_KEY) || {};
    const savedLocs = saved.locations || {};

    const savedCustom = Array.isArray(saved.customLocations) ? saved.customLocations : [];

    const baseLocations = DEFAULT_LOCATIONS.map((def) => {
        const ov = savedLocs[def.id] || {};
        return {
            ...def,
            isCustom: false,
            name: typeof ov.name === "string" && ov.name.trim() ? ov.name : def.name,
            subtitle: typeof ov.subtitle === "string" ? ov.subtitle : def.subtitle,
            visible: typeof ov.visible === "boolean" ? ov.visible : def.visible,
            xPct: typeof ov.xPct === "number" ? ov.xPct : def.xPct,
            yPct: typeof ov.yPct === "number" ? ov.yPct : def.yPct,
            img: typeof ov.img === "string" ? ov.img : def.img,
            desc: typeof ov.desc === "string" ? ov.desc : def.desc
        };
    });

    const customLocations = savedCustom.map((c) => {
        const ov = savedLocs[c.id] || {};
        return {
            id: c.id,
            isCustom: true,
            name: typeof ov.name === "string" && ov.name.trim() ? ov.name : (c.name || "Nueva ubicación"),
            subtitle: typeof ov.subtitle === "string" ? ov.subtitle : (c.subtitle || ""),
            desc: typeof ov.desc === "string" ? ov.desc : (c.desc || ""),
            visible: typeof ov.visible === "boolean" ? ov.visible : Boolean(c.visible ?? true),
            xPct: typeof ov.xPct === "number" ? ov.xPct : (c.xPct ?? 50),
            yPct: typeof ov.yPct === "number" ? ov.yPct : (c.yPct ?? 50),
            img: typeof ov.img === "string" ? ov.img : (c.img || ""),
            icon: c.icon || "fa-location-dot",
            isNorthArrow: Boolean(c.isNorthArrow)
        };
    });

    const locations = [...baseLocations, ...customLocations];

    const gp = saved.groupPin || {};
    const groupPin = {
        visible: typeof gp.visible === "boolean" ? gp.visible : true,
        xPct: typeof gp.xPct === "number" ? gp.xPct : 48.5,
        yPct: typeof gp.yPct === "number" ? gp.yPct : 50.5
    };

    return {
        notasEquipo: Boolean(saved.notasEquipo),
        groupPin,
        locations
    };
}

async function saveMapDataPatch(scene, mutatorFn) {
    if (!scene || !game.user?.isGM) return;
    const prev = foundry.utils.deepClone(scene.getFlag(SYSTEM_ID, FLAG_KEY) || {});
    if (!prev.locations || typeof prev.locations !== "object") prev.locations = {};
    mutatorFn(prev);
    await scene.setFlag(SYSTEM_ID, FLAG_KEY, prev);
}

export function cerrarMapaInteractivo() {
    window.removeEventListener("keydown", _onKeyDown);
    document.getElementById(MODAL_ID)?.remove();
    _state.selectedId = null;
    _state.editingLocId = null;
    _state.moveMode = false;
    _state.gmDrawerOpen = false;
    _state.sharedAll = false;
}

function _onKeyDown(ev) {
    if (ev.key === "Escape") {
        if (_state.selectedId) {
            _state.selectedId = null;
            const sc = game.scenes?.get(_state.sceneId) || canvas?.scene;
            if (sc) renderModalContent(sc);
        } else {
            cerrarMapaInteractivo();
        }
    }
}

export function abrirMapaInteractivo(scene, mapSrc, mapTitle = "Dorso Oscuro: El Último Vagón — OSLO", { sharedAll = false } = {}) {
    const sc = scene || canvas?.scene;
    if (!sc) return;

    _state.sceneId = sc.id;
    _state.mapSrc = mapSrc || DEFAULT_OSLO_EMPTY_MAP;
    _state.mapTitle = mapTitle || "Dorso Oscuro: El Último Vagón — OSLO";
    _state.selectedId = null;
    _state.editingLocId = null;
    _state.moveMode = false;
    _state.sharedAll = Boolean(sharedAll);

    document.getElementById(MODAL_ID)?.remove();
    const modal = document.createElement("div");
    modal.id = MODAL_ID;
    document.body.appendChild(modal);

    window.removeEventListener("keydown", _onKeyDown);
    window.addEventListener("keydown", _onKeyDown);

    renderModalContent(sc);
}

export function abrirMapaParaTodos(scene = null) {
    if (!game.user?.isGM) return;
    const sc =
        scene ||
        game.scenes?.get(_state.sceneId) ||
        game.scenes?.find((s) => Boolean(s.getFlag(SYSTEM_ID, "pizarraMapa"))) ||
        canvas?.scene;
    if (!sc) {
        ui.notifications?.warn("No se ha encontrado ninguna escena con mapa configurado.");
        return;
    }
    const mapSrc = sc.getFlag(SYSTEM_ID, "pizarraMapa") || DEFAULT_OSLO_EMPTY_MAP;
    const mapTitle = sc.getFlag(SYSTEM_ID, "pizarraMapaTitulo") || "Mapa de Oslo";

    abrirMapaInteractivo(sc, mapSrc, mapTitle, { sharedAll: true });
    try {
        game.socket?.emit(SOCKET_CHANNEL, {
            type: "pizarraMapa",
            action: "openAll",
            sceneId: sc.id,
            mapSrc,
            mapTitle,
            senderId: game.user?.id
        });
    } catch {}
    ui.notifications?.info("Mapa interactivo abierto para todos los jugadores.");
}

export function cerrarMapaParaTodos() {
    if (!game.user?.isGM) return;
    cerrarMapaInteractivo();
    try {
        game.socket?.emit(SOCKET_CHANNEL, {
            type: "pizarraMapa",
            action: "closeAll",
            senderId: game.user?.id
        });
    } catch {}
}

export function inicializarSocketMapaInteractivo() {
    Hooks.once("ready", () => {
        globalThis.dorsoOscuroAbrirMapa = (paraTodos = true) => {
            if (paraTodos && game.user?.isGM) abrirMapaParaTodos();
            else {
                const sc = game.scenes?.find((s) => Boolean(s.getFlag(SYSTEM_ID, "pizarraMapa"))) || canvas?.scene;
                if (sc) abrirMapaInteractivo(sc, sc.getFlag(SYSTEM_ID, "pizarraMapa") || DEFAULT_OSLO_EMPTY_MAP, sc.getFlag(SYSTEM_ID, "pizarraMapaTitulo") || "Mapa de Oslo");
            }
        };
        globalThis.dorsoOscuroCerrarMapa = () => cerrarMapaParaTodos();

        game.socket?.on(SOCKET_CHANNEL, (payload) => {
            if (!payload || payload.type !== "pizarraMapa") return;
            if (payload.senderId && payload.senderId === game.user?.id) return;

            if (payload.action === "openAll") {
                const sc = game.scenes?.get(payload.sceneId) || canvas?.scene;
                if (sc) abrirMapaInteractivo(sc, payload.mapSrc, payload.mapTitle, { sharedAll: true });
            } else if (payload.action === "closeAll") {
                cerrarMapaInteractivo();
            }
        });
    });
}

export function refrescarMapaInteractivoSiAbierto(scene) {
    const modal = document.getElementById(MODAL_ID);
    if (!modal || !scene || scene.id !== _state.sceneId) return;
    renderModalContent(scene);
}

function renderModalContent(scene) {
    const modal = document.getElementById(MODAL_ID);
    if (!modal) return;
    modal.dataset.sharedAll = _state.sharedAll ? "true" : "false";

    const isGM = Boolean(game.user?.isGM);
    const data = getMergedMapData(scene);
    const visibleLocs = data.locations.filter((l) => l.visible);
    const selectedLoc = data.locations.find((l) => l.id === _state.selectedId && (l.visible || isGM)) || null;
    if (_state.selectedId && !selectedLoc) _state.selectedId = null;

    // 1. Barra superior
    const gmControlsHtml = isGM
        ? `
        <button type="button" class="do-map-btn do-map-btn-showall" data-map-act="show-all" title="Abrir este mapa en la pantalla de todos los jugadores">
            <i class="fas fa-eye"></i> Mostrar a todos
        </button>
        <button type="button" class="do-map-btn ${_state.gmDrawerOpen ? "is-active" : ""}" data-map-act="toggle-drawer">
            <i class="fas fa-map-pin"></i> Ubicaciones (${visibleLocs.length}/${data.locations.length})
        </button>
        <button type="button" class="do-map-btn ${data.groupPin.visible ? "is-active" : ""}" data-map-act="toggle-group-pin" title="Mostrar u ocultar la chincheta de posición del grupo (arrástrala directamente)">
            <i class="fas fa-thumbtack"></i> Grupo
        </button>
        <button type="button" class="do-map-btn ${_state.moveMode ? "is-active" : ""}" data-map-act="toggle-move" title="Arrastra los pines de ubicación para recolocarlos">
            <i class="fas fa-arrows-alt"></i> Mover pines
        </button>
        <button type="button" class="do-map-btn do-map-btn-blood ${data.notasEquipo ? "is-active" : ""}" data-map-act="toggle-notes">
            <i class="fas fa-pen-nib"></i> Notas equipo anterior
        </button>`
        : "";

    // 2. Pines visibles sobre el mapa (el GM en modo Mover también ve los ocultos atenuados para poder colocarlos)
    const locsToRender = isGM && _state.moveMode ? data.locations : visibleLocs;
    const pinsHtml = locsToRender
        .map((loc) => {
            const isSel = _state.selectedId === loc.id;
            const isGhost = !loc.visible;
            if (loc.isNorthArrow) {
                return `
                <button type="button"
                        class="do-map-pin is-north-arrow ${isSel ? "is-selected" : ""} ${isGhost ? "is-ghost" : ""} ${_state.moveMode ? "is-movable" : ""}"
                        data-loc-id="${escapeHtml(loc.id)}"
                        style="left:${loc.xPct}%; top:${loc.yPct}%;">
                    <span class="do-map-north-chevron"><i class="fas fa-arrow-up"></i></span>
                    <span class="do-map-pin-label">${escapeHtml(loc.name)}</span>
                </button>`;
            }
            return `
            <button type="button"
                    class="do-map-pin ${loc.isLandmark ? "is-landmark" : ""} ${isSel ? "is-selected" : ""} ${isGhost ? "is-ghost" : ""} ${_state.moveMode ? "is-movable" : ""}"
                    data-loc-id="${escapeHtml(loc.id)}"
                    style="left:${loc.xPct}%; top:${loc.yPct}%;">
                <span class="do-map-pin-dot"><i class="fas ${escapeHtml(loc.icon || "fa-location-dot")}"></i></span>
                <span class="do-map-pin-label">${escapeHtml(loc.name)}</span>
            </button>`;
        })
        .join("");

    // 3. Capa de notas manuscritas del «Equipo Anterior» (PNG transparente fundido sobre el mapa)
    const prevNotesHtml = data.notasEquipo
        ? `
        <div class="do-map-prev-team-layer" aria-hidden="true">
            <img class="do-map-prev-team-img" src="${DEFAULT_PREV_TEAM_IMG}" alt="" draggable="false" />
        </div>`
        : "";

    // 4. Panel lateral flotante sobre el mapa (el mapa NO se mueve ni cambia de tamaño)
    const isEditingThis = isGM && selectedLoc && _state.editingLocId === selectedLoc.id;
    const placeLeft = selectedLoc && selectedLoc.xPct > 62;
    const sideCardHtml = selectedLoc
        ? `
        <aside class="do-map-side-card ${placeLeft ? "is-left" : "is-right"}">
            <button type="button" class="do-map-side-close" data-map-act="close-side" title="Cerrar ficha">✕</button>
            <div class="do-map-side-photo ${selectedLoc.img ? "" : "is-empty"}">
                ${selectedLoc.img
                    ? `<img src="${escapeHtml(selectedLoc.img)}" alt="${escapeHtml(selectedLoc.name)}" />`
                    : `<div class="do-map-side-placeholder">
                           <i class="fas ${escapeHtml(selectedLoc.icon || "fa-camera")}"></i>
                           <span>Sin fotografía asignada</span>
                       </div>`
                }
            </div>
            <div class="do-map-side-body">
                ${isEditingThis
                    ? `<div class="do-map-edit-form">
                           <input type="text" class="do-map-edit-input" data-edit-field="name" value="${escapeHtml(selectedLoc.name)}" placeholder="Nombre del lugar" />
                           <input type="text" class="do-map-edit-input" data-edit-field="subtitle" value="${escapeHtml(selectedLoc.subtitle)}" placeholder="Subtítulo (opcional)" />
                           <textarea class="do-map-edit-textarea" data-edit-field="desc" rows="4" placeholder="Descripción o pistas visibles para los jugadores...">${escapeHtml(selectedLoc.desc)}</textarea>
                           <div class="do-map-side-gm">
                               <button type="button" class="do-map-btn do-map-btn-showall" data-map-act="save-loc-edit" data-loc-id="${escapeHtml(selectedLoc.id)}">
                                   <i class="fas fa-save"></i> Guardar
                               </button>
                               <button type="button" class="do-map-btn" data-map-act="cancel-loc-edit">Cancelar</button>
                           </div>
                       </div>`
                    : `<h3 class="do-map-side-title">${escapeHtml(selectedLoc.name)}</h3>
                       ${selectedLoc.subtitle ? `<div class="do-map-side-sub">${escapeHtml(selectedLoc.subtitle)}</div>` : ""}
                       <p class="do-map-side-desc">${escapeHtml(selectedLoc.desc)}</p>
                       ${isGM
                           ? `<div class="do-map-side-gm">
                                  <button type="button" class="do-map-btn" data-map-act="pick-loc-img" data-loc-id="${escapeHtml(selectedLoc.id)}">
                                      <i class="fas fa-image"></i> ${selectedLoc.img ? "Imagen" : "Asignar imagen"}
                                  </button>
                                  <button type="button" class="do-map-btn" data-map-act="edit-loc-text" data-loc-id="${escapeHtml(selectedLoc.id)}">
                                      <i class="fas fa-pen"></i> Editar
                                  </button>
                                  ${selectedLoc.img
                                      ? `<button type="button" class="do-map-btn do-map-btn-danger" data-map-act="clear-loc-img" data-loc-id="${escapeHtml(selectedLoc.id)}" title="Quitar imagen"><i class="fas fa-image"></i>✕</button>`
                                      : ""
                                  }
                                  ${selectedLoc.isCustom
                                      ? `<button type="button" class="do-map-btn do-map-btn-danger" data-map-act="delete-custom-loc" data-loc-id="${escapeHtml(selectedLoc.id)}" title="Eliminar ubicación personalizada"><i class="fas fa-trash"></i></button>`
                                      : ""
                                  }
                              </div>`
                           : ""
                       }`
                }
            </div>
        </aside>`
        : "";

    // 5. Cajón GM de activación de ubicaciones (+ añadir nueva)
    const gmDrawerHtml =
        isGM && _state.gmDrawerOpen
            ? `
            <div class="do-map-gm-drawer">
                <div class="do-map-gm-drawer-head">
                    <span><i class="fas fa-eye"></i> Mostrar en el mapa</span>
                    <button type="button" class="do-map-drawer-close" data-map-act="toggle-drawer">✕</button>
                </div>
                <div class="do-map-gm-drawer-list">
                    ${data.locations
                        .map((loc) => `
                        <label class="do-map-gm-item ${loc.visible ? "is-on" : ""}">
                            <input type="checkbox" data-toggle-loc="${escapeHtml(loc.id)}" ${loc.visible ? "checked" : ""} />
                            <i class="fas ${escapeHtml(loc.icon || "fa-location-dot")}"></i>
                            <span>${escapeHtml(loc.name)}</span>
                        </label>`)
                        .join("")}
                </div>
                <div class="do-map-gm-drawer-foot">
                    <button type="button" class="do-map-btn do-map-btn-showall" data-map-act="add-custom-loc" style="width:100%; justify-content:center;">
                        <i class="fas fa-plus"></i> Nuevo sitio
                    </button>
                </div>
            </div>`
            : "";

    const groupPinHtml = data.groupPin.visible
        ? `
        <div class="do-map-group-pin ${isGM ? "is-gm-draggable" : ""}"
             style="left:${data.groupPin.xPct}%; top:${data.groupPin.yPct}%;"
             title="${isGM ? "Arrastra esta chincheta para indicar dónde están los jugadores" : "Posición actual del grupo"}">
            <span class="do-map-group-pulse" aria-hidden="true"></span>
            <span class="do-map-group-head"><i class="fas fa-thumbtack"></i></span>
            <span class="do-map-group-label">Grupo</span>
        </div>`
        : "";

    modal.innerHTML = `
        <div class="do-map-topbar">
            <div class="do-map-topbar-title">
                <i class="fas fa-map-marked-alt"></i>
                <span>${escapeHtml(_state.mapTitle)}</span>
            </div>
            <div class="do-map-topbar-actions">
                ${gmControlsHtml}
                ${isGM
                    ? `<button type="button" class="do-map-btn" data-map-act="close-all" title="Cerrar el mapa a todos los jugadores">
                           <i class="fas fa-eye-slash"></i> Cerrar a todos
                       </button>`
                    : ""
                }
                <button type="button" class="do-map-btn do-map-btn-danger" data-map-act="close-modal">
                    <i class="fas fa-times"></i> Cerrar
                </button>
            </div>
        </div>
        <div class="do-map-workspace ${selectedLoc ? "has-side" : ""}">
            <div class="do-map-canvas-wrap">
                <div class="do-map-frame">
                    <img class="do-map-base-img" src="${escapeHtml(_state.mapSrc)}" alt="${escapeHtml(_state.mapTitle)}" draggable="false" />
                    <div class="do-map-cartouche" aria-hidden="true">
                        <span class="do-map-cartouche-sub">DORSO OSCURO · EL ÚLTIMO VAGÓN</span>
                        <span class="do-map-cartouche-main">${escapeHtml(_state.mapTitle)}</span>
                    </div>
                    ${prevNotesHtml}
                    <div class="do-map-pins-layer">
                        ${pinsHtml}
                        ${groupPinHtml}
                    </div>
                </div>
                ${gmDrawerHtml}
            </div>
            ${sideCardHtml}
        </div>
    `;

    bindModalEvents(modal, scene, data, isGM);
}

function bindModalEvents(modal, scene, data, isGM) {
    modal.querySelector('[data-map-act="close-modal"]')?.addEventListener("click", () => cerrarMapaInteractivo());
    modal.querySelector('[data-map-act="close-side"]')?.addEventListener("click", () => {
        _state.selectedId = null;
        renderModalContent(scene);
    });

    // Clic en el fondo del mapa cierra la tarjeta lateral (si no estamos en modo mover)
    modal.querySelector(".do-map-frame")?.addEventListener("click", (ev) => {
        if (ev.target.closest(".do-map-pin")) return;
        if (_state.selectedId) {
            _state.selectedId = null;
            renderModalContent(scene);
        }
    });

    // Eventos GM
    if (isGM) {
        modal.querySelector('[data-map-act="show-all"]')?.addEventListener("click", () => {
            abrirMapaParaTodos(scene);
        });

        modal.querySelector('[data-map-act="close-all"]')?.addEventListener("click", () => {
            cerrarMapaParaTodos();
        });

        modal.querySelector('[data-map-act="toggle-group-pin"]')?.addEventListener("click", async () => {
            await saveMapDataPatch(scene, (draft) => {
                const prevGp = draft.groupPin || { visible: true, xPct: 48.5, yPct: 50.5 };
                draft.groupPin = { ...prevGp, visible: !Boolean(prevGp.visible) };
            });
            renderModalContent(scene);
        });

        modal.querySelectorAll('[data-map-act="toggle-drawer"]').forEach((btn) => {
            btn.addEventListener("click", () => {
                _state.gmDrawerOpen = !_state.gmDrawerOpen;
                renderModalContent(scene);
            });
        });

        modal.querySelector('[data-map-act="toggle-move"]')?.addEventListener("click", () => {
            _state.moveMode = !_state.moveMode;
            renderModalContent(scene);
        });

        modal.querySelector('[data-map-act="toggle-notes"]')?.addEventListener("click", async () => {
            await saveMapDataPatch(scene, (draft) => {
                draft.notasEquipo = !Boolean(draft.notasEquipo);
            });
            renderModalContent(scene);
        });

        modal.querySelectorAll("[data-toggle-loc]").forEach((chk) => {
            chk.addEventListener("change", async () => {
                const locId = chk.dataset.toggleLoc;
                const checked = Boolean(chk.checked);
                await saveMapDataPatch(scene, (draft) => {
                    draft.locations[locId] = { ...(draft.locations[locId] || {}), visible: checked };
                });
                if (!checked && _state.selectedId === locId) _state.selectedId = null;
                renderModalContent(scene);
            });
        });

        modal.querySelector('[data-map-act="pick-loc-img"]')?.addEventListener("click", async (ev) => {
            const locId = ev.currentTarget.dataset.locId;
            const loc = data.locations.find((l) => l.id === locId);
            const FP = foundry?.applications?.apps?.FilePicker?.implementation || globalThis.FilePicker;
            if (!FP) return;
            const fp = new FP({
                type: "image",
                current: loc?.img || "",
                callback: async (path) => {
                    await saveMapDataPatch(scene, (draft) => {
                        draft.locations[locId] = { ...(draft.locations[locId] || {}), img: path };
                    });
                    renderModalContent(scene);
                }
            });
            await fp.browse();
        });

        modal.querySelector('[data-map-act="clear-loc-img"]')?.addEventListener("click", async (ev) => {
            const locId = ev.currentTarget.dataset.locId;
            await saveMapDataPatch(scene, (draft) => {
                draft.locations[locId] = { ...(draft.locations[locId] || {}), img: "" };
            });
            renderModalContent(scene);
        });

        modal.querySelector('[data-map-act="edit-loc-text"]')?.addEventListener("click", (ev) => {
            _state.editingLocId = ev.currentTarget.dataset.locId;
            renderModalContent(scene);
        });

        modal.querySelector('[data-map-act="cancel-loc-edit"]')?.addEventListener("click", () => {
            _state.editingLocId = null;
            renderModalContent(scene);
        });

        modal.querySelector('[data-map-act="save-loc-edit"]')?.addEventListener("click", async (ev) => {
            const locId = ev.currentTarget.dataset.locId;
            const nameVal = modal.querySelector('[data-edit-field="name"]')?.value?.trim() || "Ubicación";
            const subVal = modal.querySelector('[data-edit-field="subtitle"]')?.value?.trim() || "";
            const descVal = modal.querySelector('[data-edit-field="desc"]')?.value?.trim() || "";
            await saveMapDataPatch(scene, (draft) => {
                draft.locations[locId] = {
                    ...(draft.locations[locId] || {}),
                    name: nameVal,
                    subtitle: subVal,
                    desc: descVal
                };
            });
            _state.editingLocId = null;
            renderModalContent(scene);
        });

        modal.querySelector('[data-map-act="add-custom-loc"]')?.addEventListener("click", async () => {
            const newId = `custom_${Date.now()}`;
            await saveMapDataPatch(scene, (draft) => {
                if (!Array.isArray(draft.customLocations)) draft.customLocations = [];
                draft.customLocations.push({
                    id: newId,
                    name: "Nuevo sitio",
                    subtitle: "",
                    desc: "",
                    visible: true,
                    xPct: 50,
                    yPct: 50,
                    img: "",
                    icon: "fa-location-dot"
                });
            });
            _state.selectedId = newId;
            _state.editingLocId = newId;
            _state.gmDrawerOpen = false;
            renderModalContent(scene);
        });

        modal.querySelector('[data-map-act="delete-custom-loc"]')?.addEventListener("click", async (ev) => {
            const locId = ev.currentTarget.dataset.locId;
            await saveMapDataPatch(scene, (draft) => {
                if (Array.isArray(draft.customLocations)) {
                    draft.customLocations = draft.customLocations.filter((c) => c.id !== locId);
                }
                if (draft.locations) delete draft.locations[locId];
            });
            _state.selectedId = null;
            _state.editingLocId = null;
            renderModalContent(scene);
        });
    }

    // Interacción con la chincheta de posición del grupo (siempre arrastrable por el GM)
    const frameEl = modal.querySelector(".do-map-frame");
    const groupPinEl = modal.querySelector(".do-map-group-pin");
    if (isGM && groupPinEl && frameEl) {
        groupPinEl.addEventListener("pointerdown", (ev) => {
            if (ev.button !== 0) return;
            ev.preventDefault();
            ev.stopPropagation();
            let moved = false;
            const startX = ev.clientX;
            const startY = ev.clientY;
            const rect = frameEl.getBoundingClientRect();
            groupPinEl.classList.add("is-dragging");

            const onMove = (e) => {
                if (Math.hypot(e.clientX - startX, e.clientY - startY) > 3) moved = true;
                if (!moved) return;
                const xPct = Math.max(2, Math.min(98, ((e.clientX - rect.left) / rect.width) * 100));
                const yPct = Math.max(2, Math.min(98, ((e.clientY - rect.top) / rect.height) * 100));
                groupPinEl.style.left = `${xPct.toFixed(2)}%`;
                groupPinEl.style.top = `${yPct.toFixed(2)}%`;
            };

            const onUp = async () => {
                window.removeEventListener("pointermove", onMove);
                window.removeEventListener("pointerup", onUp);
                groupPinEl.classList.remove("is-dragging");
                if (!moved) return;
                const xPct = parseFloat(groupPinEl.style.left) || 48.5;
                const yPct = parseFloat(groupPinEl.style.top) || 50.5;
                await saveMapDataPatch(scene, (draft) => {
                    draft.groupPin = { ...(draft.groupPin || {}), visible: true, xPct, yPct };
                });
            };

            window.addEventListener("pointermove", onMove);
            window.addEventListener("pointerup", onUp);
        });
    }

    // Interacción con cada pin (clic para mostrar/ocultar ficha al lado; arrastre si GM está en modo Mover)
    modal.querySelectorAll(".do-map-pin").forEach((pinEl) => {
        const locId = pinEl.dataset.locId;
        let dragged = false;

        if (isGM && _state.moveMode && frameEl) {
            pinEl.addEventListener("pointerdown", (ev) => {
                if (ev.button !== 0) return;
                ev.preventDefault();
                dragged = false;
                const startX = ev.clientX;
                const startY = ev.clientY;
                const rect = frameEl.getBoundingClientRect();

                const onMove = (e) => {
                    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 4) dragged = true;
                    if (!dragged) return;
                    const xPct = Math.max(2, Math.min(98, ((e.clientX - rect.left) / rect.width) * 100));
                    const yPct = Math.max(2, Math.min(98, ((e.clientY - rect.top) / rect.height) * 100));
                    pinEl.style.left = `${xPct.toFixed(2)}%`;
                    pinEl.style.top = `${yPct.toFixed(2)}%`;
                };

                const onUp = async () => {
                    window.removeEventListener("pointermove", onMove);
                    window.removeEventListener("pointerup", onUp);
                    if (!dragged) return;
                    const xPct = parseFloat(pinEl.style.left) || 50;
                    const yPct = parseFloat(pinEl.style.top) || 50;
                    await saveMapDataPatch(scene, (draft) => {
                        draft.locations[locId] = { ...(draft.locations[locId] || {}), xPct, yPct };
                    });
                };

                window.addEventListener("pointermove", onMove);
                window.addEventListener("pointerup", onUp);
            });
        }

        pinEl.addEventListener("click", (ev) => {
            ev.stopPropagation();
            if (dragged) {
                dragged = false;
                return;
            }
            _state.editingLocId = null;
            _state.selectedId = _state.selectedId === locId ? null : locId;
            renderModalContent(scene);
        });
    });
}
