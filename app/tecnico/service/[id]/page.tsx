import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { ServiceExecutionFlow } from "./components/service-execution-flow"

export default async function ServiceExecutionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  const { data: service, error: serviceError } = await supabase
    .from("scheduled_services")
    .select(
      `
      *,
      client:clients(id, client_name, contact_phone, contact_person, contact_email, client_rut),
      location:client_locations(
        id, 
        location_name, 
        address, 
        latitude, 
        longitude,
        access_instructions,
        special_instructions
      ),
      service_type:service_types(id, name, category)
    `,
    )
    .eq("id", id)
    .single()

  // Fetch execution separately to avoid ambiguous FK error
  const { data: execution } = service
    ? await supabase.from("service_executions").select("*").eq("service_id", id).maybeSingle()
    : { data: null }

  const serviceWithExecution = service ? { ...service, execution } : null

  // Verify the technician owns this service
  if (!serviceWithExecution || serviceWithExecution.technician_id !== user.id) {
    redirect("/tecnico")
  }

  const { data: devices } = await supabase
    .from("client_location_devices")
    .select(
      `
      *,
      device_type:device_types(
        id, 
        name, 
        service_category,
        requires_bait,
        requires_product_application
      )
    `,
    )
    .eq("location_id", serviceWithExecution.location.id)
    .eq("is_active", true)
    .order("device_number")

  // Fetch technician warehouse first, then stock
  const { data: warehouse } = await supabase
    .from("technician_warehouses")
    .select("id")
    .eq("technician_id", user.id)
    .single()

  const { data: products } = warehouse
    ? await supabase
        .from("technician_warehouse_stock")
        .select(
          `
          *,
          product:inventory_products(
            id,
            name,
            storage_unit,
            application_unit,
            conversion_factor
          )
        `,
        )
        .eq("warehouse_id", warehouse.id)
        .gt("current_stock", 0)
    : { data: [] }

  return (
    <ServiceExecutionFlow
      service={serviceWithExecution}
      devices={devices || []}
      availableProducts={products || []}
      technicianId={user.id}
    />
  )
}
