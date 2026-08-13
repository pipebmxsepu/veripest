import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { HRPageClient } from "./components/hr-page-client"
import { toChileDateString } from "@/lib/attendance-calculations"

export const dynamic = "force-dynamic"

export default async function HRPage() {
  const supabase = await createClient()

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) redirect("/login")

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single()

  if (!profile) redirect("/admin")

  const today = toChileDateString(new Date().toISOString())

  return <HRPageClient companyId={profile.company_id} today={today} />
}
