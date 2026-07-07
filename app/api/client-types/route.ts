import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function GET() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { data: userProfile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  if (!userProfile) {
    return NextResponse.json({ error: "User profile not found" }, { status: 404 })
  }

  const { data: clientTypes, error } = await supabase
    .from("client_types")
    .select("id, type_name, type_code")
    .eq("company_id", userProfile.company_id)
    .eq("is_active", true)
    .order("type_name")

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(clientTypes)
}
