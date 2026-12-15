import { createServerClient, type CookieOptions } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

// Intercambia el codigo del link de recuperacion de contraseña (u otros
// links de confirmacion de Supabase Auth) por una sesion real, seteando
// las cookies de sesion antes de redirigir. Sin esto, el usuario llega a
// /reset-password sin sesion y no puede cambiar su contraseña.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get("code")
  const requestedNext = searchParams.get("next") ?? "/reset-password"
  const candidate = requestedNext.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.includes("\\")
    ? new URL(requestedNext, origin) : new URL("/reset-password", origin)
  const next = candidate.origin === origin ? candidate : new URL("/reset-password", origin)

  if (code) {
    const response = NextResponse.redirect(next)

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name: string) {
            return request.cookies.get(name)?.value
          },
          set(name: string, value: string, options: CookieOptions) {
            response.cookies.set({ name, value, ...options })
          },
          remove(name: string, options: CookieOptions) {
            response.cookies.set({ name, value: "", ...options })
          },
        },
      },
    )

    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      return response
    }
  }

  if (next.pathname === "/reset-password") {
    return NextResponse.redirect(new URL("/reset-password?recovery_error=1", origin))
  }
  return NextResponse.redirect(new URL("/login?message=Link de acceso inválido o expirado", origin))
}
