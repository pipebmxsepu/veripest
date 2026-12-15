import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  if (pathname === "/demo/activar" || pathname === "/web" || pathname === "/web/") return NextResponse.next()

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Public routes — no auth needed
  if (pathname === "/login" || pathname === "/register" || pathname === "/offline") {
    if (user) {
      // Logged in users shouldn't see login page
      return NextResponse.redirect(new URL("/tecnico", request.url))
    }
    return supabaseResponse
  }

  // Recuperacion de contraseña -- /forgot-password se visita sin sesion
  // (por definicion). /reset-password tambien queda fuera del gate de "no
  // user -> /login": llega con la sesion de recuperacion recien creada por
  // /auth/callback, pero si esa sesion ya no existe (link vencido/usado) la
  // pagina misma muestra el estado de error, en vez de que el middleware la
  // mande a /login silenciosamente antes de que el usuario entienda por que.
  if (pathname === "/forgot-password" || pathname === "/reset-password") {
    return supabaseResponse
  }

  // /auth/callback intercambia el codigo del link por una sesion -- no
  // puede exigir una sesion previa, es justo el paso que la crea.
  if (pathname.startsWith("/auth/callback")) {
    return supabaseResponse
  }

  // Unauthenticated users → login
  if (!user) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    return NextResponse.redirect(url)
  }

  // Technician routes — check role via cookie (fast, no DB query needed)
  if (pathname.startsWith("/tecnico")) {
    // Allow — the layout-content will do a one-time role check
    // but middleware prevents unauthenticated access
    return supabaseResponse
  }

  // Admin routes
  if (pathname.startsWith("/admin")) {
    return supabaseResponse
  }

  // Dashboard routes
  if (pathname.startsWith("/dashboard")) {
    return supabaseResponse
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.json|sw.js|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|webm|mov)$).*)",
  ],
}
