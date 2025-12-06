import type React from "react"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { AdminLayoutClient } from "./components/admin-layout-client"

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = createClient()

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    console.log("Admin Layout: No user found, redirecting to login")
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
    console.log("Admin Layout: User is not global_admin, redirecting")
    // Redirigir según el rol correcto
    switch (profile.role) {
      case "admin":
      case "manager":
        redirect("/company-dashboard")
      case "technician":
        redirect("/technician/calendar")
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
