import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { HistorialContent } from "./historial-content"

export default async function HistorialPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("id, role")
    .eq("id", user.id)
    .single()

  if (!profile || profile.role !== "technician") redirect("/login")

  const serviceFields = `
    id,
    scheduled_date,
    scheduled_time,
    status,
    client:clients(client_name),
    location:client_locations(location_name, address),
    service_type:service_types(name)
  `

  const { data: services } = await supabase
    .from("scheduled_services")
    .select(serviceFields)
    .eq("technician_id", user.id)
    .in("status", ["completed", "cancelled", "pending_validation"])
    .order("scheduled_date", { ascending: false })
    .order("scheduled_time", { ascending: false })
    .limit(50)

  return <HistorialContent services={services || []} />
}
