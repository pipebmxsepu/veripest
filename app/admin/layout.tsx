import type React from "react"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { AdminLayoutClient } from "./components/admin-layout-client"

export default async function AdminLayout({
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

  // Verificar que el usuario tenga perfil y sea global_admin
  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single()

  if (profileError || !profile) {
    console.error("Admin Layout: Error fetching profile:", profileError)
    redirect("/login")
  }

  if (profile.role !== "global_admin") {
    // Los roles reales de este esquema son "company_admin", "technician" y
    // "global_admin" -- "admin"/"manager" no existen (quedaban de una
    // version anterior y apuntaban a /company-dashboard, una pagina
    // "Proximamente" abandonada). Con esos casos muertos, cualquier
    // company_admin caia siempre al default y rebotaba /login -> /tecnico
    // -> /dashboard en vez de ir directo a /dashboard.
    switch (profile.role) {
      case "company_admin":
        redirect("/dashboard")
      case "technician":
        redirect("/tecnico")
      default:
        redirect("/login")
    }
  }

  return (
    <AdminLayoutClient user={user} profile={profile}>
      {children}
    </AdminLayoutClient>
  )
}
