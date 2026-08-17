import type React from "react"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { DashboardLayoutClient } from "./components/dashboard-layout-client"
import { getPendingStockRequestsCount } from "@/actions/stock-requests"
import { getPendingSupportTicketsCount } from "@/actions/support"
import { getPendingPermissionRequestsCount } from "@/actions/permissions"
import { isAttendanceEnabled } from "@/lib/plan-features"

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
    .select("role, full_name, company_id, has_seen_dashboard_tour")
    .eq("id", user.id)
    .single()

  if (profileError || !profile) {
    redirect("/login")
  }

  if (profile.role === "technician") {
    redirect("/tecnico")
  }

  if (profile.role !== "company_admin") {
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

  // Si la empresa no existe o está inactiva, mostrar error
  if (!company) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <h1 className="text-2xl font-bold text-destructive">Empresa no encontrada</h1>
          <p className="text-muted-foreground">
            Tu cuenta no está asociada a una empresa válida. Contacta al administrador.
          </p>
          <a href="/login" className="text-primary underline">Volver al login</a>
        </div>
      </div>
    )
  }

  if (company.status === "inactive") {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <h1 className="text-2xl font-bold text-destructive">Empresa inactiva</h1>
          <p className="text-muted-foreground">
            La empresa <strong>{company.name}</strong> está inactiva. Contacta al administrador para reactivarla.
          </p>
          <a href="/login" className="text-primary underline">Volver al login</a>
        </div>
      </div>
    )
  }

  const pendingStockRequests = getPendingStockRequestsCount()
  const pendingSupportTickets = getPendingSupportTicketsCount()
  const pendingPermissionRequests = getPendingPermissionRequestsCount()
  const attendanceEnabled = profile.company_id ? isAttendanceEnabled(profile.company_id) : Promise.resolve(false)

  const [pendingStock, pendingSupport, pendingPermissions, attendance] = await Promise.all([
    pendingStockRequests,
    pendingSupportTickets,
    pendingPermissionRequests,
    attendanceEnabled,
  ])

  return (
    <DashboardLayoutClient
      user={user}
      profile={profile}
      company={company}
      pendingStockRequests={pendingStock}
      pendingSupportTickets={pendingSupport}
      pendingPermissionRequests={pendingPermissions}
      attendanceEnabled={attendance}
    >
      {children}
    </DashboardLayoutClient>
  )
}
