import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { ProfileContent } from "./profile-content"

export default async function ProfilePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("id, role, full_name, phone, company_id")
    .eq("id", user.id)
    .single()

  if (!profile || profile.role !== "technician") redirect("/login")

  const { data: company } = await supabase
    .from("companies")
    .select("company_name")
    .eq("id", profile.company_id)
    .single()

  return (
    <ProfileContent
      name={profile.full_name || ""}
      email={user.email || ""}
      phone={profile.phone || ""}
      company={company?.company_name || ""}
    />
  )
}
