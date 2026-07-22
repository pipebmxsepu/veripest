import { NextResponse } from "next/server"

let cachedValue: number | null = null
let cachedAt: string | null = null

export async function GET() {
  const today = new Date().toISOString().split("T")[0]

  // Si ya cacheamos hoy, devolver valor guardado
  if (cachedValue !== null && cachedAt === today) {
    return NextResponse.json({ uf: cachedValue, fecha: today, cached: true })
  }

  try {
    const response = await fetch("https://mindicador.cl/api/uf")
    const data = await response.json()

    if (data?.serie?.[0]?.valor) {
      cachedValue = data.serie[0].valor
      cachedAt = today
      return NextResponse.json({ uf: cachedValue, fecha: today, cached: false })
    }

    // Fallback: si mindicador devuelve estructura distinta, usar valor estimado
    cachedValue = 38000
    cachedAt = today
    return NextResponse.json({ uf: cachedValue, fecha: today, cached: false, estimado: true })
  } catch {
    // Si mindicador falla, devolver último valor conocido o estimado
    if (cachedValue !== null) {
      return NextResponse.json({ uf: cachedValue, fecha: cachedAt, cached: true, fallback: true })
    }

    // Último recurso: valor estimado
    return NextResponse.json({ uf: 38000, fecha: today, estimado: true })
  }
}
