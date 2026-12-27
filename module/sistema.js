// module/sistema.js
import { PersonajeData, HabilidadData, CartaAlmaData, CartaJugableData, CartaEquipoData, ObjetoData, MonstruoData} from "./models.mjs";
import { PersonajeSheet } from "./sheets/personaje-sheet.mjs";
import { HabilidadSheet } from "./sheets/habilidad-sheet.mjs";
import { CartaSheet } from "./sheets/carta-sheet.mjs";
import { ManoHUD } from "./apps/mano-hud.mjs";
import { DJHUD } from "./apps/dj-hud.mjs";
import { MercaderHud } from "./apps/mercader-hud.mjs";
import { ObjetoSheet } from "./sheets/objeto-sheet.mjs";
import { MonstruoSheet } from "./sheets/monstruo-sheet.mjs";
import { FichaMesaSheet } from "./sheets/ficha-mesa-sheet.mjs";
import { MercaderPapeleraSheet } from "./sheets/mercader-papelera-sheet.mjs";
import { abrirDialogoSolicitarTirada, inicializarSistemaTiradasSolicitadas } from "./apps/solicitar-tirada.mjs";
import { importarEquipoComunEnMundo } from "./data/equipo-comun.mjs";
import { inicializarPizarraInvestigacion, abrirConfiguradorPizarra } from "./apps/pizarra-investigacion.mjs";
import { inicializarNotasEscenaGM } from "./apps/notas-escena-gm.mjs";
import { inicializarRelojVintage } from "./apps/reloj-vintage.mjs";




Hooks.once('init', async function() {
    console.log("Dorso Oscuro | Inicializando");

    // Definir iconos por defecto para tipos de ítem
    // Definir iconos por defecto para tipos de ítem en la interfaz
    CONFIG.Item.typeIcons["habilidad"] = "icons/svg/book.svg";
    CONFIG.Item.typeIcons["carta_alma"] = "icons/svg/aura.svg";
    CONFIG.Item.typeIcons["carta_poder"] = "icons/svg/card-joker.svg";
    CONFIG.Item.typeIcons["carta_objeto"] = "icons/svg/card-joker.svg";
    CONFIG.Item.typeIcons["carta_equipo"] = "icons/svg/shield.svg";
    CONFIG.Item.typeIcons["objeto"] = "icons/svg/chest.svg";
    CONFIG.Item.typeIcons["arma"] = "icons/svg/sword.svg";
    CONFIG.Actor.typeIcons["monstruo"] = "icons/svg/blood.svg"; // Cambiado a Actor porque monstruo es Actor



    game.settings.register("dorso_oscuro", "permisosConfigurados", {
        name: "Permisos de Jugador Configurados",
        scope: "world",
        config: false, // Oculto en el menú
        type: Boolean,
        default: false
    });

    // --- REGISTRO DE AJUSTES DEL SISTEMA ---
    game.settings.register("dorso_oscuro", "equiposDesbloqueados", {
        name: "Cartas de Equipo Descubiertas",
        scope: "world",
        config: false, // No se ve en el menú de ajustes normal
        type: Object,
        default: {} // Guardaremos algo como { "id-de-la-carta": true }
    });

    game.settings.register("dorso_oscuro", "importacionBaseRealizada", {
        name: "Importación Base Realizada",
        scope: "world",
        config: false, // Oculto en el menú de ajustes
        type: Boolean,
        default: false
    });

    game.settings.register("dorso_oscuro", "importacionTablerosRealizada", {
        name: "Importación Tableros Realizada",
        scope: "world",
        config: false, // Oculto en el menú
        type: Boolean,
        default: false
    });

    // --- APAGAR LA REGLA DE ARRASTRE NATIVA (ESTILO JUEGO DE MESA) ---
    if (CONFIG.Token && CONFIG.Token.rulerClass) {
        Object.defineProperty(CONFIG.Token.rulerClass.prototype, "isVisible", {
            get: function() { return false; }
        });
    }

    CONFIG.Actor.dataModels.personaje = PersonajeData;
    CONFIG.Actor.dataModels.monstruo = MonstruoData;


    // Registramos las habilidades, objetos y las cartas
    CONFIG.Item.dataModels.habilidad = HabilidadData;
    CONFIG.Item.dataModels.carta_alma = CartaAlmaData;
    CONFIG.Item.dataModels.carta_poder = CartaJugableData;
    CONFIG.Item.dataModels.carta_objeto = CartaJugableData;
    CONFIG.Item.dataModels.carta_equipo = CartaEquipoData;
    CONFIG.Item.dataModels.arma = ObjetoData;
    CONFIG.Item.dataModels.objeto = ObjetoData;


    // Actualizamos Actors a su ruta estricta en V13/V14
    foundry.documents.collections.Actors.unregisterSheet("core", foundry.appv1.sheets.ActorSheet);
    foundry.documents.collections.Actors.registerSheet("dorso_oscuro", PersonajeSheet, {
        types: ["personaje"],
        makeDefault: true
    });

    foundry.documents.collections.Actors.registerSheet("dorso_oscuro", FichaMesaSheet, { types: ["personaje"], makeDefault: false });
    foundry.documents.collections.Actors.registerSheet("dorso_oscuro", MercaderPapeleraSheet, { types: ["personaje"], makeDefault: false });

    foundry.documents.collections.Items.registerSheet("dorso_oscuro", CartaSheet, {
        types: ["carta_alma", "carta_poder", "carta_objeto","carta_equipo"],
        makeDefault: true
    });

    foundry.documents.collections.Items.registerSheet("dorso_oscuro", ObjetoSheet, {
        types: ["objeto", "arma"],
        makeDefault: true
    });

    foundry.documents.collections.Items.registerSheet("dorso_oscuro", HabilidadSheet, {
        types: ["habilidad"],
        makeDefault: true
    });

    foundry.documents.collections.Actors.registerSheet("dorso_oscuro", MonstruoSheet, {
        types: ["monstruo"],
        makeDefault: true
    });

    // Inicializar Pizarra de Investigación, Reloj Vintage y botón discreto de Notas de Escena GM
    inicializarPizarraInvestigacion();
    inicializarRelojVintage();
    inicializarNotasEscenaGM();
    globalThis.dorsoOscuroAbrirPizarra = abrirConfiguradorPizarra;

    await foundry.applications.handlebars.loadTemplates([
        "systems/dorso_oscuro/templates/parts/skill-list.hbs",
        "systems/dorso_oscuro/templates/apps/trasfondo-equipo.hbs",
        "systems/dorso_oscuro/templates/apps/editor-trasfondo.hbs"
    ]);



    // --- INTERCEPTAR EL DRAG & DROP EN EL TABLERO ---
    Hooks.on("dropCanvasData", async (canvas, data) => {
        // --- CHIVATO PARA LA CONSOLA (F12) ---
        console.log("Dorso Oscuro | Datos arrastrados al tablero:", data);

        // Aceptamos nuestro tipo personalizado O un Item nativo de Foundry
        if (data.type !== "CartaDorsoOscuro" && data.type !== "Item") return true;

        let actor = null;
        let item = null;

        // LÓGICA 1: Si viene del directorio nativo de Items de Foundry
        if (data.type === "Item") {
            item = await fromUuid(data.uuid);

            // Si no existe o no es una de nuestras cartas, dejamos que Foundry haga lo suyo nativamente
            if (!item || !["carta_alma", "carta_poder", "carta_objeto", "carta_equipo"].includes(item.type)) {
                return true;
            }

            // Si el item no tiene un 'parent', es un Item Global de la barra lateral
            data.isGlobal = !item.isOwned;
            if (!data.isGlobal) {
                actor = item.parent;
            }
        }
        // LÓGICA 2: Si viene desde nuestros HUDs (CartaDorsoOscuro)
        else {
            if (data.isGlobal) {
                item = game.items.get(data.itemId);
                if (!item) return true;
            } else {
                actor = game.actors.get(data.actorId);
                item = actor?.items.get(data.itemId);
                if (!actor || !item) return true;
            }
        }

        // --- DIMENSIONES DINÁMICAS ---
        let width = 2.5;
        let height = 3.6;
        let rotation = 0;

        // Si es Equipo Horizontal, invertimos las dimensiones y asignamos rotación de 90°
        if (item.type === "carta_equipo" && item.system.formato === "horizontal") {
            width = 7;
            height = 5;
            rotation = -90;
        } else if (item.system.esCriatura) {
            // Si es una criatura, doblamos el tamaño
            width *= 2;
            height *= 2;
        }

        // --- 1. LÓGICA DE ECONOMÍA Y CARTA EN MANO ---
        let cardPassed = false;

        // Si la carta viene de la barra lateral (Global) y es el DJ, omitimos la lógica de mano y energía
        if (data.isGlobal && game.user.isGM) {
            ChatMessage.create({
                speaker: { alias: "SISTEMA" },
                content: `<b style="color: #ffaa00;">¡El Director de Juego despliega una carta especial sobre la mesa! (${item.name})</b>`
            });
        }
        // Lógica normal para cartas bajadas desde la mano de un jugador/criatura
        else if (item.type !== "carta_alma" && item.type !== "carta_equipo") {
            if (!actor) return false; // Por seguridad, si no hay actor, cancelamos

            const hand = game.cards.get(actor.system.handId);
            const enJuego = game.cards.get(actor.system.enJuegoId);

            if (!hand || !enJuego) {
                ui.notifications.error("Fallo crítico: No se encuentran las pilas de cartas.");
                return false;
            }

            const cardInHand = hand.cards.find(c => c.getFlag("dorso_oscuro", "itemId") === item.id);
            if (!cardInHand) {
                ui.notifications.error(`No puedes jugar '${item.name}': no está en tu mano.`);
                return false;
            }

            // BYPASS DE ENERGÍA PARA EL BOSS
            const isBoss = actor.flags.dorso_oscuro?.isBossSession;

            if (!isBoss) {
                const coste = item.system.costeEnergia || 0;
                const energiaActual = actor.system.energia.value || 0;

                if (energiaActual < coste) {
                    ui.notifications.error(`¡No tienes energía! "${item.name}" cuesta ${coste}⚡ y tienes ${energiaActual}⚡.`);
                    return false;
                }

                const aporteInmediato = item.type === "carta_poder" ? (item.system.energiaAportada || 0) : 0;
                let nuevaEnergia = actor.system.energia.value - coste + aporteInmediato;
                await actor.update({"system.energia.value": Math.max(0, nuevaEnergia)});
            } else {
                ChatMessage.create({
                    speaker: { alias: "SISTEMA" },
                    content: `<b style="color: #ff4444;">¡La Criatura coloca una carta oculta sobre la mesa!</b>`
                });
            }

            // Movemos la carta
            await hand.pass(enJuego, [cardInHand.id]);
            cardPassed = true;
        }


        // --- 2. CONSTRUCCIÓN DEL TOKEN ---
        if (item.type === "carta_alma") {

            // --- A) EL ALMA DE LA CRIATURA DEL DJ ---
            if (actor.flags.dorso_oscuro?.isBossSession) {
                const reversoPorDefecto = "systems/dorso_oscuro/assets/cartas/reverso_carta1.png";
                let reverso = data.backImg || actor.getFlag("dorso_oscuro", "dorsoUrl") || reversoPorDefecto;

                if (item.system.esCriatura && item.system.idCriatura) {
                    // Si es una criatura, construimos la ruta automáticamente
                    reverso = `modules/dorso_oscuro_aventura1/cartas/criaturas/${item.system.idCriatura}_dorso_cartas.webp`;
                }

                const estaOculta = data.faceDown || false;

                const tokenData = await actor.getTokenDocument({
                    name: estaOculta ? "Criatura Oculta" : `❤️ ${item.system.vida.value}  |  ⚡ ${actor.system.energia.value}  |  ${item.name}`,
                    texture: { src: estaOculta ? reverso : item.img, rotation: rotation },
                    width: width,
                    height: height,
                    rotation: rotation,
                    x: data.x - (canvas.grid.size * width) / 2,
                    y: data.y - (canvas.grid.size * height) / 2,
                    actorLink: true,
                    lockRotation: true,
                    displayName: CONST.TOKEN_DISPLAY_MODES.ALWAYS,
                    displayBars: CONST.TOKEN_DISPLAY_MODES.NONE,
                    // ¡Añadimos estos flags vitales!
                    flags: {
                        dorso_oscuro: {
                            isCard: true,
                            type: item.type,
                            actorId: actor.id,
                            itemId: item.id,
                            isFaceDown: estaOculta,
                            imgReal: item.img,
                            nombreReal: item.name,
                            reverso: reverso
                        }
                    }
                });

                await canvas.scene.createEmbeddedDocuments("Token", [tokenData]);

            } else {
                // --- B) EL ALMA DE LOS JUGADORES (Actor temporal) ---
                let folderId = null;


                const tempActorData = {
                    name: `[Alma] ${item.name} (${actor.name})`,
                    type: "personaje",
                    img: item.img,
                    folder: folderId, // Si es un jugador, se queda en null (va al raíz directo)
                    system: {
                        hp: { value: item.system.vida.value, max: item.system.vida.max },
                        energia: { value: actor.system.energia.value, max: 7 }
                    },
                    prototypeToken: {
                        texture: { src: item.img, rotation: rotation },
                        width: width,
                        height: height,
                        displayName: CONST.TOKEN_DISPLAY_MODES.ALWAYS,
                        displayBars: CONST.TOKEN_DISPLAY_MODES.ALWAYS,
                        actorLink: true,
                        bar1: { attribute: "system.hp" },
                        bar2: { attribute: "system.energia" }
                    },
                    flags: { dorso_oscuro: { isTempAlma: true, ownerId: actor.id } },
                    // Heredamos los permisos del jugador para que sea el dueño legítimo
                    ownership: actor.ownership
                };

                const tempActor = await Actor.create(tempActorData);


                const tokenData = await tempActor.getTokenDocument({
                    name: `❤️ ${item.system.vida.value}  |  ⚡ ${actor.system.energia.value}  |  ${item.name}`,
                    x: data.x - (canvas.grid.size * width) / 2,
                    y: data.y - (canvas.grid.size * height) / 2,
                    width: width,
                    height: height,
                    rotation: rotation,
                    actorLink: true,
                    lockRotation: true,
                    displayName: CONST.TOKEN_DISPLAY_MODES.ALWAYS,
                    displayBars: CONST.TOKEN_DISPLAY_MODES.NONE,
                    flags: { dorso_oscuro: { isCard: true, type: item.type, actorId: actor.id, itemId: item.id, imgReal: item.img, nombreReal: item.name } }
                });

                await canvas.scene.createEmbeddedDocuments("Token", [tokenData]);
            }

        } else {
            // C) CARTAS NORMALES (Poderes y Objetos)...
            // --- GESTIÓN DE DORSOS ---
            const reversoPorDefecto = "systems/dorso_oscuro/assets/cartas/reverso_carta1.webp";
            let reverso = data.backImg || reversoPorDefecto;

            // --- Dorso para Cartas de Equipo ---
            if (item.type === "carta_equipo") {
                if (item.system.formato === "horizontal") {
                    reverso = "systems/dorso_oscuro/assets/cartas/reverso_equipo.webp";
                } else {
                    // Si queremos cambiar el dorso vertical, lo cambiamos aquí, por ahora usamos el de carta normal
                    reverso = "systems/dorso_oscuro/assets/cartas/reverso_equipo.webp";
                }
            }else if (item.system.esDeCriatura && item.system.idCriatura) {
                // Si es una criatura, construimos la ruta automáticamente
                reverso = `modules/dorso_oscuro_aventura1/cartas/criaturas/${item.system.idCriatura}_dorso_cartas.webp`;
            }


            const estaOculta = data.faceDown || false;

            let tokenName = estaOculta ? "Carta Oculta" : item.name;

            // --- ¿Es una Carta con Vida de base (Objeto o Poder)? ---
            if (item.system.vida && item.system.vida.max > 0) {
                // Al bajarla, le rellenamos la vida al máximo
                await item.update({"system.vida.value": item.system.vida.max});
                if (!estaOculta) {
                    tokenName = `❤️ ${item.system.vida.max}  |  ${item.name}`;
                }
            }


            const tokenData = {
                name: tokenName,
                texture: { src: estaOculta ? reverso : item.img, rotation: rotation },
                width: width,
                height: height,
                rotation: rotation,
                x: data.x - (canvas.grid.size * width) / 2,
                y: data.y - (canvas.grid.size * height) / 2,

                // --- MEJORA DE PERMISOS Y VÍNCULO ---
                actorId: actor ? actor.id : null, // Vinculamos el personaje en la raíz
                actorLink: false,                // IMPORTANTE: Unlinked para que cada carta sea independiente
                ownership: actor ? actor.ownership : { default: 0 }, // Hereda quién es el dueño del personaje

                lockRotation: true,
                displayName: CONST.TOKEN_DISPLAY_MODES.ALWAYS,
                displayBars: CONST.TOKEN_DISPLAY_MODES.NONE,
                flags: {
                    dorso_oscuro: {
                        isCard: true,
                        itemId: item.id,
                        actorId: actor ? actor.id : null,
                        type: item.type,
                        isFaceDown: estaOculta,
                        imgReal: item.img,
                        nombreReal: item.name,
                        reverso: reverso
                    }
                }
            };
            await canvas.scene.createEmbeddedDocuments("Token", [tokenData]);



        }

        // --- 3. ACTUALIZAR HUD AL FINAL ---
        // ¡Este era el fallo! Al ponerlo aquí garantizamos que el token YA existe en la mesa antes de calcular.
        if (actor && (cardPassed || item.type === "carta_alma")) {
            const hud = Object.values(ui.windows).find(w => w.id === "mano-hud" && w.actor?.id === actor.id);
            if (hud) hud.render(true);
        }

        return false;
    });

    // --- INTERCEPTAR DOBLE CLIC EN CARTAS DEL TABLERO PARA ABRIR LA IMAGEN EN GRANDE ---
    const originalTokenOnClickLeft2 = Token.prototype._onClickLeft2;
    Token.prototype._onClickLeft2 = function(event) {
        const flags = this.document.flags?.dorso_oscuro;
        if (flags && flags.isCard) {
            const estaOculta = flags.isFaceDown;
            const imagen = (estaOculta && !game.user.isGM)
                ? (this.document.texture?.src || flags.reverso)
                : (flags.imgReal || this.document.texture?.src);
            const titulo = (estaOculta && !game.user.isGM)
                ? "Carta Oculta"
                : (flags.nombreReal || this.document.name);

            if (imagen) {
                new ImagePopout(imagen, {
                    title: titulo,
                    shareable: true
                }).render(true);
            }
            return;
        }
        return originalTokenOnClickLeft2.call(this, event);
    };

    // --- BLOQUEAR ROTACIÓN AL MOVER CARTAS PERO RESPETAR ORIENTACIÓN FIJA (HORIZONTAL/VERTICAL) ---
    const originalRefreshRotation = Token.prototype._refreshRotation;
    Token.prototype._refreshRotation = function() {
        if (this.document?.flags?.dorso_oscuro?.isCard) {
            if (this.mesh) {
                this.mesh.rotation = ((this.document.rotation || 0) * Math.PI) / 180;
            }
            return;
        }
        return originalRefreshRotation.call(this);
    };

// --- INTERCEPTAR BORRADO DE TOKENS (Pasar de En Juego a Descarte o Eliminadas) ---
    Hooks.on("deleteToken", async (tokenDocument, options, userId) => {

        // Ignoramos si es limpieza total (DJ cerrando tablero) o si estamos devolviendo a la mano
        if (options.limpiezaTotal || options.devolviendoMano) return;
        // Si es el DJ cerrando el tablero, ignoramos el proceso porque las pilas van a desaparecer.
        if (options.limpiezaTotal) return;

        // Solo ejecuta esto el jugador que ha borrado el token, para no duplicar acciones
        if (game.user.id !== userId) return;

        const flags = tokenDocument.flags.dorso_oscuro;
        if (flags && flags.isCard && flags.type !== "carta_alma") {
            const actor = game.actors.get(flags.actorId);
            if (!actor) return;

            const enJuego = game.cards.get(actor.system.enJuegoId);
            const discard = game.cards.get(actor.system.discardId);
            const eliminadas = game.cards.get(actor.system.eliminadasId); // Traemos la pila de eliminadas

            if (enJuego && discard && eliminadas) {
                // Buscamos la carta física en la pila "En Juego"
                const card = enJuego.cards.find(c => c.flags.dorso_oscuro?.itemId === flags.itemId);

                // Buscamos los datos originales de la carta en la ficha del personaje
                const item = actor.items.get(flags.itemId);

                if (card && item) {

                    // EL GRAN FILTRO: ¿Debe desaparecer?
                    let debeDesaparecer = item.system.desaparece;
                    const isBoss = actor.flags.dorso_oscuro?.isBossSession;

                    if (isBoss) {
                        // LA REGLA DE LA CRIATURA: Sus cartas NUNCA se destierran.
                        debeDesaparecer = false;
                    } else {
                        // Si es jugador y era una carta con Vida (>0 de base) y muere, va a Eliminadas.
                        if (item.system.vida && item.system.vida.max > 0) {
                            debeDesaparecer = true;
                        }
                    }

                    if (debeDesaparecer) {
                        await card.pass(eliminadas); // A la fosa común (Jugadores)
                    } else {
                        await card.pass(discard);    // Al descarte normal (Criatura / Cartas normales)
                    }



                    // Refrescamos el HUD para que se actualicen los números
                    const hud = Object.values(ui.windows).find(w => w.id === "mano-hud" && w.actor?.id === actor.id);
                    if (hud) hud.render(true);
                }
            }
        }
    });

    // --- BOTÓN DE ACCESO RÁPIDO A LA MESA DE JUEGO (FOUNDRY V14) ---
    Hooks.on("getSceneControlButtons", (controls) => {
        const tokenControls = controls.tokens;

        // --- BOTÓN EXCLUSIVO DEL DJ ---
        if (game.user.isGM) {
            const botonDJ = {
                name: "panel-dj",
                title: "Panel del Director",
                icon: "fas fa-dragon", // Un dragón para diferenciarlo
                button: true,
                onClick: () => {
                    new DJHUD().render(true);
                }
            };
            const botonMercader = {
                name: "panel-mercader",
                title: "El Mercader",
                icon: "fas fa-store",
                button: true,
                onClick: () => { new MercaderHud().render(true); }
            };
            const botonSolicitarTirada = {
                name: "solicitar-tirada",
                title: "Solicitar Tirada",
                icon: "fas fa-dice-d20",
                button: true,
                onClick: () => { abrirDialogoSolicitarTirada(); }
            };
            const botonTransicionOnirica = {
                name: "transicion-onirica",
                title: "Transición al Mundo Onírico (Sombras del Dorso)",
                icon: "fas fa-cloud-moon",
                button: true,
                onClick: () => {
                    if (typeof window.lanzarTransicionOniricaDorso === "function") {
                        window.lanzarTransicionOniricaDorso({ broadcast: true });
                    }
                }
            };

            // Inyectamos de forma segura según la arquitectura (igual que el otro)
            if (Array.isArray(tokenControls.tools)) {
                if (!tokenControls.tools.find(t => t.name === "panel-dj")) tokenControls.tools.push(botonDJ);
                if (!tokenControls.tools.find(t => t.name === "panel-mercader")) tokenControls.tools.push(botonMercader);
                if (!tokenControls.tools.find(t => t.name === "solicitar-tirada")) tokenControls.tools.push(botonSolicitarTirada);
                if (!tokenControls.tools.find(t => t.name === "transicion-onirica")) tokenControls.tools.push(botonTransicionOnirica);
            } else {
                if (!tokenControls.tools["panel-dj"]) tokenControls.tools["panel-dj"] = botonDJ;
                if (!tokenControls.tools["panel-mercader"]) tokenControls.tools["panel-mercader"] = botonMercader;
                if (!tokenControls.tools["solicitar-tirada"]) tokenControls.tools["solicitar-tirada"] = botonSolicitarTirada;
                if (!tokenControls.tools["transicion-onirica"]) tokenControls.tools["transicion-onirica"] = botonTransicionOnirica;
            }
        }

        if (tokenControls && tokenControls.tools) {

            const botonMesa = {
                name: "abrir-mesa",
                title: "Mesa de Juego",
                icon: "fas fa-gamepad",
                button: true,
                // ¡CAMBIO CLAVE! Añadimos 'async' aquí
                onClick: async () => {
                    const actor = game.user.character;
                    if (actor) {
                        // Si no tiene mazo, lo generamos automáticamente
                        if (!actor.system.deckId) {
                            ui.notifications.info("Generando tu Mesa de Juego por primera vez. Un momento...");

                            try {
                                // Llamamos a la función mágica de tu ficha de personaje "por debajo"
                                if (typeof actor.sheet._registrarMazoDeJuego === 'function') {
                                    await actor.sheet._registrarMazoDeJuego();

                                    // Le damos medio segundo a la base de datos para asentar los IDs
                                    await new Promise(resolve => setTimeout(resolve, 500));

                                    // Abrimos la mesa
                                    new ManoHUD(actor).render(true);
                                } else {
                                    ui.notifications.error("No se pudo autogenerar. Por favor, abre tu ficha de personaje manualmente.");
                                }
                            } catch (error) {
                                console.error("Dorso Oscuro | Error al autogenerar mazos:", error);
                                ui.notifications.error("Hubo un error al crear las cartas. Ábrelo desde tu ficha.");
                            }
                        } else {
                            // Si ya tiene mazo, abre la mesa del tirón
                            new ManoHUD(actor).render(true);
                        }
                    } else {
                        ui.notifications.error("Tu cuenta no tiene personaje asignado.");
                    }
                }
            };

            if (Array.isArray(tokenControls.tools)) {
                if (!tokenControls.tools.find(t => t.name === "abrir-mesa")) {
                    tokenControls.tools.push(botonMesa);
                }
            } else {
                if (!tokenControls.tools["abrir-mesa"]) {
                    tokenControls.tools["abrir-mesa"] = botonMesa;
                }
            }
        }
    });

    Hooks.once("ready", async () => {
        inicializarSistemaTiradasSolicitadas();


        // ==========================================
        // AUTO-CONFIGURACIÓN DE PERMISOS
        // ==========================================
        if (game.user.isGM && !game.settings.get("dorso_oscuro", "permisosConfigurados")) {
            console.log("Dorso Oscuro | Otorgando permisos por defecto a los jugadores...");

            // Obtenemos los permisos nativos de la base de datos de Foundry (Clonados para modificarlos seguros)
            const permisosCore = foundry.utils.deepClone(game.settings.get("core", "permissions"));
            const rolJugador = CONST.USER_ROLES.PLAYER; // El ID nativo del rol de Jugador (1)

            // Las claves nativas de Foundry para los permisos que necesitas
            const permisosRequeridos = [
                "ACTOR_CREATE",  // Create Actor
                "ITEM_CREATE",   // Create Card
                "CARDS_CREATE",  // Create Card
                "TOKEN_CREATE",  // Create Token
                "TOKEN_DELETE"   // Delete Token
            ];

            let actualizado = false;

            for (const perm of permisosRequeridos) {
                // Si el permiso existe en el mundo y el jugador no lo tiene
                if (permisosCore[perm] && !permisosCore[perm].includes(rolJugador)) {
                    permisosCore[perm].push(rolJugador);
                    actualizado = true;
                }
                // Si el permiso aún no se ha inicializado en la BD de Foundry, lo creamos para todos los roles
                else if (!permisosCore[perm]) {
                    permisosCore[perm] = [
                        CONST.USER_ROLES.PLAYER,
                        CONST.USER_ROLES.TRUSTED,
                        CONST.USER_ROLES.ASSISTANT,
                        CONST.USER_ROLES.GAMEMASTER
                    ];
                    actualizado = true;
                }
            }

            // Si hemos modificado algo, lo subimos a la base de datos de golpe
            if (actualizado) {
                await game.settings.set("core", "permissions", permisosCore);
                console.log("Dorso Oscuro | Permisos básicos de jugador configurados.");
            }

            // Marcamos para que no vuelva a sobreescribir si el DJ decide quitarlos luego a mano
            await game.settings.set("dorso_oscuro", "permisosConfigurados", true);
        }

        // ==========================================
        // AUTO-IMPORTACIÓN Y ORDENACIÓN DE COMPENDIOS
        // ==========================================
        if (game.user.isGM && !game.settings.get("dorso_oscuro", "importacionBaseRealizada")) {
            console.log("Dorso Oscuro | Primera ejecución detectada. Creando árbol de carpetas e importando...");
            ui.notifications.info("Dorso Oscuro: Inicializando y ordenando cartas base. Un momento...");

            // 1. CREACIÓN DE LA ESTRUCTURA ANIDADA (CARTAS)
            // Carpeta Raíz: CARTAS
            let folderCartas = game.folders.find(f => f.name === "CARTAS INICIALES" && f.type === "Item");
            if (!folderCartas) {
                folderCartas = await Folder.create({ name: "CARTAS INICIALES", type: "Item", color: "#543da9" });
            }

            // Subcarpeta: Almas iniciales (Hija de CARTAS)
            let folderAlmas = game.folders.find(f => f.name === "Almas iniciales" && f.type === "Item" && (f.folder === folderCartas.id || f.folder?.id === folderCartas.id));
            if (!folderAlmas) {
                folderAlmas = await Folder.create({ name: "Almas iniciales", type: "Item", folder: folderCartas.id, color: "#543da9" });
            }

            // Subcarpeta: Poderes y Objetos (Hija de CARTAS)
            let folderPoderesObjetos = game.folders.find(f => f.name === "Poderes y Objetos" && f.type === "Item" && (f.folder === folderCartas.id || f.folder?.id === folderCartas.id));
            if (!folderPoderesObjetos) {
                folderPoderesObjetos = await Folder.create({ name: "Poderes y Objetos", type: "Item", folder: folderCartas.id, color: "#543da9" });
            }

            // Subcarpeta: Iniciales (Hija de Poderes y Objetos)
            let folderIniciales = game.folders.find(f => f.name === "Inicial" && f.type === "Item" && (f.folder === folderPoderesObjetos.id || f.folder?.id === folderPoderesObjetos.id));
            if (!folderIniciales) {
                folderIniciales = await Folder.create({ name: "Inicial", type: "Item", folder: folderPoderesObjetos.id, color: "#543da9" });
            }

            // Subcarpeta: Poderes (Hija de Iniciales)
            let folderPoderes = game.folders.find(f => f.name === "Poderes" && f.type === "Item" && (f.folder === folderIniciales.id || f.folder?.id === folderIniciales.id));
            if (!folderPoderes) {
                folderPoderes = await Folder.create({ name: "Poderes", type: "Item", folder: folderIniciales.id, color: "#543da9" });
            }

            // Subcarpeta: Objetos (Hija de Iniciales)
            let folderObjetos = game.folders.find(f => f.name === "Objetos" && f.type === "Item" && (f.folder === folderIniciales.id || f.folder?.id === folderIniciales.id));
            if (!folderObjetos) {
                folderObjetos = await Folder.create({ name: "Objetos", type: "Item", folder: folderIniciales.id, color: "#543da9" });
            }


            // 2. PROCESADO E IMPORTACIÓN DE COMPENDIOS
            const compendiosAImportar = [
                "dorso_oscuro.habilidades",
                "dorso_oscuro.cartas-base",
                "dorso_oscuro.armas"
            ];

            for (let packId of compendiosAImportar) {
                const pack = game.packs.get(packId);
                if (!pack) continue;

                const documentosCompendio = await pack.getDocuments();
                if (documentosCompendio.length === 0) continue;

                // CASO A: El compendio de Cartas Base se ordena de forma inteligente
                if (packId === "dorso_oscuro.cartas-base") {
                    const datosCartas = documentosCompendio.map(doc => {
                        let obj = doc.toObject();

                        // Discriminamos por tipo de ítem para asignar la subcarpeta correcta
                        if (obj.type === "carta_alma") {
                            obj.folder = folderAlmas.id;
                        } else if (obj.type === "carta_poder") {
                            obj.folder = folderPoderes.id;
                        } else if (obj.type === "carta_objeto") {
                            obj.folder = folderObjetos.id;
                        } else {
                            // Por si acaso en el futuro añades equipo u otros tipos base a las cartas
                            obj.folder = folderCartas.id;
                        }
                        return obj;
                    });

                    await Item.createDocuments(datosCartas);
                }
                // CASO B: Habilidades y Armas mantienen su carpeta raíz limpia como antes
                else {
                    // Forzamos el nombre a MAYÚSCULAS
                    const nombreCarpeta = pack.metadata.label.toUpperCase();

                    let folderNormal = game.folders.find(f => f.name === nombreCarpeta && f.type === "Item");
                    if (!folderNormal) {
                        folderNormal = await Folder.create({
                            name: nombreCarpeta,
                            type: "Item",
                            color: "#4a3424"
                        });
                    }

                    const datosNormales = documentosCompendio.map(doc => {
                        let obj = doc.toObject();
                        obj.folder = folderNormal.id;
                        return obj;
                    });

                    await Item.createDocuments(datosNormales);
                }
            }

            // Guardamos el estado para evitar duplicidades en el futuro
            await game.settings.set("dorso_oscuro", "importacionBaseRealizada", true);
            ui.notifications.info("¡Estructura de CARTAS generada e importada con éxito!");
        }

        // --- APAGAR ROTACIÓN AUTOMÁTICA DEL CORE (V13/V14) ---
        // Solo lo ejecuta el DJ para no saturar la base de datos con los jugadores
        if (game.user.isGM) {
            const settingKey = "automaticTokenRotation"; // El nombre interno del ajuste

            // Comprobamos que el ajuste existe en esta versión de Foundry
            if (game.settings.settings.has(`core.${settingKey}`)) {
                // Si está encendido (true), lo apagamos a la fuerza
                if (game.settings.get("core", settingKey) === true) {
                    await game.settings.set("core", settingKey, false);
                    console.log("Dorso Oscuro | Ajuste del Core: Rotación automática desactivada nativamente.");
                }
            }
        }

        // ==========================================
        // AUTO-IMPORTACIÓN DE TABLEROS DE JUEGO (Scenes)
        // ==========================================
        if (game.user.isGM && !game.settings.get("dorso_oscuro", "importacionTablerosRealizada")) {
            console.log("Dorso Oscuro | Importando tableros base...");
            const packEscenas = game.packs.get("dorso_oscuro.tableros-core");

            if (packEscenas) {
                const escenasCompendio = await packEscenas.getDocuments();

                if (escenasCompendio.length > 0) {

                    // 1. CREAMOS O BUSCAMOS LA CARPETA PARA LOS TABLEROS
                    let folderEscenas = game.folders.find(f => f.name === "TABLEROS" && f.type === "Scene");
                    if (!folderEscenas) {
                        folderEscenas = await Folder.create({
                            name: "TABLEROS",
                            type: "Scene",
                            color: "#8b0000"
                        });
                    }

                    // 2. CONVERTIMOS LOS DATOS Y ASIGNAMOS LA CARPETA
                    const escenasData = escenasCompendio.map(e => {
                        let obj = e.toObject();

                        // ¡Corregido! Asignamos el ID de la carpeta que acabamos de crear/buscar
                        obj.folder = folderEscenas.id;

                        // ANULAMOS la miniatura corrupta que viene del compendio
                        obj.thumb = null;
                        return obj;
                    });

                    // 3. CREAMOS LAS ESCENAS EN EL MUNDO
                    const escenasImportadas = await Scene.createDocuments(escenasData);

                    // 4. FORZAMOS LA GENERACIÓN DE MINIATURAS EN EL NUEVO MUNDO
                    ui.notifications.info("Dorso Oscuro: Generando miniaturas de los tableros. Un momento...");
                    for (let escena of escenasImportadas) {
                        try {
                            // Obligamos a Foundry a crear el thumbnail nativo usando el fondo de la escena
                            const thumbData = await escena.createThumbnail();
                            if (thumbData && thumbData.thumb) {
                                await escena.update({ thumb: thumbData.thumb });
                            }
                        } catch (error) {
                            console.warn(`Dorso Oscuro | No se pudo generar la miniatura de ${escena.name}`, error);
                        }
                    }
                    // 5. ACTIVAR EL TABLERO DE INICIO
                    // Pon aquí el nombre exacto de la escena que quieres cargar
                    const nombreEscenaInicio = "Tablero de Juego";

                    // Busca la escena por su nombre, o coge la primera por defecto si no la encuentra
                    const escenaInicio = escenasImportadas.find(e => e.name === nombreEscenaInicio) || escenasImportadas[0];

                    if (escenaInicio) {
                        await escenaInicio.activate();
                        ui.notifications.info(`Dorso Oscuro: Tablero '${escenaInicio.name}' activado con éxito.`);
                    }
                    await game.settings.set("dorso_oscuro", "importacionTablerosRealizada", true);
                }
            }
        }

    });

    // --- ACTUALIZACIÓN REACTIVA GLOBAL ---
    const refrescarInterfaces = (documento) => {
        // 1. Refresca el panel del DJ siempre
        const djHud = Object.values(ui.windows).find(w => w.id === "dj-hud");
        if (djHud) djHud.render(false);

        // 2. ¿A quién pertenece este documento que acaba de cambiar?
        let actorId = null;

        if (documento) {
            if (documento.documentName === "Actor") {
                actorId = documento.id;
            } else if (documento.documentName === "Item" && documento.parent) {
                actorId = documento.parent.id;
            } else if (documento.documentName === "Card" || documento.documentName === "Cards") {
                // Si es una Carta, su "padre" es la pila (Mano, Mazo...). Si es la Pila entera, es el documento en sí.
                const pilaDeCartas = documento.documentName === "Card" ? documento.parent : documento;

                // Buscamos qué personaje de la partida tiene esta pila asignada en su ficha
                const dueño = game.actors.find(a =>
                    a.system.deckId === pilaDeCartas.id ||
                    a.system.handId === pilaDeCartas.id ||
                    a.system.discardId === pilaDeCartas.id ||
                    a.system.eliminadasId === pilaDeCartas.id ||
                    a.system.enJuegoId === pilaDeCartas.id
                );

                if (dueño) actorId = dueño.id;
            }
        }

        // 3. Si hemos encontrado a su dueño, repintamos SU ventana de juego
        if (actorId) {
            const manoHud = Object.values(ui.windows).find(w => w.id === "mano-hud" && w.actor?.id === actorId);
            if (manoHud) manoHud.render(false); // repintado sin saltos de scroll
        }
    };

// Enganchamos todo al nuevo cazador unificado
    Hooks.on("updateActor", refrescarInterfaces);
    Hooks.on("updateItem", refrescarInterfaces);
    Hooks.on("createCard", refrescarInterfaces);
    Hooks.on("deleteCard", refrescarInterfaces);
    Hooks.on("updateCard", refrescarInterfaces);
    Hooks.on("updateCards", refrescarInterfaces);



    // --- PERSONALIZAR EL HUD DEL TOKEN (CARTAS Y GESTIÓN) ---
    Hooks.on("renderTokenHUD", (app, html, data) => {
        const $html = $(html);
        const tokenDoc = app.object?.document;
        if (!tokenDoc) return;
        const flags = tokenDoc.flags?.dorso_oscuro;

        if (!flags || !flags.isCard) return;

        // Limpieza nativa
        $html.find('.control-icon[data-action="combat"], .control-icon[data-action="target"], .control-icon[data-action="effects"], .control-icon[data-action="visibility"], .attribute.elevation').hide();

        // --- 3. BOTÓN DE REVELAR / OCULTAR (TOGGLE) ---
        if (game.user.isGM) {

            const esAlmaJugador = flags.type === "carta_alma" && tokenDoc.actor?.getFlag("dorso_oscuro", "isTempAlma");

            // Solo mostramos el botón si NO es el alma de un jugador
            // (Esto permite que las cartas normales y el Alma del Boss sigan teniendo el botón)
            if (!esAlmaJugador) {
                const icono = flags.isFaceDown ? "fa-eye" : "fa-eye-slash";
                const titulo = flags.isFaceDown ? "Revelar Carta" : "Ocultar Carta de nuevo";
                const color = flags.isFaceDown ? "#66ff66" : "#ffaa00";

                const btnToggle = $(`
                <div class="control-icon" title="${titulo}" style="border: 2px solid ${color}; border-radius: 5px; background: rgba(0,0,0,0.5);">
                    <i class="fas ${icono}" style="color: ${color};"></i>
                </div>
            `);

                $html.find('.col.right').prepend(btnToggle);

                btnToggle.click(async () => {
                    const nuevoEstado = !flags.isFaceDown;

                    // 1. Calculamos el dorso con lógica de respaldo
                    let dorsoFinal = flags.reverso || "systems/dorso_oscuro/assets/cartas/reverso_carta1.png";

                    // Si es equipo y no tiene el flag guardado, forzamos el suyo
                    if (flags.type === "carta_equipo") {
                        dorsoFinal = "systems/dorso_oscuro/assets/cartas/reverso_equipo.webp";
                    }

                    const nuevaImagen = nuevoEstado ? dorsoFinal : flags.imgReal;

                    // --- NUEVO: Construir título con vida si se está revelando ---
                    let nombreMostrado = flags.nombreReal;
                    const actor = game.actors.get(flags.actorId);
                    const item = actor?.items.get(flags.itemId);

                    // Si el objeto existe y tiene vida máxima > 0, lo pintamos con el formato
                    if (flags.isMercader) {
                        const precio = flags.costeEsencia || 0;
                        nombreMostrado = `💰 ${precio}  |  ${flags.nombreReal}`;
                    } else if (item && item.system.vida && item.system.vida.max > 0) {
                        nombreMostrado = `❤️ ${item.system.vida.value}  |  ${flags.nombreReal}`;
                    }

                    const nuevoNombre = nuevoEstado ? (flags.type === "carta_alma" ? "Criatura Oculta" : "Carta Oculta") : nombreMostrado;

                    await tokenDoc.update({
                        "name": nuevoNombre,
                        "texture.src": nuevaImagen,
                        "flags.dorso_oscuro.isFaceDown": nuevoEstado
                    });

                    app.close();
                });
            }

            // --- NUEVO: BOTÓN ENTREGAR CARTA (Solo para DJ y cartas del Mercader/Draft) ---
            if (flags.isGlobal) {
                const darBtn = $(`
                    <div class="control-icon" title="Entregar Carta a Jugador" style="border: 2px solid #00ccff; border-radius: 5px; background: rgba(0,20,50,0.8); margin-top: 5px;">
                        <i class="fas fa-hand-holding-magic" style="color: #00ccff;"></i>
                    </div>
                `);

                $html.find('.col.right').append(darBtn);

                darBtn.click(() => {

                    const jugadores = game.actors.filter(a =>
                        a.type === "personaje" &&
                        !a.flags.dorso_oscuro?.isBossSession &&
                        !a.flags.dorso_oscuro?.isPapelera &&
                        !a.system.esFichaMesa
                    );
                    if (jugadores.length === 0) return ui.notifications.warn("No hay jugadores en la partida.");

                    let options = jugadores.map(j => `<option value="${j.id}">${j.name}</option>`).join("");

                    new Dialog({
                        title: "Entregar Carta",
                        content: `
                            <div style="padding: 10px; background: rgba(0,0,0,0.3); border-radius: 5px; border: 1px solid #333; margin-bottom: 10px;">
                                <p style="text-align:center; color: #d4c4a8; font-family: 'Kalam', cursive; font-size: 18px; margin-bottom: 15px; text-shadow: 1px 1px 3px black;">
                                    ¿A qué jugador quieres entregar esta carta?
                                </p>
                                <div class="form-group">
                                    <select id="jugador-destino" style="width: 100%; text-align: center; background: #111; color: #00ccff; border: 1px solid #00ccff; border-radius: 5px; padding: 6px; font-family: 'Kalam', cursive; font-size: 16px; cursor: pointer;">
                                        ${options}
                                    </select>
                                </div>
                            </div>
                        `,
                        buttons: {
                            dar: {
                                icon: "<i class='fas fa-magic'></i>",
                                label: "Entregar",
                                callback: async (dHtml) => {
                                    const actorId = dHtml.find('#jugador-destino').val();
                                    const actor = game.actors.get(actorId);
                                    const itemOriginal = game.items.get(flags.itemId);

                                    if (actor && itemOriginal) {
                                        await actor.createEmbeddedDocuments("Item", [itemOriginal.toObject()]);
                                        await canvas.scene.deleteEmbeddedDocuments("Token", [tokenDoc.id]);
                                        ui.notifications.info(`Carta entregada con éxito a ${actor.name}.`);
                                    }
                                }
                            }
                        },
                        default: "dar"
                    }, { width: 350, classes: ["dorso_oscuro"] }).render(true);
                });
            }
        }

        if (flags.type === "carta_alma") return;

        // Botones de descarte para cartas normales
        const btnDescarte = $(`<div class="control-icon" title="Descarte"><i class="fas fa-trash-can" style="color: #aaa;"></i></div>`);
        const btnEliminadas = $(`<div class="control-icon" title="Destierro"><i class="fas fa-ban" style="color: #ff4444;"></i></div>`);
        $html.find('.col.left').append(btnDescarte);
        $html.find('.col.right').append(btnEliminadas);

        btnDescarte.click(async () => {

            const enJuego = game.cards.get(actor.system.enJuegoId);
            const descarte = game.cards.get(actor.system.discardId);
            if (!enJuego || !descarte) return ui.notifications.error("Faltan las pilas de cartas.");

            const card = enJuego.cards.find(c => c.flags.dorso_oscuro?.itemId === flags.itemId);

            if (card) {
                await enJuego.pass(descarte, [card.id]);
                await tokenDoc.delete({ devolviendoMano: true });
                ui.notifications.info("Carta descartada.");
            }else{
                ui.notifications.info("No se ha encontrado la carta.");
            }


        });

        btnEliminadas.click(async () => {

            const enJuego = game.cards.get(actor.system.enJuegoId);
            const eliminadas = game.cards.get(actor.system.eliminadasId);
            if (!enJuego || !eliminadas) return ui.notifications.error("Faltan las pilas de cartas.");

            const card = enJuego.cards.find(c => c.flags.dorso_oscuro?.itemId === flags.itemId);

            if (card) {
                await enJuego.pass(eliminadas, [card.id]);
                await tokenDoc.delete({ devolviendoMano: true });
                ui.notifications.info("Carta descartada.");
            }else{
                ui.notifications.info("No se ha encontrado la carta.");
            }
        });
        // --- 4. BOTONES DINÁMICOS Y GESTIÓN DE MANO ---
        const actor = game.actors.get(flags.actorId);
        const item = actor?.items.get(flags.itemId);

        // Si el token es nuestro, tiene un ítem válido y es una carta jugable (Poder u Objeto)
        if (actor && actor.isOwner && item && (item.type === "carta_poder" || item.type === "carta_objeto")) {

            // --- BOTÓN DE DEVOLVER A LA MANO ---
            const btnDevolver = $(`
                <div class="control-icon" title="Devolver a la Mano (Reembolsa Energía)" style="border: 2px solid #66ff66; border-radius: 5px; background: rgba(0,50,0,0.8); margin-top: 5px;">
                    <i class="fas fa-undo" style="color: #66ff66;"></i>
                </div>
            `);
            $html.find('.col.left').append(btnDevolver); // Lo ponemos a la izquierda, debajo del descarte

            btnDevolver.click(async () => {
                const enJuego = game.cards.get(actor.system.enJuegoId);
                const mano = game.cards.get(actor.system.handId);

                if (!enJuego || !mano) return ui.notifications.error("Faltan las pilas de cartas.");

                const card = enJuego.cards.find(c => c.flags.dorso_oscuro?.itemId === flags.itemId);

                if (card) {
                    // 1. Devolver la carta a la Mano
                    await enJuego.pass(mano, [card.id]);

                    // 2. Revertir el cálculo de energía (solo si no es Boss)
                    const isBoss = actor.flags.dorso_oscuro?.isBossSession;
                    if (!isBoss) {
                        const coste = item.system.costeEnergia || 0;
                        const aporteInmediato = item.type === "carta_poder" ? (item.system.energiaAportada || 0) : 0;

                        // Hacemos exactamente la matemática inversa al dropCanvasData
                        let energiaDevuelta = actor.system.energia.value + coste - aporteInmediato;

                        // Topamos la energía para que no baje de 0 ni supere el 7 (o el máximo que tenga)
                        energiaDevuelta = Math.max(0, Math.min(actor.system.energia.max || 7, energiaDevuelta));
                        await actor.update({"system.energia.value": energiaDevuelta});
                    }

                    // 3. Borrar el Token de la mesa pasándole una señal especial para el Hook de borrado
                    await tokenDoc.delete({ devolviendoMano: true });

                    ui.notifications.info(`Carta devuelta a la mano. Energía restaurada.`);
                    app.close(); // Cierra el Token HUD
                } else {
                    ui.notifications.warn("La carta ya no está en juego.");
                }
            });

            // Forzamos la conversión a número por seguridad
            const maxMazo = Number(item.system.permiteBuscarMazo) || 0;
            const maxDescarte = Number(item.system.permiteBuscarDescarte) || 0;

            // Función creadora de botones y diálogos según el tipo
            const crearBotonBusqueda = (tipo, max, icono, color) => {
                if (max <= 0) return; // Si está a 0, ignoramos

                const titulo = tipo === "mazo" ? `Resolver: Buscar hasta ${max} cartas en el Mazo` : `Resolver: Recuperar hasta ${max} cartas del Descarte`;
                const btn = $(`
                    <div class="control-icon" title="${titulo}" style="border: 2px solid ${color}; border-radius: 5px; background: rgba(0,20,50,0.8);">
                        <i class="fas ${icono}" style="color: ${color};"></i>
                    </div>
                `);

                $html.find('.col.right').append(btn); // Lo apilamos a la derecha

                btn.click(async () => {
                    const mano = game.cards.get(actor.system.handId);
                    const pilaOrigen = game.cards.get(tipo === "mazo" ? actor.system.deckId : actor.system.discardId);

                    if (!mano || !pilaOrigen) return ui.notifications.error("Dorso Oscuro | Faltan las pilas de cartas del jugador.");

                    // En el mazo solo miramos las "availableCards", en el descarte miramos todas
                    const cartasDisponibles = tipo === "mazo" ? pilaOrigen.availableCards : pilaOrigen.cards.contents;

                    if (cartasDisponibles.length === 0) {
                        return ui.notifications.warn(`Tu pila de ${tipo} está vacía.`);
                    }

                    // Construimos la cuadrícula visual de cartas usando CSS GRID para mantener proporciones
                    let cardsHtml = `
                        <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 15px; margin-bottom: 15px; max-height: 450px; overflow-y: auto; padding: 15px; background: rgba(0,0,0,0.5); border-radius: 5px;">`;

                    cartasDisponibles.forEach(c => {
                        cardsHtml += `
                            <div class="search-card-option" data-card-id="${c.id}" title="${c.name}" style="position: relative; cursor: pointer; border: 2px solid transparent; border-radius: 5px; transition: all 0.2s;">
                                <img src="${c.faces[0].img}" style="width: 100%; border-radius: 3px; pointer-events: none; box-shadow: 0 4px 6px rgba(0,0,0,0.5); display: block;">
                                
                                <a class="view-card-btn" data-img="${c.faces[0].img}" data-name="${c.name}" title="Ver Carta en Grande" style="position: absolute; top: -8px; right: -8px; background: #003366; color: white; border: 1px solid #00ccff; border-radius: 50%; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; font-size: 13px; z-index: 10; box-shadow: 0 2px 4px rgba(0,0,0,0.8); transition: transform 0.2s;">
                                    <i class="fas fa-search-plus"></i>
                                </a>
                            </div>
                        `;
                    });

                    cardsHtml += `</div>
                    <p style="text-align: center; color: #d4c4a8; font-family: 'Kalam', cursive; font-size: 16px;">
                        Seleccionadas: <span id="contador-busqueda">0</span> / ${max}
                    </p>`;

                    let dialogBusqueda = new Dialog({
                        title: tipo === "mazo" ? "Búsqueda en el Mazo" : "Recuperar del Descarte",
                        content: cardsHtml,
                        buttons: {
                            confirmar: {
                                icon: '<i class="fas fa-check"></i>',
                                label: "Llevar a la Mano",
                                callback: async (htmlContent) => {
                                    const selectedIds = [];
                                    htmlContent.find('.search-card-option.selected').each(function() {
                                        selectedIds.push($(this).data('cardId'));
                                    });

                                    if (selectedIds.length > 0) {
                                        // Pasa el array de cartas seleccionadas a la mano
                                        await pilaOrigen.pass(mano, selectedIds);
                                        ui.notifications.info(`${selectedIds.length} carta(s) enviada(s) a tu mano con éxito.`);

                                        // Regla sagrada: ¡Si se mira el mazo, siempre se baraja después!
                                        if (tipo === "mazo") await pilaOrigen.shuffle();
                                        app.close(); // Cerramos el HUD del Token
                                    } else {
                                        ui.notifications.warn("No seleccionaste ninguna carta, acción cancelada.");
                                    }
                                }
                            },
                            cancelar: {
                                icon: '<i class="fas fa-times"></i>',
                                label: "Cancelar"
                            }
                        },
                        render: (htmlContent) => {
                            let seleccionadas = 0;

                            // 1. Lógica del botón de VER EN GRANDE
                            htmlContent.find('.view-card-btn').click(function(ev) {
                                ev.stopPropagation(); // MUY IMPORTANTE: Evita que al hacer clic en la lupa se seleccione la carta
                                const imgSrc = $(this).data('img');
                                const cardName = $(this).data('name');

                                new ImagePopout(imgSrc, {
                                    title: cardName,
                                    shareable: false // No hace falta compartirla al chat
                                }).render(true);
                            });

                            // Efecto hover para la lupa
                            htmlContent.find('.view-card-btn').hover(
                                function() { $(this).css({'transform': 'scale(1.15)', 'background': '#005599'}); },
                                function() { $(this).css({'transform': 'scale(1)', 'background': '#003366'}); }
                            );

                            // 2. Lógica de SELECCIÓN DE CARTA
                            htmlContent.find('.search-card-option').click(function() {
                                const isSelected = $(this).hasClass('selected');

                                if (isSelected) {
                                    // Deseleccionar
                                    $(this).removeClass('selected').css({'border-color': 'transparent', 'transform': 'scale(1)', 'opacity': '1'});
                                    seleccionadas--;
                                } else {
                                    // Seleccionar
                                    if (seleccionadas >= max) {
                                        return ui.notifications.warn(`El efecto de esta carta solo te permite elegir un máximo de ${max}.`);
                                    }
                                    $(this).addClass('selected').css({'border-color': color, 'transform': 'scale(0.95)', 'opacity': '0.6'});
                                    seleccionadas++;
                                }
                                // Actualizar contador en la UI
                                htmlContent.find('#contador-busqueda').text(seleccionadas);
                            });
                        },
                        default: "confirmar"
                    }, { width: 700, classes: ["dorso_oscuro"] }); // Hacemos el diálogo un pelín más ancho (700px)

                    dialogBusqueda.render(true);
                });
            };

            // Llamamos a la función constructora para ambos casos
            crearBotonBusqueda("mazo", maxMazo, "fa-search", "#00ccff");
            crearBotonBusqueda("descarte", maxDescarte, "fa-history", "#ffaa00");
        }
    });


    // --- NUEVO HOOK: Refrescar el Panel del DJ cuando un token cambia en mesa ---
    Hooks.on("updateToken", (token, changes) => {
        if (changes.flags?.dorso_oscuro || changes.texture) {
            const djHud = Object.values(ui.windows).find(w => w.id === "dj-hud");
            if (djHud) djHud.render(false);
        }
    });

    // --- IMÁGENES POR DEFECTO PARA TODOS LOS TIPOS DE ITEM ---
    Hooks.on("preCreateItem", (item, data, options, userId) => {
        // Verificamos si no tiene imagen o si trae la bolsa por defecto de Foundry
        if (!data.img || data.img === "icons/svg/item-bag.svg") {

            // Diccionario con las rutas de las imágenes para cada tipo de template.json
            const iconosPorDefecto = {
                "habilidad": "icons/svg/book.svg",
                "carta_alma": "icons/svg/aura.svg",
                "carta_poder": "icons/svg/card-joker.svg",
                "carta_objeto": "icons/svg/card-joker.svg",
                "carta_equipo": "icons/svg/shield.svg",
                "arma": "icons/svg/sword.svg",
                "objeto": "icons/svg/chest.svg"
            };

            // Si el tipo de ítem que estamos creando está en el diccionario, aplicamos su icono
            if (iconosPorDefecto[item.type]) {
                item.updateSource({ img: iconosPorDefecto[item.type] });
            }
        }
    });

});


/* ==========================================================================
   DECORACIÓN VISUAL DE SESIÓN: LOGO EL DORSO OSCURO, BARRAS NEÓN Y PAUSA
   ========================================================================== */

Hooks.once("init", () => {
    const LOGO_DORSO_PATH = "systems/dorso_oscuro/assets/logo_dorso_oscuro.png";

    game.settings.register("dorso_oscuro", "mostrarDecoracionNeon", {
        name: "Estética Visual Dorso Oscuro (Logo y Marco de Neón)",
        hint: "Muestra el logo de El Dorso Oscuro arriba a la izquierda, las barras sutiles de neón azul/morado en los bordes superior e inferior y la pantalla de pausa personalizada.",
        scope: "client",
        config: true,
        type: Boolean,
        default: true,
        onChange: () => {
            if (typeof window.aplicarDecoracionVisualDorsoOscuro === "function") {
                window.aplicarDecoracionVisualDorsoOscuro();
            }
        }
    });

    game.settings.register("dorso_oscuro", "mostrarIntroInicio", {
        name: "Mostrar Introducción de Dorso Oscuro al Entrar",
        hint: "Reproduce la animación del portal con audio e interferencias al cargar el mundo. Puedes desactivarla aquí o marcando «No volver a mostrar» durante la intro.",
        scope: "client",
        config: true,
        type: Boolean,
        default: true
    });

    function personalizarElementoPausa(rootEl = document) {
        const activo = game.settings?.get?.("dorso_oscuro", "mostrarDecoracionNeon") !== false;
        if (!activo) return;

        const pauseEl =
            (rootEl instanceof HTMLElement && rootEl.id === "pause" ? rootEl : null) ||
            rootEl?.querySelector?.("#pause") ||
            document.getElementById("pause");
        if (!pauseEl) return;

        pauseEl.classList.add("do-custom-pause");
        const img = pauseEl.querySelector("img");
        if (img) {
            img.src = LOGO_DORSO_PATH;
            img.classList.remove("fa-spin");
        }
        const caption = pauseEl.querySelector("figcaption, h3");
        if (caption) {
            caption.textContent = "EL DORSO OSCURO — EN PAUSA";
        }
    }

    function aplicarDecoracionVisualDorsoOscuro() {
        const activo = game.settings?.get?.("dorso_oscuro", "mostrarDecoracionNeon") !== false;
        document.body.classList.toggle("do-neon-theme-active", activo);

        if (!activo) {
            document.getElementById("do-neon-frame")?.remove();
            document.getElementById("do-brand-corner")?.remove();
            return;
        }

        // 1. Marco de barras finas de neón superior e inferior + viñeteado sutil
        if (!document.getElementById("do-neon-frame")) {
            const frame = document.createElement("div");
            frame.id = "do-neon-frame";
            frame.setAttribute("aria-hidden", "true");
            frame.innerHTML = `
                <div class="do-neon-bar do-neon-bar-top"></div>
                <div class="do-neon-bar do-neon-bar-bottom"></div>
                <div class="do-neon-vignette"></div>
            `;
            document.body.appendChild(frame);
        }

        // 2. Logo de El Dorso Oscuro arriba a la izquierda
        const nativeLogo = document.getElementById("logo");
        const nativeLogoVisible =
            nativeLogo &&
            nativeLogo.tagName === "IMG" &&
            window.getComputedStyle(nativeLogo).display !== "none";

        if (nativeLogoVisible) {
            nativeLogo.src = LOGO_DORSO_PATH;
            nativeLogo.classList.add("do-custom-logo");
            nativeLogo.removeAttribute("width");
            nativeLogo.removeAttribute("height");
        } else if (!document.getElementById("do-brand-corner")) {
            const brand = document.createElement("div");
            brand.id = "do-brand-corner";
            brand.className = "do-brand-corner";
            brand.setAttribute("aria-hidden", "true");
            brand.innerHTML = `<img src="${LOGO_DORSO_PATH}" alt="El Dorso Oscuro" class="do-custom-logo" />`;

            const uiLeftCol = document.getElementById("ui-left-column-1") || document.getElementById("ui-left");
            if (uiLeftCol) {
                uiLeftCol.prepend(brand);
            } else {
                brand.classList.add("is-fixed-fallback");
                document.body.appendChild(brand);
            }
        }

        // 3. Pantalla de Pausa personalizada
        personalizarElementoPausa(document);
    }

    window.aplicarDecoracionVisualDorsoOscuro = aplicarDecoracionVisualDorsoOscuro;

    Hooks.once("ready", () => {
        aplicarDecoracionVisualDorsoOscuro();
    });

    Hooks.on("renderPause", (app, html) => {
        const root = html instanceof HTMLElement ? html : html?.[0];
        personalizarElementoPausa(root || document);
    });
});


/* ==========================================================================
   BARRA DE NEÓN VERTICAL EN LA SEPARACIÓN DE LA BARRA DERECHA (#sidebar)
   ========================================================================== */

Hooks.once("ready", () => {
    let sidebarObserverInitialized = false;

    function syncSidebarVerticalNeonBar() {
        const activo = game.settings?.get?.("dorso_oscuro", "mostrarDecoracionNeon") !== false;
        const frame = document.getElementById("do-neon-frame");
        if (!activo || !frame) {
            document.getElementById("do-neon-sidebar-bar")?.remove();
            return;
        }

        let vBar = document.getElementById("do-neon-sidebar-bar");
        if (!vBar) {
            vBar = document.createElement("div");
            vBar.id = "do-neon-sidebar-bar";
            vBar.className = "do-neon-bar-sidebar";
            frame.appendChild(vBar);
        }

        const sidebar = document.getElementById("sidebar") || document.getElementById("ui-right");
        if (!sidebar) {
            vBar.style.display = "none";
            return;
        }

        const rect = sidebar.getBoundingClientRect();
        if (rect.width < 10 || rect.height < 40) {
            vBar.style.display = "none";
            return;
        }

        vBar.style.display = "block";
        vBar.style.left = `${Math.round(rect.left - 2)}px`;
        vBar.style.top = `${Math.round(rect.top)}px`;
        vBar.style.height = `${Math.round(rect.height)}px`;
    }

    window.syncSidebarVerticalNeonBar = syncSidebarVerticalNeonBar;

    // Envolver aplicarDecoracionVisualDorsoOscuro para que también actualice la barra vertical
    const origApply = window.aplicarDecoracionVisualDorsoOscuro;
    if (typeof origApply === "function") {
        window.aplicarDecoracionVisualDorsoOscuro = function () {
            origApply();
            syncSidebarVerticalNeonBar();
        };
    }

    syncSidebarVerticalNeonBar();
    setTimeout(syncSidebarVerticalNeonBar, 400);

    if (!sidebarObserverInitialized) {
        sidebarObserverInitialized = true;
        window.addEventListener("resize", () => requestAnimationFrame(syncSidebarVerticalNeonBar));

        const sidebar = document.getElementById("sidebar") || document.getElementById("ui-right");
        if (sidebar) {
            if (typeof ResizeObserver !== "undefined") {
                const ro = new ResizeObserver(() => requestAnimationFrame(syncSidebarVerticalNeonBar));
                ro.observe(sidebar);
            }
            if (typeof MutationObserver !== "undefined") {
                const mo = new MutationObserver(() => requestAnimationFrame(syncSidebarVerticalNeonBar));
                mo.observe(sidebar, { attributes: true, attributeFilter: ["class", "style"] });
            }
        }
    }

    Hooks.on("collapseSidebar", () => {
        setTimeout(syncSidebarVerticalNeonBar, 50);
        setTimeout(syncSidebarVerticalNeonBar, 320);
    });
});


/* ==========================================================================
   INTRO SPLASH DE ENTRADA A LA SESIÓN CON VÍDEO, AUDIO E INTERFERENCIAS
   ========================================================================== */

Hooks.once("ready", () => {
    const LOGO_DORSO_PATH = "systems/dorso_oscuro/assets/logo_dorso_oscuro.png";
    const VIDEO_INTRO_PATH = "systems/dorso_oscuro/assets/vid_intro.mp4";
    const AUDIO_INTRO_PATH = "systems/dorso_oscuro/assets/intro_dorso_oscuro.mp3";

    function mostrarIntroDorsoOscuro(forzar = false) {
        const activo = game.settings?.get?.("dorso_oscuro", "mostrarDecoracionNeon") !== false;
        const mostrarIntro = game.settings?.get?.("dorso_oscuro", "mostrarIntroInicio") !== false;
        if (!forzar && (!activo || !mostrarIntro)) return;

        document.getElementById("do-intro-splash")?.remove();

        const splash = document.createElement("div");
        splash.id = "do-intro-splash";
        splash.className = "do-intro-splash";
        splash.setAttribute("aria-hidden", "true");
        splash.title = "Haz clic para saltar la introducción";
        splash.innerHTML = `
            <div class="do-intro-backdrop"></div>
            <div class="do-intro-video-stage">
                <video
                    class="do-intro-video"
                    src="${VIDEO_INTRO_PATH}"
                    muted
                    playsinline
                    preload="auto"
                ></video>
                <div class="do-intro-video-vignette"></div>
                <div class="do-intro-crt-overlay"></div>
            </div>
            <div class="do-intro-logo-wrap">
                <img class="do-intro-logo-main" src="${LOGO_DORSO_PATH}" alt="" />
                <img class="do-intro-logo-glitch do-glitch-cyan" src="${LOGO_DORSO_PATH}" alt="" />
                <img class="do-intro-logo-glitch do-glitch-magenta" src="${LOGO_DORSO_PATH}" alt="" />
                <div class="do-intro-scanline"></div>
            </div>
            <div class="do-intro-controls">
                <label class="do-intro-dont-show" title="No volver a reproducir la intro automáticamente al cargar Foundry (puedes reactivarla en Ajustes)">
                    <input type="checkbox" class="do-intro-dont-show-chk" ${!mostrarIntro ? "checked" : ""} />
                    <span>No volver a mostrar</span>
                </label>
                <div class="do-intro-skip-hint">Clic para saltar</div>
            </div>
        `;
        document.body.appendChild(splash);

        // 1. Reproducir el vídeo a 1.15x para cubrir el arco completo de 10.4s en ~9.0s
        const videoEl = splash.querySelector(".do-intro-video");
        if (videoEl) {
            videoEl.playbackRate = 1.15;
            const playPromise = videoEl.play();
            if (playPromise && typeof playPromise.catch === "function") {
                playPromise.catch(() => {});
            }
        }

        // 2. Reproducir audio de introducción (El Dorso Oscuro + Rayo sutil)
        //    y silenciar temporalmente cualquier sonido de escena / playlist de Foundry hasta que termine la intro
        let introAudio = null;
        let unlockAudioHandler = null;
        let muteWatchInterval = null;
        const suspendedContexts = new Set();
        const savedGainNodes = new Map();
        const savedSoundGains = new Map();
        const mutedMediaElements = new Set();

        // Capturar el volumen de referencia ANTES de silenciar el audio de Foundry
        let introRefVol = 0.65;
        try {
            const ambientVol = game.settings?.get?.("core", "globalAmbientVolume");
            const interfaceVol = game.settings?.get?.("core", "globalInterfaceVolume");
            const playlistVol = game.settings?.get?.("core", "globalPlaylistVolume");
            const refVol = typeof interfaceVol === "number"
                ? interfaceVol
                : (typeof ambientVol === "number" ? ambientVol : playlistVol);
            if (typeof refVol === "number") {
                introRefVol = Math.max(0.15, Math.min(0.9, refVol));
            }
        } catch (_) {}

        const obtenerSonidosFoundryActivos = () => {
            const sounds = new Set();
            try {
                if (game.audio?.playing instanceof Map) {
                    for (const s of game.audio.playing.values()) {
                        if (s) sounds.add(s);
                    }
                }
            } catch (_) {}
            try {
                for (const pl of (game.playlists?.contents || [])) {
                    for (const ps of (pl.sounds?.contents || [])) {
                        if (ps?.sound) sounds.add(ps.sound);
                    }
                }
            } catch (_) {}
            try {
                for (const amb of (canvas?.sounds?.placeables || [])) {
                    if (amb?.sound) sounds.add(amb.sound);
                }
                if (canvas?.sounds?.weatherSound) {
                    sounds.add(canvas.sounds.weatherSound);
                }
            } catch (_) {}
            return sounds;
        };

        const silenciarAudioEscenaDuranteIntro = () => {
            // A) Suspender contextos WebAudio de Foundry (no afecta a new Audio() de la intro)
            try {
                const candidateContexts = [
                    game.audio?.context,
                    game.audio?.music?.context,
                    game.audio?.environment?.context,
                    game.audio?.interface?.context,
                    game.audio?.music,
                    game.audio?.environment,
                    game.audio?.interface
                ];
                for (const ctx of candidateContexts) {
                    if (ctx && typeof ctx.suspend === "function" && ctx.state === "running") {
                        suspendedContexts.add(ctx);
                        ctx.suspend().catch(() => {});
                    }
                }
            } catch (_) {}

            // B) Silenciar GainNodes maestros de canales de Foundry si existen
            try {
                const channelNodes = [
                    game.audio?.music,
                    game.audio?.environment,
                    game.audio?.interface,
                    game.audio?.music?.gain,
                    game.audio?.environment?.gain,
                    game.audio?.interface?.gain
                ];
                for (const node of channelNodes) {
                    const gainParam = node?.gain?.value !== undefined ? node.gain : (node?.value !== undefined ? node : null);
                    if (gainParam && typeof gainParam.value === "number") {
                        if (!savedGainNodes.has(gainParam) && gainParam.value > 0) {
                            savedGainNodes.set(gainParam, gainParam.value);
                        }
                        gainParam.value = 0;
                    }
                }
            } catch (_) {}

            // C) Silenciar instancias Sound activas (Playlists, AmbientSounds, Streaming HTMLAudioElements)
            try {
                for (const s of obtenerSonidosFoundryActivos()) {
                    const gParam = s?.gainNode?.gain || s?.gain;
                    if (gParam && typeof gParam.value === "number") {
                        if (!savedSoundGains.has(s) && gParam.value > 0) {
                            savedSoundGains.set(s, gParam.value);
                        }
                        gParam.value = 0;
                    }
                    const mediaEl = s?.element || s?.node || s?.container?.element;
                    if (mediaEl && mediaEl !== introAudio && typeof mediaEl.muted === "boolean") {
                        if (!mediaEl.muted) {
                            mutedMediaElements.add(mediaEl);
                            mediaEl.muted = true;
                        }
                    }
                }
            } catch (_) {}

            // D) Silenciar cualquier etiqueta <audio> del DOM ajena a la intro
            try {
                document.querySelectorAll("audio").forEach(el => {
                    if (el !== introAudio && !el.muted) {
                        mutedMediaElements.add(el);
                        el.muted = true;
                    }
                });
            } catch (_) {}
        };

        const restaurarAudioEscenaTrasIntro = () => {
            if (muteWatchInterval) {
                clearInterval(muteWatchInterval);
                muteWatchInterval = null;
            }

            // 1. Reanudar contextos WebAudio suspendidos
            for (const ctx of suspendedContexts) {
                try {
                    if (typeof ctx.resume === "function" && ctx.state === "suspended") {
                        ctx.resume().catch(() => {});
                    }
                } catch (_) {}
            }
            suspendedContexts.clear();

            // 2. Restaurar GainNodes de canales
            for (const [gainParam, origVal] of savedGainNodes.entries()) {
                try {
                    gainParam.value = origVal;
                } catch (_) {}
            }
            savedGainNodes.clear();

            // 3. Restaurar GainNodes de sonidos individuales
            for (const [s, origVal] of savedSoundGains.entries()) {
                try {
                    const gParam = s?.gainNode?.gain || s?.gain;
                    if (gParam) gParam.value = origVal;
                } catch (_) {}
            }
            savedSoundGains.clear();

            // 4. Desmutear elementos <audio> de streaming
            for (const el of mutedMediaElements) {
                try {
                    el.muted = false;
                } catch (_) {}
            }
            mutedMediaElements.clear();

            // 5. Sincronizar volúmenes de playlists y sonidos ambientales de la escena en Foundry
            try {
                for (const pl of (game.playlists?.contents || [])) {
                    for (const ps of (pl.sounds?.contents || [])) {
                        if (ps?.playing && typeof ps.updateVolume === "function") {
                            ps.updateVolume();
                        }
                    }
                }
                if (typeof canvas?.sounds?.initializeSounds === "function") {
                    canvas.sounds.initializeSounds();
                }
            } catch (_) {}
        };

        // Activar el silenciamiento de escena inmediatamente y vigilar cada 60ms mientras dure la intro
        silenciarAudioEscenaDuranteIntro();
        muteWatchInterval = setInterval(silenciarAudioEscenaDuranteIntro, 60);

        const limpiarUnlockListeners = () => {
            if (!unlockAudioHandler) return;
            window.removeEventListener("pointerdown", unlockAudioHandler, true);
            window.removeEventListener("keydown", unlockAudioHandler, true);
            unlockAudioHandler = null;
        };

        const iniciarAudioIntro = () => {
            try {
                introAudio = new Audio(AUDIO_INTRO_PATH);
                introAudio.volume = introRefVol;
                const p = introAudio.play();
                if (p && typeof p.catch === "function") {
                    p.catch(() => {
                        // Si el navegador bloquea autoplay tras F5, arranca en el primer gesto si sigue activa
                        unlockAudioHandler = (ev) => {
                            limpiarUnlockListeners();
                            if (!document.body.contains(splash) || splash.dataset.skipped === "1") return;
                            // Si el clic fue directamente en el splash para cerrarlo, no arrancamos el audio
                            if (ev?.type === "pointerdown" && splash.contains(ev.target)) return;
                            if (introAudio && videoEl) {
                                introAudio.currentTime = Math.min(8.2, (videoEl.currentTime || 0) / 1.15);
                                introAudio.play().catch(() => {});
                            }
                        };
                        window.addEventListener("pointerdown", unlockAudioHandler, true);
                        window.addEventListener("keydown", unlockAudioHandler, true);
                    });
                }
            } catch (_) {}
        };

        iniciarAudioIntro();

        const timers = [];
        let cerrada = false;

        const detenerAudioSuave = (duracionMs = 350, alTerminar = null) => {
            limpiarUnlockListeners();
            if (!introAudio) {
                if (typeof alTerminar === "function") alTerminar();
                return;
            }
            const audioRef = introAudio;
            introAudio = null;
            const startVol = audioRef.volume || 0.5;
            const steps = 10;
            const stepTime = Math.max(20, Math.floor(duracionMs / steps));
            let currentStep = 0;
            const fadeInterval = setInterval(() => {
                currentStep++;
                const nextVol = Math.max(0, startVol * (1 - currentStep / steps));
                try {
                    audioRef.volume = nextVol;
                } catch (_) {}
                if (currentStep >= steps) {
                    clearInterval(fadeInterval);
                    try {
                        audioRef.pause();
                        audioRef.src = "";
                    } catch (_) {}
                    if (typeof alTerminar === "function") alTerminar();
                }
            }, stepTime);
        };

        const finalizarIntro = (inmediato = false) => {
            if (cerrada) return;
            cerrada = true;
            timers.forEach(t => clearTimeout(t));

            if (inmediato) {
                splash.dataset.skipped = "1";
                splash.classList.add("is-skipping-out", "is-glitching-out");
                detenerAudioSuave(240, () => {
                    restaurarAudioEscenaTrasIntro();
                });
                setTimeout(() => {
                    restaurarAudioEscenaTrasIntro();
                    try {
                        if (videoEl) {
                            videoEl.pause();
                            videoEl.removeAttribute("src");
                        }
                    } catch (_) {}
                    splash.remove();
                }, 320);
            } else {
                detenerAudioSuave(950, () => {
                    restaurarAudioEscenaTrasIntro();
                });
                setTimeout(() => {
                    restaurarAudioEscenaTrasIntro();
                    try {
                        if (videoEl) {
                            videoEl.pause();
                            videoEl.removeAttribute("src");
                        }
                    } catch (_) {}
                    splash.remove();
                }, 1150);
            }
        };

        // Casilla "No volver a mostrar": guarda la preferencia del usuario y salta la intro
        const dontShowLabel = splash.querySelector(".do-intro-dont-show");
        const dontShowChk = splash.querySelector(".do-intro-dont-show-chk");
        if (dontShowLabel) {
            dontShowLabel.addEventListener("click", (ev) => {
                ev.stopPropagation();
            });
        }
        if (dontShowChk) {
            dontShowChk.addEventListener("change", async (ev) => {
                ev.stopPropagation();
                const noMostrarMas = Boolean(ev.currentTarget.checked);
                try {
                    await game.settings.set("dorso_oscuro", "mostrarIntroInicio", !noMostrarMas);
                } catch (_) {}
                if (noMostrarMas) {
                    ui.notifications?.info?.("Intro desactivada para próximas cargas. Puedes reactivarla en Configuración > Ajustes del Sistema.");
                    finalizarIntro(true);
                }
            });
        }

        // Clic en cualquier parte de la intro para saltarla al instante
        splash.addEventListener("click", (ev) => {
            ev.stopPropagation();
            finalizarIntro(true);
        });

        // Fase 1 (0.0s -> 1.5s): El portal místico se abre en pantalla
        // Fase 2 (1.5s -> 7.85s): El logo EL DORSO OSCURO irrumpe sutilmente con interferencias leves en el centro
        timers.push(setTimeout(() => {
            if (!cerrada) splash.classList.add("is-logo-active");
        }, 1500));

        // Fase 3 (7.85s -> 9.0s): Desintegración final con interferencias y fundido hacia la mesa
        timers.push(setTimeout(() => {
            if (!cerrada) {
                splash.classList.add("is-glitching-out");
                finalizarIntro(false);
            }
        }, 7850));
    }

    window.mostrarIntroDorsoOscuro = mostrarIntroDorsoOscuro;

    // Mostrar al entrar en el mundo sin demora para que no se cuele ningún fragmento del audio de escena
    mostrarIntroDorsoOscuro();
});


/* ==========================================================================
   TRANSICIÓN AL MUNDO ONÍRICO (SOMBRAS NEGRAS Y BRUMA ABISAL DEL DORSO)
   ========================================================================== */

Hooks.once("init", () => {
    game.settings.register("dorso_oscuro", "oniricTransitionState", {
        name: "Estado de Transición al Mundo Onírico",
        scope: "world",
        config: false,
        type: Object,
        default: { timestamp: 0 },
        onChange: (payload) => {
            if (payload && payload.timestamp) {
                ejecutarTransicionOniricaLocal(payload);
            }
        }
    });
});

let lastOniricTimestamp = 0;

function ejecutarTransicionOniricaLocal(options = {}) {
    const ts = options.timestamp || Date.now();
    if (options.timestamp && options.timestamp <= lastOniricTimestamp) return;
    lastOniricTimestamp = ts;

    const coverMs = Number(options.coverMs) || 2400;
    const holdMs = Number(options.holdMs) || 750;
    const fadeOutMs = Number(options.fadeOutMs) || 1700;

    document.getElementById("do-oniric-transition")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "do-oniric-transition";
    overlay.className = "do-oniric-transition";
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.setProperty("--do-oniric-cover-ms", `${coverMs}ms`);
    overlay.style.setProperty("--do-oniric-fade-ms", `${fadeOutMs}ms`);

    overlay.innerHTML = `
        <svg class="do-oniric-svg-defs" width="0" height="0" aria-hidden="true">
            <defs>
                <filter id="do-oniric-turbulence" x="-25%" y="-25%" width="150%" height="150%">
                    <feTurbulence type="fractalNoise" baseFrequency="0.012 0.018" numOctaves="4" seed="${Math.floor(Math.random() * 900) + 100}" result="noise">
                        <animate attributeName="baseFrequency" values="0.012 0.018;0.018 0.014;0.012 0.018" dur="4.5s" repeatCount="indefinite" />
                    </feTurbulence>
                    <feDisplacementMap in="SourceGraphic" in2="noise" scale="135" xChannelSelector="R" yChannelSelector="G" />
                </filter>
            </defs>
        </svg>
        <div class="do-oniric-tendrils-stage">
            <div class="do-oniric-mist-rim"></div>
            <div class="do-oniric-shadow-wave do-wave-outer"></div>
            <div class="do-oniric-shadow-wave do-wave-inner"></div>
            <div class="do-oniric-corners"></div>
        </div>
        <div class="do-oniric-blackout"></div>
    `;

    document.body.appendChild(overlay);
    void overlay.offsetWidth;

    // Fase 1: Las sombras negras con bruma morada/azulada reptan desde los bordes hasta cubrir toda la pantalla
    overlay.classList.add("is-creeping-in");

    // Asegurar cierre a negro absoluto al final de la fase 1
    const tBlack = setTimeout(() => {
        overlay.classList.add("is-full-black");
        if (typeof options.onFullBlack === "function") {
            try { options.onFullBlack(); } catch (_) {}
        }
    }, Math.max(200, coverMs - 220));

    // Fase 2 -> 3: Tras mantenerse en negro, se desvanece suavemente con un fade revelando el Mundo Onírico
    const tFade = setTimeout(() => {
        overlay.classList.add("is-fading-out");
    }, coverMs + holdMs);

    const tRemove = setTimeout(() => {
        overlay.remove();
    }, coverMs + holdMs + fadeOutMs + 150);

    return { tBlack, tFade, tRemove };
}

/**
 * Lanza la transición de sombras al Mundo Onírico.
 * Si broadcast=true y el usuario es GM, la reproduce en las pantallas de todos los jugadores conectados.
 * Si se pasa sceneId, activa dicha escena justo cuando las sombras han cubierto la pantalla de negro.
 */
export async function lanzarTransicionOniricaDorso(options = {}) {
    const {
        broadcast = false,
        sceneId = null,
        coverMs = 2400,
        holdMs = 850,
        fadeOutMs = 1700
    } = options;

    const payload = {
        timestamp: Date.now(),
        coverMs,
        holdMs,
        fadeOutMs
    };

    // Ejecutar primero localmente (y registrar lastOniricTimestamp) para que el onChange de game.settings.set
    // no anule el callback onFullBlack que activa la escena en el cliente del GM
    ejecutarTransicionOniricaLocal({
        ...payload,
        onFullBlack: async () => {
            if (sceneId && game.user?.isGM) {
                const targetScene = game.scenes?.get(sceneId);
                if (targetScene) {
                    if (!targetScene.active) {
                        await targetScene.activate();
                    } else if (canvas?.scene?.id !== targetScene.id) {
                        await targetScene.view();
                    }
                }
            }
            if (typeof options.onFullBlack === "function") {
                await options.onFullBlack();
            }
        }
    });

    if (broadcast && game.user?.isGM) {
        try {
            game.socket?.emit("system.dorso_oscuro", {
                type: "oniricTransition",
                payload
            });
        } catch (_) {}

        try {
            await game.settings.set("dorso_oscuro", "oniricTransitionState", payload);
        } catch (_) {}
    }
}

window.lanzarTransicionOniricaDorso = lanzarTransicionOniricaDorso;

Hooks.once("ready", () => {
    try {
        game.socket?.on("system.dorso_oscuro", (msg) => {
            if (msg?.type === "oniricTransition" && msg.payload) {
                ejecutarTransicionOniricaLocal(msg.payload);
            }
        });
    } catch (_) {}

    // Añadir opción "Activar con Transición Onírica (Sombras)" al hacer clic derecho sobre una escena
    document.addEventListener("contextmenu", (ev) => {
        if (!game.user?.isGM) return;
        const target = ev.target;
        if (!(target instanceof HTMLElement)) return;

        const inSceneArea = target.closest(
            "#scenes, .scenes-sidebar, [data-tab='scenes'], #navigation, #scene-navigation"
        );
        if (!inSceneArea) return;

        const item = target.closest("[data-scene-id], [data-document-id], [data-entry-id]");
        const sceneId = item?.dataset?.sceneId || item?.dataset?.documentId || item?.dataset?.entryId;
        if (!sceneId || !game.scenes?.get(sceneId)) return;

        const injectOniricOption = () => {
            const ctxLists = document.querySelectorAll(
                "#context-menu .context-items, .context-menu .context-items, #context-menu menu, #context-menu ol"
            );
            ctxLists.forEach(ctxMenu => {
                if (ctxMenu.querySelector(".do-oniric-ctx-item")) return;

                const li = document.createElement("li");
                li.className = "context-item do-oniric-ctx-item";
                li.innerHTML = `<i class="fa-solid fa-cloud-moon fa-fw" style="color:#a855f7;"></i> <span>Activar con Transición Onírica</span>`;
                li.addEventListener("click", (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    document.querySelectorAll("#context-menu, .context-menu").forEach(m => m.remove());
                    lanzarTransicionOniricaDorso({ broadcast: true, sceneId });
                });

                const children = Array.from(ctxMenu.children);
                const activateLi = children.find(el => {
                    const txt = (el.textContent || "").toLowerCase();
                    return txt.includes("activar") || txt.includes("activate");
                });

                if (activateLi && activateLi.nextSibling) {
                    ctxMenu.insertBefore(li, activateLi.nextSibling);
                } else {
                    ctxMenu.prepend(li);
                }
            });
        };

        [15, 45, 95].forEach(d => setTimeout(injectOniricOption, d));
    }, true);
});

// Botón en la pestaña Items (solo GM) para generar/actualizar la carpeta "Equipo Común" con sus ilustraciones
Hooks.on("renderItemDirectory", (_app, html) => {
    if (!game.user?.isGM) return;
    const root = html instanceof HTMLElement ? html : html?.[0];
    if (!root || root.querySelector(".do-btn-import-equipo-comun")) return;

    const actions =
        root.querySelector(".directory-header .header-actions") ||
        root.querySelector(".header-actions");
    if (!actions) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "do-btn-import-equipo-comun";
    btn.innerHTML = `<i class="fas fa-briefcase"></i> Equipo Común`;
    btn.title = "Crear o actualizar la carpeta 'Equipo Común' en Items con los 18 objetos básicos de Dorso Oscuro";
    btn.addEventListener("click", async (ev) => {
        ev.preventDefault();
        btn.disabled = true;
        try {
            await importarEquipoComunEnMundo();
        } finally {
            btn.disabled = false;
        }
    });
    actions.appendChild(btn);
});

