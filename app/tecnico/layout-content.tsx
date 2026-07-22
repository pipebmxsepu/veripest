"use client"

import { Button } from "@/components/ui/button"
import type React from "react"
import { useEffect, useState } from "react"
import { createBrowserClient } from "@supabase/ssr"
import { useRouter, usePathname } from "next/navigation"
import Script from "next/script"
import Link from "next/link"
import { Package } from "lucide-react"
import { getMyStockRequestsBadge } from "@/actions/stock-requests"
import { OfflineBanner } from "@/components/technician/offline-banner"

function WrenchIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-2.53 2.53a1 1 0 0 0-1.4 0l-1.6-1.6a1 1 0 0 0 0-1.4l2.53-2.53a6 6 0 0 1 7.94-7.94Z" />
      <path d="M4.93 19.07l1.4-1.4" />
      <path d="M9.26 17.64l-1.4 1.4" />
      <path d="m6.6 15 4-4" />
    </svg>
  )
}

export default function TechnicianLayoutContent({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  // Use a ref so auth only runs once per mount, not on every pathname change
  const [isLoading, setIsLoading] = useState(true)
  const [isAuthorized, setIsAuthorized] = useState(false)
  const [stockBadge, setStockBadge] = useState(0)
  const authChecked = typeof window !== "undefined" && (window as any).__techAuthChecked

  useEffect(() => {
    // If we already verified in this browser session, skip re-checking
    if ((window as any).__techAuthChecked) {
      setIsAuthorized(true)
      setIsLoading(false)
      return
    }

    const checkAuth = async () => {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      )

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.push("/login")
        setIsLoading(false)
        return
      }

      const { data: profile } = await supabase.from("user_profiles").select("role").eq("id", user.id).single()

      if (!profile) {
        router.push("/login")
        setIsLoading(false)
        return
      }

      if (profile.role !== "technician") {
        if (profile.role === "company_admin") {
          router.push("/dashboard")
        } else if (profile.role === "global_admin") {
          router.push("/admin")
        } else {
          router.push("/login")
        }
        setIsLoading(false)
        return
      }

      // Mark as checked so sub-page navigations don't re-trigger the loader
      ;(window as any).__techAuthChecked = true
      setIsAuthorized(true)
      setIsLoading(false)
    }

    checkAuth()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Cargar badge de solicitudes (pendientes + rechazadas sin leer)
  useEffect(() => {
    if (!isAuthorized) return
    getMyStockRequestsBadge().then(({ pending, rejected }) => {
      setStockBadge(pending + rejected)
    })
  }, [isAuthorized, pathname])

  const handleSignOut = async () => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )
    await supabase.auth.signOut()
    router.push("/login")
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto mb-4" />
          <p className="text-muted-foreground">Verificando credenciales...</p>
        </div>
      </div>
    )
  }

  if (!isAuthorized) {
    return null
  }

  return (
    <>
      <Script id="register-sw" strategy="afterInteractive">
        {`
          if ('serviceWorker' in navigator) {
            window.addEventListener('load', function() {
              navigator.serviceWorker.register('/sw.js')
                .then(function(registration) {
                  console.log('[PWA] Service Worker registered:', registration.scope);
                })
                .catch(function(err) {
                  console.log('[PWA] Service Worker registration failed:', err);
                });
            });
          }
        `}
      </Script>

      <OfflineBanner />
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 w-full border-b bg-background">
          <div className="container flex h-16 items-center justify-between px-4 md:px-6">
            <a className="flex items-center gap-2 font-semibold" href="/tecnico">
              <WrenchIcon className="h-6 w-6" />
              <span className="sr-only">VeriPest Técnico</span>
              <span>VeriPest Técnico</span>
            </a>
            <div className="flex items-center gap-1">
              <Link
                href="/tecnico/stock"
                className="relative inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
              >
                <Package className="h-4 w-4" />
                <span className="hidden sm:inline">Mi Stock</span>
                {stockBadge > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                    {stockBadge > 9 ? "9+" : stockBadge}
                  </span>
                )}
              </Link>
              <Button variant="ghost" size="sm" onClick={handleSignOut}>
                Cerrar Sesión
              </Button>
            </div>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </>
  )
}
