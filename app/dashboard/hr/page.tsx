import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { DashboardHRPageClient } from "./components/hr-page-client"

export const dynamic = "force-dynamic"

export default async function DashboardHRPage() {
  const supabase = await createClient()

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) redirect("/login")

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  if (!profile || !profile.company_id) redirect("/dashboard")

  const today = new Date().toISOString().split("T")[0]

  return <DashboardHRPageClient companyId={profile.company_id} today={today} />
}
