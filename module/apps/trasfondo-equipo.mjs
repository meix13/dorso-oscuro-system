// module/apps/trasfondo-equipo.mjs
import { EQUIPO_COMUN, construirDatosItemEquipo } from "../data/equipo-comun.mjs";

const BaseApplication = foundry.appv1?.api?.Application ?? Application;

function stripHtmlToPlain(html) {
    const tmp = document.createElement("div");
    tmp.innerHTML = html || "";
    return (tmp.textContent || "").replace(/\s+/g, " ").trim();
}

function esAtaqueDesarmado(item) {
    if (!item || item.type !== "arma") return false;
    const norm = String(item.name || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
    return /\b(puno|punos|punetazo|punetazos|patada|patadas|desarmado|golpe desarmado|ataque desarmado|cuerpo a cuerpo)\b/.test(norm);
}

/**
 * Ventana independiente para editar el trasfondo del personaje con editor enriquecido.
 */
export class EditorTrasfondoApp extends BaseApplication {
    constructor(actor, parentApp = null, options = {}) {
        super(options);
        this.actor = actor;
        this.parentApp = parentApp;
    }

    static get defaultOptions() {
        return foundry.utils.mergeObject(super.defaultOptions, {
            id: "do-editor-trasfondo",
            classes: ["dorso_oscuro", "sheet", "mystery-paper-theme", "do-editor-trasfondo-app"],
            template: "systems/dorso_oscuro/templates/apps/editor-trasfondo.hbs",
            width: 720,
            height: 580,
            resizable: true,
            title: "Editar Trasfondo"
        });
    }

    get id() {
        return `do-editor-trasfondo-${this.actor?.id || "actor"}`;
    }

    get title() {
        return `Editar Trasfondo — ${this.actor?.name || ""}`;
    }

    async getData() {
        return {
            actor: this.actor,
            trasfondoRaw: this.actor?.system?.trasfondo || ""
        };
    }

    activateListeners(html) {
        super.activateListeners(html);
        const root = html[0];

        // Garantizar que el elemento <prose-mirror> tenga el valor inicial cargado en Foundry v14
        const pm = root.querySelector("prose-mirror[name='trasfondo']");
        if (pm && !pm.value && this.actor?.system?.trasfondo) {
            pm.value = this.actor.system.trasfondo;
        }

        html.find(".btn-cancelar-trasfondo").on("click", (ev) => {
            ev.preventDefault();
            this.close();
        });

        html.find(".btn-guardar-trasfondo").on("click", async (ev) => {
            ev.preventDefault();
            const btn = ev.currentTarget;
            btn.disabled = true;
            try {
                const editorEl = root.querySelector("prose-mirror[name='trasfondo']");
                const pmContent = editorEl?.querySelector?.(".editor-content.ProseMirror, .ProseMirror");
                const nuevoHtml =
                    (typeof editorEl?.value === "string" && editorEl.value.length > 0)
                        ? editorEl.value
                        : (pmContent ? pmContent.innerHTML : (editorEl?.value ?? ""));
                await this.actor.update({ "system.trasfondo": nuevoHtml });
                ui.notifications?.info(`Trasfondo de ${this.actor.name} guardado.`);
                await this.close();
                if (this.parentApp?.rendered) {
                    this.parentApp.activeTab = "trasfondo";
                    this.parentApp.currentPage = 0;
                    this.parentApp.render(false);
                }
            } finally {
                btn.disabled = false;
            }
        });
    }
}

/**
 * Pantalla dedicada de "Trasfondo y Equipo" para un personaje de Dorso Oscuro.
 */
export class TrasfondoEquipoApp extends BaseApplication {
    static _instances = new Map();

    static abrirParaActor(actor, initialTab = "equipo") {
        if (!actor) return null;
        let app = this._instances.get(actor.id);
        if (!app) {
            app = new TrasfondoEquipoApp(actor, { initialTab });
            this._instances.set(actor.id, app);
        } else if (initialTab) {
            app.activeTab = initialTab;
        }
        app.render(true, { focus: true });
        return app;
    }

    constructor(actor, options = {}) {
        super(options);
        this.actor = actor;
        this.activeTab = options.initialTab || "equipo";
        this.currentPage = 0;
        this._pagesHtml = [];
        this._actorAppRegistered = false;
        this._keyHandler = null;
    }

    static get defaultOptions() {
        return foundry.utils.mergeObject(super.defaultOptions, {
            classes: ["dorso_oscuro", "sheet", "mystery-paper-theme", "do-trasfondo-equipo-app"],
            template: "systems/dorso_oscuro/templates/apps/trasfondo-equipo.hbs",
            width: 940,
            height: 650,
            resizable: true,
            dragDrop: [{ dropSelector: ".do-inv-grid-wrap" }]
        });
    }

    get id() {
        return `do-trasfondo-equipo-${this.actor?.id || "actor"}`;
    }

    get title() {
        return `${this.actor?.name || "Personaje"} — Trasfondo y Equipo`;
    }

    async _render(force = false, options = {}) {
        if (this.actor && !this._actorAppRegistered) {
            this.actor.apps[this.appId] = this;
            this._actorAppRegistered = true;
        }
        await super._render(force, options);
    }

    async close(options = {}) {
        if (this._keyHandler) {
            window.removeEventListener("keydown", this._keyHandler);
            this._keyHandler = null;
        }
        if (this.actor?.apps?.[this.appId]) {
            delete this.actor.apps[this.appId];
        }
        this._actorAppRegistered = false;
        if (this.actor && TrasfondoEquipoApp._instances.get(this.actor.id) === this) {
            TrasfondoEquipoApp._instances.delete(this.actor.id);
        }
        return super.close(options);
    }

    async getData() {
        const actor = this.actor;
        const sys = actor.system || {};
        const isOwner = Boolean(actor.isOwner || game.user?.isGM);

        const imagenCuerpo = sys.imagenCuerpoCompleto || actor.img || "icons/svg/mystery-man.svg";
        const imagenToken = actor.prototypeToken?.texture?.src || actor.img || "icons/svg/mystery-man.svg";
        const subParts = [sys.ocupacion, sys.procedencia].filter(Boolean);

        const objetosEquipo = actor.items
            .filter((i) => (i.type === "objeto" || i.type === "arma") && !esAtaqueDesarmado(i))
            .sort((a, b) => a.name.localeCompare(b.name, "es"))
            .map((item) => {
                const qty = Math.max(1, Number(item.system?.cantidad || 1));
                const plainDesc = stripHtmlToPlain(item.system?.descripcion || "");
                const danio = item.system?.danio ? String(item.system.danio).trim() : "";
                const tooltipParts = [item.name];
                if (danio) tooltipParts.push(`Daño: ${danio}`);
                if (plainDesc) tooltipParts.push(plainDesc);
                return {
                    id: item.id,
                    name: item.name,
                    img: item.img || "icons/svg/chest.svg",
                    esArma: item.type === "arma",
                    danio,
                    cantidad: qty,
                    mostrarCantidad: qty > 1,
                    tooltip: tooltipParts.join(" — ")
                };
            });

        const minSlots = 12;
        const emptyCount = Math.max(0, minSlots - objetosEquipo.length);
        const slotsVacios = Array.from({ length: emptyCount }, (_, idx) => idx);

        const rawTrasfondo = String(sys.trasfondo || "").trim();
        const TextEditorImpl = foundry.applications?.ux?.TextEditor?.implementation ?? TextEditor;
        const trasfondoHTML = rawTrasfondo
            ? await TextEditorImpl.enrichHTML(rawTrasfondo, { async: true, secrets: isOwner })
            : "";

        return {
            actor,
            isOwner,
            imagenCuerpo,
            imagenToken,
            subtituloPersonaje: subParts.join(" · "),
            esTabEquipo: this.activeTab === "equipo",
            esTabTrasfondo: this.activeTab === "trasfondo",
            objetosEquipo,
            slotsVacios,
            equipoNotas: sys.equipoNotas || "",
            tieneTrasfondo: Boolean(stripHtmlToPlain(rawTrasfondo)),
            trasfondoHTML
        };
    }

    activateListeners(html) {
        super.activateListeners(html);
        const root = html[0];

        // Cambio de pestañas (Equipo / Trasfondo)
        html.find(".do-te-tab-btn").on("click", (ev) => {
            ev.preventDefault();
            const nextTab = ev.currentTarget.dataset.tab;
            if (!nextTab || nextTab === this.activeTab) return;
            this.activeTab = nextTab;
            html.find(".do-te-tab-btn").removeClass("is-active");
            ev.currentTarget.classList.add("is-active");
            html.find(".do-te-panel").removeClass("is-active");
            html.find(`.do-te-panel[data-panel="${nextTab}"]`).addClass("is-active");
            if (nextTab === "trasfondo") {
                requestAnimationFrame(() => this._paginarLibro(root));
            }
        });

        // Cambiar imagen de cuerpo completo (FilePicker)
        html.find(".btn-cambiar-imagen").on("click", (ev) => {
            ev.preventDefault();
            const FilePickerClass =
                foundry.applications?.apps?.FilePicker?.implementation ??
                (typeof FilePicker !== "undefined" ? FilePicker : globalThis.FilePicker);
            if (!FilePickerClass) return;
            new FilePickerClass({
                type: "image",
                current: this.actor.system?.imagenCuerpoCompleto || this.actor.img || "",
                callback: async (path) => {
                    await this.actor.update({ "system.imagenCuerpoCompleto": path });
                }
            }).browse();
        });

        // Ver imagen grande
        html.find(".btn-ver-imagen").on("click", (ev) => {
            ev.preventDefault();
            const src = this.actor.system?.imagenCuerpoCompleto || this.actor.img;
            if (!src) return;
            const PopoutClass = foundry.applications?.apps?.ImagePopout ?? globalThis.ImagePopout;
            if (PopoutClass) {
                new PopoutClass({ src, window: { title: this.actor.name }, uuid: this.actor.uuid }).render(true);
            }
        });

        // Cambiar imagen del Token (FilePicker)
        html.find(".btn-cambiar-token").on("click", (ev) => {
            ev.preventDefault();
            if (!this.actor.isOwner && !game.user?.isGM) return;
            const FilePickerClass =
                foundry.applications?.apps?.FilePicker?.implementation ??
                (typeof FilePicker !== "undefined" ? FilePicker : globalThis.FilePicker);
            if (!FilePickerClass) return;
            new FilePickerClass({
                type: "image",
                current: this.actor.prototypeToken?.texture?.src || this.actor.img || "",
                callback: async (path) => {
                    await this.actor.update({ "prototypeToken.texture.src": path });
                }
            }).browse();
        });

        // Abrir configuración completa del Prototype Token
        html.find(".btn-config-token").on("click", (ev) => {
            ev.preventDefault();
            if (!this.actor.isOwner && !game.user?.isGM) return;
            const ProtoConfig =
                foundry.applications?.sheets?.PrototypeTokenConfig ??
                CONFIG?.Token?.prototypeSheetClass;
            if (ProtoConfig) {
                new ProtoConfig({ prototype: this.actor.prototypeToken }).render(true);
            }
        });

        // Abrir ficha de un objeto al hacer clic en su slot
        html.find(".do-inv-slot.is-filled").on("click", (ev) => {
            if (ev.target.closest(".do-inv-slot-controls")) return;
            const itemId = ev.currentTarget.dataset.itemId;
            const item = this.actor.items.get(itemId);
            item?.sheet?.render(true);
        });

        // Aumentar / disminuir cantidad
        html.find(".btn-qty-inc").on("click", async (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const item = this.actor.items.get(ev.currentTarget.dataset.itemId);
            if (!item) return;
            const next = Math.max(1, Number(item.system?.cantidad || 1)) + 1;
            await item.update({ "system.cantidad": next });
        });

        html.find(".btn-qty-dec").on("click", async (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const item = this.actor.items.get(ev.currentTarget.dataset.itemId);
            if (!item) return;
            const current = Math.max(1, Number(item.system?.cantidad || 1));
            if (current <= 1) {
                await item.delete();
            } else {
                await item.update({ "system.cantidad": current - 1 });
            }
        });

        // Eliminar objeto del inventario
        html.find(".btn-del-item").on("click", async (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const item = this.actor.items.get(ev.currentTarget.dataset.itemId);
            if (!item) return;
            await item.delete();
        });

        // Botón "+ Catálogo" (añadir objeto común en 1 clic)
        html.find(".btn-abrir-catalogo").on("click", (ev) => {
            ev.preventDefault();
            this._abrirDialogoCatalogoEquipo();
        });

        // Botón "+ Nuevo" (crear objeto personalizado)
        html.find(".btn-nuevo-objeto").on("click", async (ev) => {
            ev.preventDefault();
            const [created] = await this.actor.createEmbeddedDocuments("Item", [
                {
                    name: "Nuevo objeto",
                    type: "objeto",
                    img: "icons/svg/chest.svg",
                    system: { cantidad: 1, danio: "", preparacionNecesaria: 0, descripcion: "" }
                }
            ]);
            created?.sheet?.render(true);
        });

        // Guardar notas inferiores de equipo (auto-save al cambiar)
        html.find(".do-inv-notes-input").on("change", async (ev) => {
            const val = ev.currentTarget.value ?? "";
            if (val !== (this.actor.system?.equipoNotas || "")) {
                await this.actor.update({ "system.equipoNotas": val });
            }
        });

        // Abrir editor dedicado de trasfondo
        html.find(".btn-editar-trasfondo").on("click", (ev) => {
            ev.preventDefault();
            new EditorTrasfondoApp(this.actor, this).render(true);
        });

        // Controles de paso de página del libro
        html.find(".btn-book-prev").on("click", (ev) => {
            ev.preventDefault();
            if (this.currentPage > 0) {
                this.currentPage--;
                this._mostrarPaginaActual(root, "prev");
            }
        });

        html.find(".btn-book-next").on("click", (ev) => {
            ev.preventDefault();
            if (this.currentPage < this._pagesHtml.length - 1) {
                this.currentPage++;
                this._mostrarPaginaActual(root, "next");
            }
        });

        // Atajo teclado flechas izq/der en pestaña Trasfondo
        if (this._keyHandler) window.removeEventListener("keydown", this._keyHandler);
        this._keyHandler = (ev) => {
            if (!this.rendered || this.activeTab !== "trasfondo") return;
            const tag = document.activeElement?.tagName?.toLowerCase();
            if (tag === "input" || tag === "textarea" || document.activeElement?.isContentEditable) return;
            if (ev.key === "ArrowLeft" && this.currentPage > 0) {
                this.currentPage--;
                this._mostrarPaginaActual(root, "prev");
            } else if (ev.key === "ArrowRight" && this.currentPage < this._pagesHtml.length - 1) {
                this.currentPage++;
                this._mostrarPaginaActual(root, "next");
            }
        };
        window.addEventListener("keydown", this._keyHandler);

        // Paginar el libro si estamos en la pestaña Trasfondo
        if (this.activeTab === "trasfondo") {
            requestAnimationFrame(() => this._paginarLibro(root));
        }
    }

    /**
     * Soporta arrastrar y soltar Items (objeto / arma) desde Foundry al inventario visual.
     */
    async _onDrop(event) {
        if (!this.actor.isOwner && !game.user?.isGM) return;
        const TextEditorImpl = foundry.applications?.ux?.TextEditor?.implementation ?? TextEditor;
        let data;
        try {
            data = TextEditorImpl.getDragEventData(event);
        } catch {
            return;
        }
        if (!data || data.type !== "Item") return;

        const item = await Item.implementation.fromDropData(data);
        if (!item) return;
        if (item.type !== "objeto" && item.type !== "arma") {
            ui.notifications?.warn("Solo puedes soltar objetos o armas en el inventario.");
            return;
        }
        if (item.parent?.id === this.actor.id) return;

        const existente = this.actor.items.find(
            (i) => i.type === item.type && i.name.toLowerCase() === item.name.toLowerCase()
        );
        if (existente && item.type === "objeto") {
            const nextQty = Math.max(1, Number(existente.system?.cantidad || 1)) + Math.max(1, Number(item.system?.cantidad || 1));
            await existente.update({ "system.cantidad": nextQty });
            ui.notifications?.info(`${existente.name} (×${nextQty})`);
            return;
        }

        const itemData = item.toObject();
        delete itemData._id;
        await this.actor.createEmbeddedDocuments("Item", [itemData]);
    }

    /**
     * Diálogo rápido para añadir objetos del catálogo común al inventario del personaje.
     */
    _abrirDialogoCatalogoEquipo() {
        const itemsHtml = EQUIPO_COMUN.map(
            (obj, idx) => `
            <button type="button" class="do-cat-card" data-idx="${idx}" data-search="${obj.name.toLowerCase()}">
                <img src="${obj.img}" alt="${obj.name}" />
                <span class="do-cat-name">${obj.name}</span>
            </button>`
        ).join("");

        const content = `
            <div class="do-cat-dialog">
                <input type="text" class="do-cat-search" placeholder="Buscar objeto (linterna, cuerda, ganzúas...)..." />
                <div class="do-cat-grid">${itemsHtml}</div>
            </div>
        `;

        const dlg = new Dialog(
            {
                title: `Añadir Equipo Común — ${this.actor.name}`,
                content,
                buttons: {
                    close: { icon: '<i class="fas fa-times"></i>', label: "Cerrar" }
                },
                render: (html) => {
                    html.find(".do-cat-search").on("input", (ev) => {
                        const q = (ev.currentTarget.value || "").trim().toLowerCase();
                        html.find(".do-cat-card").each((_, el) => {
                            el.style.display = !q || el.dataset.search.includes(q) ? "" : "none";
                        });
                    });
                    html.find(".do-cat-card").on("click", async (ev) => {
                        const entry = EQUIPO_COMUN[Number(ev.currentTarget.dataset.idx)];
                        if (!entry) return;
                        const existente = this.actor.items.find(
                            (i) => i.type === "objeto" && i.name.toLowerCase() === entry.name.toLowerCase()
                        );
                        if (existente) {
                            const nextQty = Math.max(1, Number(existente.system?.cantidad || 1)) + 1;
                            await existente.update({ "system.cantidad": nextQty });
                            ui.notifications?.info(`${entry.name} añadido (×${nextQty}).`);
                        } else {
                            await this.actor.createEmbeddedDocuments("Item", [construirDatosItemEquipo(entry)]);
                            ui.notifications?.info(`${entry.name} añadido al inventario.`);
                        }
                    });
                }
            },
            { width: 620, classes: ["dorso_oscuro", "mystery-paper-theme", "do-cat-dialog-win"] }
        );
        dlg.render(true);
    }

    /**
     * Divide el HTML del trasfondo en páginas reales según la altura disponible del visor de libro.
     */
    _paginarLibro(root) {
        const sourceEl = root.querySelector(".do-book-source-hidden");
        const viewportEl = root.querySelector("[data-book-viewport]");
        const targetEl = root.querySelector("[data-book-page-content]");
        if (!sourceEl || !viewportEl || !targetEl) {
            this._pagesHtml = [];
            this._actualizarControlesPaginacion(root);
            return;
        }

        const maxHeight = Math.max(240, viewportEl.clientHeight - 8);
        const blocks = [];
        for (const node of Array.from(sourceEl.childNodes)) {
            if (node.nodeType === Node.TEXT_NODE) {
                const txt = node.textContent.trim();
                if (txt) {
                    const p = document.createElement("p");
                    p.textContent = txt;
                    blocks.push(p);
                }
            } else if (node.nodeType === Node.ELEMENT_NODE) {
                blocks.push(node.cloneNode(true));
            }
        }

        if (!blocks.length) {
            this._pagesHtml = [];
            this._actualizarControlesPaginacion(root);
            return;
        }

        // Contenedor de medición con el mismo ancho real que la página
        const measurer = document.createElement("div");
        measurer.className = "do-book-rendered-page do-book-measurer";
        measurer.style.width = `${Math.max(220, targetEl.clientWidth || viewportEl.clientWidth)}px`;
        document.body.appendChild(measurer);

        const pages = [];
        const flushPage = () => {
            if (measurer.innerHTML.trim()) {
                pages.push(measurer.innerHTML);
                measurer.innerHTML = "";
            }
        };

        for (const block of blocks) {
            measurer.appendChild(block.cloneNode(true));
            if (measurer.scrollHeight <= maxHeight) continue;

            // Si el bloque no cabe, lo sacamos
            measurer.removeChild(measurer.lastChild);

            // Si ya había contenido en esta página, la cerramos y probamos en una nueva
            if (measurer.childNodes.length > 0) {
                flushPage();
                measurer.appendChild(block.cloneNode(true));
                if (measurer.scrollHeight <= maxHeight) continue;
                measurer.removeChild(measurer.lastChild);
            }

            // Si un párrafo individual es más alto que una página entera, lo partimos por palabras
            if (block.tagName === "P" || block.tagName === "DIV") {
                const words = (block.textContent || "").split(/\s+/).filter(Boolean);
                let chunk = [];
                for (const word of words) {
                    chunk.push(word);
                    const pTest = document.createElement("p");
                    pTest.textContent = chunk.join(" ");
                    measurer.appendChild(pTest);
                    if (measurer.scrollHeight > maxHeight && chunk.length > 1) {
                        measurer.removeChild(pTest);
                        chunk.pop();
                        const pFinal = document.createElement("p");
                        pFinal.textContent = chunk.join(" ");
                        measurer.appendChild(pFinal);
                        flushPage();
                        chunk = [word];
                    } else {
                        measurer.removeChild(pTest);
                    }
                }
                if (chunk.length) {
                    const pRest = document.createElement("p");
                    pRest.textContent = chunk.join(" ");
                    measurer.appendChild(pRest);
                }
            } else {
                // Elemento no divisible (imagen, lista corta, etc.): va en su propia página
                measurer.appendChild(block.cloneNode(true));
                flushPage();
            }
        }
        flushPage();
        measurer.remove();

        this._pagesHtml = pages;
        if (this.currentPage >= this._pagesHtml.length) {
            this.currentPage = Math.max(0, this._pagesHtml.length - 1);
        }
        this._mostrarPaginaActual(root);
    }

    _mostrarPaginaActual(root, dir = null) {
        const targetEl = root.querySelector("[data-book-page-content]");
        if (!targetEl) return;
        targetEl.innerHTML = this._pagesHtml[this.currentPage] || "";
        if (dir) {
            targetEl.classList.remove("turn-next", "turn-prev");
            void targetEl.offsetWidth;
            targetEl.classList.add(dir === "next" ? "turn-next" : "turn-prev");
        }
        this._actualizarControlesPaginacion(root);
    }

    _actualizarControlesPaginacion(root) {
        const total = Math.max(1, this._pagesHtml.length);
        const current = Math.min(this.currentPage + 1, total);
        const indicator = root.querySelector("[data-book-indicator]");
        const prevBtn = root.querySelector(".btn-book-prev");
        const nextBtn = root.querySelector(".btn-book-next");
        if (indicator) indicator.textContent = `Página ${current} de ${total}`;
        if (prevBtn) prevBtn.disabled = this.currentPage <= 0;
        if (nextBtn) nextBtn.disabled = this.currentPage >= total - 1;
    }
}
