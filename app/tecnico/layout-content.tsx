"use client"

import { Button } from "@/components/ui/button"
import type React from "react"
import { useEffect, useState } from "react"
import { createBrowserClient } from "@supabase/ssr"
import { useRouter } from "next/navigation"
import Script from "next/script"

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
  const [isLoading, setIsLoading] = useState(true)
  const [isAuthorized, setIsAuthorized] = useState(false)

  useEffect(() => {
    const checkAuth = async () => {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      )

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        console.log("[v0] No user found, redirecting to login")
        router.push("/login")
        return
      }

      const { data: profile } = await supabase.from("user_profiles").select("role").eq("id", user.id).single()

      if (!profile) {
        console.log("[v0] No profile found, redirecting to login")
        router.push("/login")
        return
      }

      if (profile.role !== "technician") {
        console.log("[v0] User is not a technician, redirecting based on role:", profile.role)
        if (profile.role === "company_admin") {
          router.push("/dashboard")
        } else if (profile.role === "global_admin") {
          router.push("/admin")
        } else {
          router.push("/login")
        }
        return
      }

      console.log("[v0] User authorized as technician")
      setIsAuthorized(true)
      setIsLoading(false)
    }

    checkAuth()
  }, [router])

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

      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 w-full border-b bg-background">
          <div className="container flex h-16 items-center justify-between px-4 md:px-6">
            <a className="flex items-center gap-2 font-semibold" href="/tecnico">
              <WrenchIcon className="h-6 w-6" />
              <span className="sr-only">VeriPest Técnico</span>
              <span>VeriPest Técnico</span>
            </a>
            <Button variant="ghost" onClick={handleSignOut}>
              Cerrar Sesión
            </Button>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </>
  )
}
