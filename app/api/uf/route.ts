import { NextResponse } from "next/server"
import { getUFValue } from "@/lib/uf"

export async function GET() {
  const result = await getUFValue()
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 503 })
  return NextResponse.json({ uf: result.value, fecha: result.date })
}
