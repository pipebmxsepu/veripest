"use client"

import type React from "react"
import { useEffect, useRef, useState } from "react"
import { createBrowserClient } from "@supabase/ssr"
import { useRouter, usePathname } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { Home, Package, User } from "lucide-react"
import { ClockControlButton } from "./components/clock-control-button"
import { TourProvider, useTour } from "@/components/onboarding/tour-provider"
import { TourHelpButton } from "@/components/onboarding/tour-help-button"
import { tecnicoTourSteps } from "@/lib/onboarding/tour-steps"

export default function TechnicianLayoutContent(props: {
  children: React.ReactNode
  attendanceEnabled?: boolean
  hasSeenTecnicoTour?: boolean
}) {
  return (
    <TourProvider>
      <TechnicianLayoutInner {...props} />
    </TourProvider>
  )
}

function TechnicianLayoutInner({
  children,
  attendanceEnabled = false,
  hasSeenTecnicoTour = false,
}: {
  children: React.ReactNode
  attendanceEnabled?: boolean
  hasSeenTecnicoTour?: boolean
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [isLoading, setIsLoading] = useState(true)
  const [isAuthorized, setIsAuthorized] = useState(false)
  const [stockBadge, setStockBadge] = useState<{ pending: number; rejected: number }>({ pending: 0, rejected: 0 })
  const { startTour } = useTour()
  const autoStartedRef = useRef(false)

  useEffect(() => {
    if (isLoading || !isAuthorized || autoStartedRef.current || hasSeenTecnicoTour) return
    autoStartedRef.current = true
    startTour("tecnico", tecnicoTourSteps)
  }, [isLoading, isAuthorized, hasSeenTecnicoTour, startTour])

  useEffect(() => {
    const cachedRole = localStorage.getItem("__techRole")
    if (cachedRole === "technician") {
      setIsAuthorized(true)
      setIsLoading(false)
      return
    }

    const checkRole = async () => {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      )

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push("/login")
        setIsLoading(false)
        return
      }

      const { data: profile } = await supabase.from("user_profiles").select("role").eq("id", user.id).single()

      if (!profile || profile.role !== "technician") {
        if (profile?.role === "company_admin") router.push("/dashboard")
        else if (profile?.role === "global_admin") router.push("/admin")
        else router.push("/login")
        setIsLoading(false)
        return
      }

      localStorage.setItem("__techRole", profile.role)
      setIsAuthorized(true)
      setIsLoading(false)

      // Fetch stock requests badge count
      try {
        const { data: requests } = await supabase
          .from("stock_requests")
          .select("status")
          .eq("technician_id", user.id)
          .in("status", ["pending", "rejected"])
        if (requests) {
          const counts = requests.reduce(
            (acc: { pending: number; rejected: number }, r: { status: string }) => {
              if (r.status === "pending") acc.pending++
              else if (r.status === "rejected") acc.rejected++
              return acc
            },
            { pending: 0, rejected: 0 },
          )
          setStockBadge(counts)
        }
      } catch { /* ignore */ }
    }

    checkRole()
  }, [])

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f0]">
        <div className="flex flex-col items-center gap-4">
          <img src="/logo-icon.svg" alt="VeriPest" className="h-16 w-16 animate-pulse" />
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#1b263b] border-t-transparent" />
        </div>
      </div>
    )
  }

  if (!isAuthorized) {
    return null
  }

  const isActive = (path: string) => {
    if (path === "/tecnico") return pathname === "/tecnico"
    return pathname.startsWith(path)
  }

  const tabs = [
    { href: "/tecnico", icon: Home, label: "Inicio" },
    { href: "/tecnico/stock", icon: Package, label: "Bodega" },
    { href: "/tecnico/profile", icon: User, label: "Perfil" },
  ]

  return (
    <>
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 w-full border-b bg-background z-10">
          <div className="container flex h-16 items-center px-4 md:px-6">
            <Link className="flex items-center gap-2.5 font-semibold" href="/tecnico">
              <img src="/logo-icon.svg" alt="" className="h-9 w-9 shrink-0" />
              <Image
                src="/images/veripest-wordmark-navy.png"
                alt="VeriPest"
                width={456}
                height={169}
                className="h-4 w-auto object-contain"
                priority
              />
              <span className="text-xs text-muted-foreground">Técnico</span>
            </Link>
          </div>
        </header>
        <main className="flex-1 pb-20">{children}</main>
      </div>

      {/* ── Clock Control FAB ──────────────────────────────────────────── */}
      {attendanceEnabled && (
        <div className="fixed bottom-20 right-3 sm:right-4 z-50">
          <ClockControlButton />
        </div>
      )}

      {/* ── Botón de ayuda -- reabre el tour de bienvenida ──────────────── */}
      <div className="fixed bottom-20 left-3 sm:left-4 z-50">
        <TourHelpButton tourId="tecnico" steps={tecnicoTourSteps} className="h-10 w-10" />
      </div>

      {/* ── Bottom Navigation ────────────────────────────────────────────── */}
      <nav data-nav-bottom className="fixed bottom-0 left-0 right-0 bg-white border-t border-[#1b263b]/10 px-6 py-2 flex justify-around items-center z-50">
        {tabs.map(({ href, icon: Icon, label }) => {
          const active = isActive(href)
          const badgeCount = href === "/tecnico/stock" ? stockBadge.pending + stockBadge.rejected : 0
          return (
            <Link key={href} href={href} data-tour={href} className="flex flex-col items-center gap-0.5 py-1 relative">
              <div className={`p-1.5 rounded-full transition-colors ${active ? "bg-[#3b82f6]" : ""}`}>
                <Icon className={`h-5 w-5 ${active ? "text-white" : "text-[#1b263b]/40"}`} />
                {badgeCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white px-1">
                    {badgeCount}
                  </span>
                )}
              </div>
              <span className={`text-[10px] ${active ? "font-semibold text-[#3b82f6]" : "text-[#1b263b]/40"}`}>
                {label}
              </span>
            </Link>
          )
        })}
      </nav>
    </>
  )
}
