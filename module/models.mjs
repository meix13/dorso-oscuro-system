// module/models.mjs

export class PersonajeData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;
        return {
            atributos: new fields.SchemaField({
                mental: new fields.StringField({initial: "1d6", choices: ["1d4", "1d6", "1d8"]}),
                social: new fields.StringField({initial: "1d6", choices: ["1d4", "1d6", "1d8"]}),
                fisico: new fields.StringField({initial: "1d6", choices: ["1d4", "1d6", "1d8"]}),
            }),
            hp: new fields.SchemaField({
                value: new fields.NumberField({initial: 10, integer: true, min: 0}),
                max: new fields.NumberField({initial: 10, integer: true, min: 1})
            }),
            esencia: new fields.NumberField({initial: 0, integer: true, min: 0}),
            estabilidad: new fields.NumberField({initial: 15, integer: true}),
            estabilidadMax: new fields.NumberField({initial: 22, integer: true, min: 1}),
            cordura: new fields.NumberField({initial: 5, integer: true}),
            corduraMax: new fields.NumberField({initial: 5, integer: true, min: 1}),
            credito: new fields.NumberField({initial: 1, integer: true, min: 0, max: 5}),

            // NUEVO: Umbral de Daño
            umbral: new fields.NumberField({initial: 3, integer: true, min: 2, max: 4}),

            ocupacion: new fields.StringField({initial: ""}),
            edad: new fields.StringField({initial: ""}),
            procedencia: new fields.StringField({initial: ""}),

            // NUEVO: Notas
            notas: new fields.StringField({initial: ""}),
            // NUEVO: Ficha extendida de Trasfondo y Equipo
            imagenCuerpoCompleto: new fields.StringField({initial: ""}),
            trasfondo: new fields.HTMLField({initial: ""}),
            equipoNotas: new fields.StringField({initial: ""}),
            // --- SISTEMA DE CARTAS ---
            energia: new fields.SchemaField({
                value: new fields.NumberField({initial: 0, integer: true, min: 0}),
                max: new fields.NumberField({initial: 7, integer: true}) // ¡NUEVO! Foundry necesita esto para saber dónde está el 100% de la barra azul
            }),
            merma: new fields.NumberField({initial: 0, integer: true, min: 0}),
            decadencia: new fields.NumberField({initial: 0, integer: true, min: 0}),
            // IDs de los contenedores de cartas nativos de Foundry
            deckId: new fields.StringField({initial: ""}),
            handId: new fields.StringField({initial: ""}),
            discardId: new fields.StringField({initial: ""}),
            almaActivaId: new fields.StringField({initial: ""}),
            eliminadasId: new fields.StringField({initial: ""}),
            enJuegoId: new fields.StringField({initial: ""}),
            esFichaMesa: new fields.BooleanField({initial: false, label: "Es ficha de mesa (No PJ)"}),

        };
    }
}

export class HabilidadData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;
        return {
            descripcion: new fields.HTMLField(),
            valorMax: new fields.NumberField({initial: 3, min: 1, max: 12, integer: true}),
            valorActual: new fields.NumberField({initial: 3, min: 0, integer: true}),
            atributoBase: new fields.StringField({initial: "mental", choices: ["mental", "social", "fisico"]}),
            // NUEVO: Tipo de habilidad
            tipo: new fields.StringField({initial: "general", choices: ["tecnica", "general"]}),
            se_usa_con_arma: new fields.BooleanField({initial: false})
        };
    }
}

// Añade esto al final de module/models.mjs

// --- MODELOS DE CARTAS ---

// 1. Carta de Alma (El escudo del jugador)
export class CartaAlmaData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;
        return {
            vida: new fields.SchemaField({
                value: new fields.NumberField({initial: 10, integer: true, min: 0}),
                max: new fields.NumberField({initial: 10, integer: true, min: 1})
            }),
            elemento: new fields.StringField({initial: "ninguno", choices: ["vida", "muerte", "luz", "oscuridad", "ninguno"]}),
            energiaAportada: new fields.NumberField({initial: 0, integer: true, min: 0}),
            descripcion: new fields.HTMLField(),
            limiteManoBonus: new fields.NumberField({initial: 0, integer: true, min: 0}),
            esCriatura: new fields.BooleanField({initial: false}),
            carpetaSistema: new fields.StringField({ initial: "" }),
            idCriatura: new fields.StringField({initial: ""}),
            esDraftInicial: new fields.BooleanField({initial: false, label: "Draft Inicial"}),
            cantidadDraft: new fields.NumberField({initial: 1, integer: true, min: 1, label: "Cantidad en Draft"})
        };
    }
}

// 2. Carta de Poder / Objeto
export class CartaJugableData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;
        return {
            vida: new fields.SchemaField({
                value: new fields.NumberField({initial: 0, integer: true, min: 0}),
                max: new fields.NumberField({initial: 0, integer: true, min: 0})
            }),
            costeEnergia: new fields.NumberField({initial: 1, integer: true, min: 0}),
            elemento: new fields.StringField({
                initial: "ninguno",
                choices: ["vida", "muerte", "luz", "oscuridad", "ninguno"]
            }),
            formulaBase: new fields.StringField({initial: ""}),
            esInstantanea: new fields.BooleanField({initial: false}),
            desaparece: new fields.BooleanField({initial: false}),
            descripcion: new fields.HTMLField(),
            enBanquillo: new fields.BooleanField({initial: false}),
            limiteManoBonus: new fields.NumberField({initial: 0, integer: true, min: 0}),
            energiaAportada: new fields.NumberField({initial: 0, integer: true, min: 0}),
            carpetaSistema: new fields.StringField({initial: ""}),
            esDeCriatura: new fields.BooleanField({initial: false}),
            mundo: new fields.StringField({
                initial: "inicial",
                choices: ["inicial", "ghilliam_duh", "cu_sith", "aletehia", "glaistig"]
            }),
            rareza: new fields.StringField({initial: "comun", choices: ["comun", "infrecuente", "unica", ""]}),
            cantidadExistente: new fields.NumberField({initial: 5, integer: true, min: 1}),
            esEspecial: new fields.BooleanField({initial: false}),
            costeEsencia: new fields.NumberField({initial: 0, integer: true, min: 0}),
            idCriatura: new fields.StringField({initial: ""}),
            permiteBuscarMazo: new fields.NumberField({initial: 0, integer: true, min: 0}),
            permiteBuscarDescarte: new fields.NumberField({initial: 0, integer: true, min: 0}),
            esDraftInicial: new fields.BooleanField({initial: false, label: "Draft Inicial"}),
            cantidadDraft: new fields.NumberField({initial: 1, integer: true, min: 1, label: "Cantidad en Draft"})

        }
    }
}

// 3. Carta de Equipo (Se baja al inicio y se queda)
export class CartaEquipoData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;
        return {
            formato: new fields.StringField({initial: "vertical", choices: ["vertical", "horizontal"]}),
            elemento: new fields.StringField({initial: "ninguno", choices: ["vida", "muerte", "luz", "oscuridad", "ninguno"]}),
            descripcion: new fields.HTMLField(),
            carpetaSistema: new fields.StringField({ initial: "" }),
        };
    }
}

export class ObjetoData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;
        return {
            descripcion: new fields.HTMLField(),
            danio: new fields.StringField({initial: "1d6"}), // CAMBIADO a String (fórmula)
            habilidadAsociada: new fields.StringField({initial: ""}), // NUEVO
            preparacionNecesaria: new fields.NumberField({initial: 0, integer: true}),
            cantidad: new fields.NumberField({initial: 1, integer: true, min: 1}),
            carpetaSistema: new fields.StringField({initial: ""}),
            imagenRuta: new fields.StringField({initial: ""})
        };
    }
}


export class MonstruoData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
        const fields = foundry.data.fields;
        return {
            fisico: new fields.SchemaField({
                mod: new fields.NumberField({initial: 0, integer: true}),
                dado: new fields.StringField({initial: "1d6", choices: ["1d4", "1d6", "1d8"]})
            }),
            perseguir: new fields.SchemaField({
                mod: new fields.NumberField({initial: 0, integer: true}),
                dado: new fields.StringField({initial: "1d6", choices: ["1d4", "1d6", "1d8"]})
            }),
            proteccion: new fields.NumberField({initial: 0, integer: true, min: 0}),
            razonable: new fields.NumberField({initial: 0, integer: true, min: 0, max: 3}),
            umbral: new fields.NumberField({initial: 3, integer: true, min: 0}),
            hp: new fields.SchemaField({
                value: new fields.NumberField({initial: 10, integer: true, min: 0}),
                max: new fields.NumberField({initial: 10, integer: true, min: 1})
            }),
            mundo: new fields.StringField({
                initial: "ghilliam",
                choices: ["ghilliam", "cu_sith", "aletehia", "glaistig", "final","general"],
            }),
            ataques: new fields.ArrayField(new fields.SchemaField({
                nombre: new fields.StringField({initial: "Nuevo Ataque"}),
                tipo: new fields.StringField({initial: "Cuerpo a cuerpo"}),
                formulaAtaque: new fields.StringField({initial: "1d6"}),
                formulaDanio: new fields.StringField({initial: "1d6"}),
                especial: new fields.StringField({initial: ""})
            })),
            descripcion: new fields.HTMLField({initial: ""})
        };
    }
}