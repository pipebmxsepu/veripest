const IVA_RATE = 0.19
const chileDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Santiago" })

let cached: { value: number; date: string } | null = null

export type UFResult = { ok: true; value: number; date: string } | { ok: false; error: string }

export async function getUFValue(): Promise<UFResult> {
  const today = chileDate.format(new Date())
  if (cached?.date === today) return { ok: true, ...cached }

  try {
    const response = await fetch("https://mindicador.cl/api/uf", {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) return { ok: false, error: "La fuente del valor UF no está disponible." }

    const data: { serie?: { fecha?: unknown; valor?: unknown }[] } = await response.json()
    const observation = Array.isArray(data.serie) && data.serie.find((entry) =>
      typeof entry?.fecha === "string" && entry.fecha.slice(0, 10) === today,
    )
    const value = observation && observation.valor
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      return { ok: false, error: "La fuente no devolvió el valor UF de la fecha actual en Chile." }
    }

    cached = { value, date: today }
    return { ok: true, ...cached }
  } catch {
    return { ok: false, error: "No se pudo consultar el valor UF." }
  }
}

export function calcularIVA(subtotal: number, tasa: number = IVA_RATE) {
  const tax = Math.round(subtotal * tasa)
  return { subtotal, tax_amount: tax, total_amount: subtotal + tax }
}
