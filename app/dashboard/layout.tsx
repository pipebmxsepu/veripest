import type React from "react"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { DashboardLayoutClient } from "./components/dashboard-layout-client"
import { getPendingStockRequestsCount } from "@/actions/stock-requests"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    redirect("/login")
  }

  // Verificar que el usuario tenga perfil y sea company_admin
  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("role, full_name, company_id")
    .eq("id", user.id)
    .single()

  if (profileError || !profile) {
    redirect("/login")
  }

  if (profile.role === "technician") {
    redirect("/tecnico")
  }

  if (profile.role !== "company_admin") {
    // Si es global_admin, redirigir al portal admin
    if (profile.role === "global_admin") {
      redirect("/admin")
    }
    redirect("/login")
  }

  // Obtener información de la empresa
  let company = null
  if (profile.company_id) {
    const { data: companyData } = await supabase
      .from("companies")
      .select("id, name, status")
      .eq("id", profile.company_id)
      .single()

    company = companyData
  }

  const pendingStockRequests = await getPendingStockRequestsCount()

  return (
    <DashboardLayoutClient
      user={user}
      profile={profile}
      company={company}
      pendingStockRequests={pendingStockRequests}
    >
      {children}
    </DashboardLayoutClient>
  )
}
