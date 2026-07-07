"use server"

import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { ROLE_REDIRECTS } from "@/lib/auth-constants"

export async function loginAction(email: string, password: string) {
  console.log("[v0] Server Action: loginAction called with email:", email)

  const supabase = await createClient()

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    console.log("[v0] Server Action: Login error:", error.message)
    return { error: error.message }
  }

  if (!data.user) {
    console.log("[v0] Server Action: No user data returned")
    return { error: "No se pudo iniciar sesión" }
  }

  console.log("[v0] Server Action: Login successful, user ID:", data.user.id)

  const { data: profile } = await supabase.from("user_profiles").select("role").eq("id", data.user.id).single()

  const role = profile?.role || "company_admin"
  console.log("[v0] Server Action: User role:", role)

  const redirectPath = ROLE_REDIRECTS[role] || "/dashboard"
  console.log("[v0] Server Action: Redirecting to:", redirectPath)

  revalidatePath("/", "layout")
  revalidatePath(redirectPath, "page")

  // Server-side redirect ensures cookies are set
  redirect(redirectPath)
}
