// module/apps/notas-escena-gm.mjs
// Botón discreto solo para el GM que abre al instante las Notas de Diario vinculadas a la escena activa.

const BTN_ID = "do-gm-scene-notes-btn";

function resolveSceneJournal(scene) {
    if (!scene) return { journal: null, pageId: null };
    const jId = typeof scene.journal === "string" ? scene.journal : scene.journal?.id;
    const journal = jId ? game.journal?.get(jId) : null;
    const pId = typeof scene.journalEntryPage === "string" ? scene.journalEntryPage : scene.journalEntryPage?.id;
    return { journal, pageId: pId || null };
}

function openSceneNotes(scene = canvas?.scene) {
    if (!game.user?.isGM) return;
    let { journal, pageId } = resolveSceneJournal(scene);

    if (!journal) {
        // Fallback: abrir el diario general de Notas del GM si existe
        journal = game.journal?.find((j) =>
            j.name?.toLowerCase().includes("notas del gm") || j.name?.toLowerCase().includes("notas gm")
        ) || null;
        pageId = null;
    }

    if (!journal) {
        ui.notifications?.info("Esta escena no tiene Notas de Diario vinculadas (Configurar escena → Notas de Diario).");
        return;
    }

    const sheet = journal.sheet;
    if (!sheet) return;
    const isV13Plus = Number(game.release?.generation || 12) >= 13;
    if (isV13Plus) {
        sheet.render({ force: true, ...(pageId ? { pageId } : {}) });
    } else {
        sheet.render(true, { ...(pageId ? { pageId } : {}) });
    }
}

function refreshButton(scene = canvas?.scene) {
    if (!game.user?.isGM) {
        document.getElementById(BTN_ID)?.remove();
        return;
    }

    let btn = document.getElementById(BTN_ID);
    if (!btn) {
        btn = document.createElement("button");
        btn.id = BTN_ID;
        btn.type = "button";
        btn.className = "do-gm-notes-pill";
        btn.addEventListener("click", (ev) => {
            ev.preventDefault();
            openSceneNotes(canvas?.scene);
        });
        document.body.appendChild(btn);
    }

    const { journal } = resolveSceneJournal(scene);
    const hasLinked = Boolean(journal);
    btn.classList.toggle("has-notes", hasLinked);
    btn.title = hasLinked
        ? `Abrir notas de escena (${scene?.name || ""})`
        : "Abrir Notas del GM (esta escena no tiene página vinculada)";
    btn.innerHTML = `<i class="fas fa-clipboard-list"></i><span>Notas</span>${hasLinked ? '<span class="do-gm-notes-dot"></span>' : ""}`;
}

export function inicializarNotasEscenaGM() {
    Hooks.once("ready", () => {
        if (!game.user?.isGM) return;
        globalThis.dorsoOscuroAbrirNotasEscena = () => openSceneNotes(canvas?.scene);
        refreshButton(canvas?.scene);
    });

    Hooks.on("canvasReady", (c) => {
        if (game.user?.isGM) refreshButton(c?.scene || canvas?.scene);
    });

    Hooks.on("updateScene", (scene) => {
        if (game.user?.isGM && canvas?.scene && scene.id === canvas.scene.id) {
            refreshButton(scene);
        }
    });
}
