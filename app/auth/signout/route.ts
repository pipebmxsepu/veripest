import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  const supabase = await createClient()

  const { error } = await supabase.auth.signOut()

  if (error) {
    console.error("Error signing out:", error)
    // Redirigir con mensaje de error
    return NextResponse.redirect(new URL("/dashboard?message=Error al cerrar sesión", request.url))
  }

  // Redirigir con mensaje de éxito
  return NextResponse.redirect(new URL("/login?message=Sesión cerrada correctamente", request.url))
}
