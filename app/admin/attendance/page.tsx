import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { AttendancePageClient } from "./components/attendance-page-client"

export const dynamic = "force-dynamic"

export default async function AttendancePage() {
  const supabase = await createClient()

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) redirect("/login")

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  if (!profile) redirect("/admin")

  const today = new Date().toISOString().split("T")[0]

  return <AttendancePageClient companyId={profile.company_id} today={today} />
}
