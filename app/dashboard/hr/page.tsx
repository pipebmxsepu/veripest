import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { DashboardHRPageClient } from "./components/hr-page-client"
import { isAttendanceEnabled } from "@/lib/plan-features"
import { toChileDateString } from "@/lib/attendance-calculations"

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

  const attendanceEnabled = await isAttendanceEnabled(profile.company_id)
  // El servidor corre en UTC; usar toISOString() aca hace que esta pantalla
  // muestre el dia equivocado por defecto durante varias horas cada tarde/
  // noche en Chile (mismo bug ya corregido en lib/attendance-calculations.ts).
  const today = toChileDateString(new Date().toISOString())

  return <DashboardHRPageClient companyId={profile.company_id} today={today} attendanceEnabled={attendanceEnabled} />
}
