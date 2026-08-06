// Valor de la UF para uso en servidor.
//
// A diferencia de /api/uf, que devuelve un valor estimado cuando la fuente
// falla, aca nunca se inventa un numero. Un monto en UF que se congela en una
// factura es plata: si no se puede saber el valor real, hay que decirlo y
// dejar que la persona lo escriba, no adivinar.

const IVA_RATE = 0.19

let cached: { value: number; date: string } | null = null

export type UFResult = { ok: true; value: number; date: string } | { ok: false; error: string }

export async function getUFValue(): Promise<UFResult> {
  const today = new Date().toISOString().split("T")[0]

  if (cached && cached.date === today) {
    return { ok: true, value: cached.value, date: cached.date }
  }

  try {
    const response = await fetch("https://mindicador.cl/api/uf", {
      next: { revalidate: 3600 },
    })

    if (!response.ok) {
      return { ok: false, error: `La fuente de la UF respondió ${response.status}` }
    }

    const data = await response.json()
    const valor = data?.serie?.[0]?.valor

    if (typeof valor !== "number" || valor <= 0) {
      return { ok: false, error: "La fuente de la UF devolvió un formato inesperado" }
    }

    cached = { value: valor, date: today }
    return { ok: true, value: valor, date: today }
  } catch {
    // Si hay un valor de un dia anterior se informa como tal: sirve de
    // referencia, pero quien factura decide si lo acepta.
    if (cached) {
      return { ok: false, error: `No se pudo obtener la UF de hoy. Último valor conocido: ${cached.value} (${cached.date})` }
    }
    return { ok: false, error: "No se pudo obtener el valor de la UF" }
  }
}

// IVA chileno. Se calcula en el servidor porque los montos que llegan del
// navegador son solo una sugerencia: quien envia el formulario puede mandar
// cualquier cosa.
export function calcularIVA(subtotal: number, tasa: number = IVA_RATE) {
  const tax = Math.round(subtotal * tasa)
  return { subtotal, tax_amount: tax, total_amount: subtotal + tax }
}
