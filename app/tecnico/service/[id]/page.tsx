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

  // Run service + warehouse + assignment check in parallel (all only need user.id)
  const [serviceResult, warehouseResult, assignmentResult] = await Promise.all([
    supabase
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
        service_type:service_types(id, name, category),
        service_categories
      `,
      )
      .eq("id", id)
      .single(),
    supabase
      .from("technician_warehouses")
      .select("id")
      .eq("technician_id", user.id)
      .single(),
    supabase
      .from("service_assigned_technicians")
      .select("technician_id")
      .eq("scheduled_service_id", id)
      .eq("technician_id", user.id)
      .maybeSingle(),
  ])

  const { data: service } = serviceResult
  const { data: warehouse } = warehouseResult

  // Un servicio puede tener mas de un tecnico asignado -- el acceso ya no
  // depende solo de ser el tecnico primario (technician_id), sino de estar
  // en service_assigned_technicians.
  const isAssigned = service?.technician_id === user.id || !!assignmentResult.data
  if (!service || !isAssigned) {
    redirect("/tecnico")
  }

  // Run execution + devices + area service zones in parallel
  const [executionResult, devicesResult, areaServicesResult] = await Promise.all([
    supabase.from("service_executions").select("*").eq("scheduled_service_id", id).maybeSingle(),
    supabase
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
        ),
        location_zones(id, name)
      `,
      )
      .eq("location_id", service.location.id)
      .eq("is_active", true)
      .order("device_number"),
    supabase
      .from("client_location_services")
      .select("id, service_type_id, zone_id, location_zones(id, name)")
      .eq("location_id", service.location.id)
      .eq("is_active", true),
  ])

  let execution = executionResult.data

  // If scheduled_services.status is in_progress but no execution row exists
  // (e.g. offline start that failed to sync), auto-create the execution
  if (service.status === "in_progress" && !execution) {
    const { data: newExecution } = await supabase
      .from("service_executions")
      .insert({
        scheduled_service_id: id,
        technician_id: user.id,
        started_at: new Date().toISOString(),
        execution_status: "in_progress",
      })
      .select()
      .single()
    if (newExecution) {
      execution = newExecution
    }
  }

  const serviceWithExecution = { ...service, execution }
  const devices = devicesResult.data

  const allServiceCategoryIds: string[] = (serviceWithExecution as any).service_categories || []
  let augmentedDevices = [...(devices || [])]

  // Resolve service category IDs to actual type objects so the flow knows what it's dealing with
  let allCategoryTypes: { id: string; name: string; category: string }[] = []

  if (allServiceCategoryIds.length > 0) {
    const { data: resolvedTypes } = await supabase
      .from("service_types")
      .select("id, name, category")
      .in("id", allServiceCategoryIds)

    if (resolvedTypes) {
      allCategoryTypes = resolvedTypes.map((st) => ({ ...st }))
      const existingCategories = new Set(
        augmentedDevices.map((d) => d.device_type?.service_category).filter(Boolean)
      )

      for (const svcType of resolvedTypes) {
        const rawCategory = (svcType.category || svcType.name || "").toLowerCase()
        const rawName = (svcType.name || "").toLowerCase()
        // Detect area-type desinsectación services (chemical treatments, not physical devices)
        const isDesinsectArea = rawCategory.includes("desinsect")
          && !rawName.includes("tuv") && !rawName.includes("lampara") && !rawName.includes("lámpara")
          && !rawName.includes("ultravioleta") && !rawName.includes("equipo")
        const isAreaType = rawCategory.includes("higieniz")
          || rawCategory.includes("sanitiz")
          || isDesinsectArea
        const category = rawCategory.includes("higieniz")
          ? "higienizacion"
          : rawCategory.includes("sanitiz")
          ? "sanitizacion"
          : isDesinsectArea
          ? "desinsectacion_quimica"
          : rawCategory.replace(/\s+/g, "_") || "general"

        // Also normalize category in allCategoryTypes so the flow creates separate steps
        const catEntry = allCategoryTypes.find((t) => t.id === svcType.id)
        if (catEntry) catEntry.category = category
        // Always create virtual device for area-type services, even if devices with same category exist
        if (isAreaType || !existingCategories.has(category)) {
          augmentedDevices.push({
            id: `virtual_${svcType.id}`,
            device_number: 1,
            device_name: `Aplicación General — ${svcType.name}`,
            location_id: serviceWithExecution.location.id,
            is_active: true,
            is_virtual: true,
            device_type: {
              id: svcType.id,
              name: svcType.name,
              service_category: category,
              requires_bait: false,
              requires_product_application: true,
            },
          })
        }
      }
    }
  }

  // Ensure every physical device category has a service type entry in allCategoryTypes.
  // This handles cases like TUV devices that exist in client_location_devices
  // but may not have a corresponding service_type in service_categories.
  const categoriesWithSteps = new Set(allCategoryTypes.map((t) => t.category))
  const physicalDeviceCategories = new Set<string>()
  for (const d of augmentedDevices) {
    if (!d.is_virtual && d.device_type?.service_category) {
      physicalDeviceCategories.add(d.device_type.service_category)
    }
  }
  for (const cat of physicalDeviceCategories) {
    if (!categoriesWithSteps.has(cat)) {
      allCategoryTypes.push({
        id: `device-cat-${cat}`,
        name: cat === "desratizacion" ? "Desratización"
          : cat === "desinsectacion" ? "Desinsectación"
          : cat === "desinsectacion_tuv" ? "Monitoreo TUV"
          : cat === "higienizacion" ? "Higienización"
          : cat,
        category: cat,
      })
    }
  }

  // Fetch products (depends on warehouse)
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
            conversion_factor,
            service_category
          )
        `,
        )
        .eq("warehouse_id", warehouse.id)
    : { data: [] }

  // Build zone map for area services: { serviceTypeId -> zoneName }
  const areaServiceZones: Record<string, string> = {}
  for (const svc of areaServicesResult.data || []) {
    if (svc.service_type_id && svc.location_zones) {
      const zoneName = Array.isArray(svc.location_zones)
        ? svc.location_zones[0]?.name
        : (svc.location_zones as any)?.name
      if (zoneName) {
        areaServiceZones[svc.service_type_id] = zoneName
      }
    }
  }

  return (
    <ServiceExecutionFlow
      service={serviceWithExecution}
      devices={augmentedDevices}
      availableProducts={products || []}
      technicianId={user.id}
      allCategoryTypes={allCategoryTypes}
      areaServiceZones={areaServiceZones}
    />
  )
}
