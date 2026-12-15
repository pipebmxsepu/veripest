const unitOrder = new Intl.Collator("es-CL", { numeric: true, sensitivity: "base" })

export function compareInspectionUnits(a: unknown, b: unknown) {
  const left = String(a ?? "").trim()
  const right = String(b ?? "").trim()
  if (!left || !right) return Number(!left) - Number(!right)
  return unitOrder.compare(left, right)
}

const insectShares = new Set([
  "moscas", "moscas_metalicas", "moscas_cadavericas", "drosofilas", "avispas",
  "zancudos", "zancudos_mosquitos", "mosquitos", "polillas", "otros_insectos",
].map((name) => `porcentaje_${name}`))

export function isInsectShare(key: string) {
  return insectShares.has(key)
}

export function readPercentage(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null
  const raw = String(value).trim().replace(/%$/, "").trim()
  if (!raw || !/^\d+(?:[.,]\d+)?$/.test(raw)) return null
  const n = Number(raw.replace(",", "."))
  return n >= 0 && n <= 100 ? n : null
}

export function insectShareTotal(data: Record<string, unknown>, keys = Object.keys(data)) {
  const values = keys.filter(isInsectShare).map((key) => data[key])
    .filter((value) => value != null && String(value).trim() !== "")
  if (!values.length) return { total: null, error: null }
  const percentages = values.map(readPercentage)
  if (percentages.some((value) => value === null)) {
    return { total: null, error: "Ingresa porcentajes válidos entre 0 y 100." }
  }
  const total = Math.round(percentages.reduce<number>((sum, value) => sum + (value ?? 0), 0) * 100) / 100
  return { total, error: total === 100 ? null : `La distribución suma ${total}%. Debe sumar 100%. Usa 0% para una especie ausente.` }
}

const firstBoolean = (...values: unknown[]) => values.find((value): value is boolean => typeof value === "boolean") ?? null

export function inspectionEvidence(data: Record<string, unknown>) {
  const presence = firstBoolean(data.unidad_presente, data.equipo_presente)
  const state = [data.estado_equipo, data.estado, data.estado_conservacion, data.estado_dispositivo]
    .find((value): value is string => typeof value === "string" && value.trim() !== "")?.trim() ?? ""
  const explicitActivity = firstBoolean(data.presenta_actividad, data.roedor_capturado, data.insectos_capturados)
  const captured = presence !== false && (state === "Captura" || state === "Con captura" || data.roedor_capturado === true)
  const rawCount = data.cantidad_capturada ?? data.cantidad_roedores
  const count = typeof rawCount === "string" || typeof rawCount === "number" ? Number(rawCount) : 0
  const rodentCount = captured && Number.isSafeInteger(count) && count > 0 ? count : 0
  const species = String(data.especie_capturada ?? "").trim()
  const resolvedSpecies = species === "Otro" ? String(data.especie_capturada_otro ?? "").trim() : species
  const operational = presence === false && data.repone_unidad !== true
    ? false
    : firstBoolean(data.unidad_operativa, data.equipo_operativo)
  const countedInsects = ["moscas", "moscas_metalicas", "moscas_cadavericas", "drosofilas", "avispas", "zancudos_mosquitos", "polillas", "otros_insectos", "cucarachas"]
    .some((key) => (typeof data[key] === "number" || typeof data[key] === "string") && Number(data[key]) > 0)
  const activity = presence === false ? null
    : captured || countedInsects || state === "Disparada" || state === "Saturada" ? true
    : explicitActivity ?? (state === "Sin captura" ? false : null)
  return { presence, state, operational, activity, rodentCount, species: resolvedSpecies && resolvedSpecies !== "No aplica" ? resolvedSpecies : "Roedor sin especie registrada" }
}

export function inspectionMaterials(data: Record<string, unknown>) {
  const quantity = (value: unknown, missing = 0) => {
    if (value == null || value === "") return missing
    const parsed = Number(value)
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
  }
  const uvPlate = ["cambio_placa", "cambio_placa_adhesiva", "cambio_lamina", "uso_laminas", "cambio_tablero"]
    .some((field) => data[field] === true)
  return {
    units: data.repone_unidad === true ? 1 : 0,
    baitGrams: quantity(data.cantidad_cebo ?? data.cantidad_cebo_gr ?? data.cantidad_cebo_gr_1 ?? data.gramos_cebo_1)
      + quantity(data.cantidad_cebo_ausente ?? data.cantidad_cebo_gr_2 ?? data.gramos_cebo_2),
    adhesivePlates: uvPlate ? quantity(data.cantidad_placas ?? data.cantidad_laminas_usadas ?? data.cantidad_producto, 1) : 0,
    capturePlates: data.reemplazo_lamina === true ? quantity(data.cantidad_laminas_usadas ?? data.cantidad_placas, 1) : 0,
    uvTubes: data.cambio_tubo === true ? 1 : 0,
  }
}
