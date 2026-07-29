"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { createBrowserClient } from "@supabase/ssr"
import { useRouter } from "next/navigation"
import Link from "next/link"

export default function TechnicianLayoutContent({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [isAuthorized, setIsAuthorized] = useState(false)

  useEffect(() => {
    // Middleware already verified auth. Check role (cached in localStorage).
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

  return (
    <>
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 w-full border-b bg-background">
          <div className="container flex h-16 items-center px-4 md:px-6">
            <Link className="flex items-center gap-2 font-semibold" href="/tecnico">
              <img src="/logo-icon.svg" alt="VeriPest" className="h-14 w-14" />
              <span className="text-sm">VeriPest Técnico</span>
            </Link>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </>
  )
}
