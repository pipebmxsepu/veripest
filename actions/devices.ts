"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

// Helper function to auto-register service in location
async function ensureServiceRegistered(locationId: string, serviceCategory: string) {
  const supabase = await createClient()

  // Check if service is already registered
  const { data: existing } = await supabase
    .from("client_location_services")
    .select("id")
    .eq("location_id", locationId)
    .eq("service_category", serviceCategory)
    .eq("is_active", true)
    .single()

  if (!existing) {
    // Register the service automatically
    await supabase.from("client_location_services").insert({
      location_id: locationId,
      service_category: serviceCategory,
      is_active: true,
    })
  }
}

export async function getLocationDevices(locationId: string) {
  const supabase = await createClient()

  // Get all devices first, then sort in JavaScript numerically
  const { data, error } = await supabase
    .from("client_location_devices")
    .select(`
      *,
      device_types (
        id,
        name,
        service_category,
        icon_name
      ),
      location_zones (
        id,
        name
      )
    `)
    .eq("location_id", locationId)
    .eq("is_active", true)

  if (error) throw error

  // Sort numerically by extracting the numeric part from device_number
  const sortedData = data?.sort((a, b) => {
    const numA = Number.parseInt(a.device_number.replace(/\D/g, "")) || 0
    const numB = Number.parseInt(b.device_number.replace(/\D/g, "")) || 0
    return numA - numB
  })

  return sortedData || []
}

export async function getDeviceTypes(companyId: string) {
  console.log("[v0] getDeviceTypes called with companyId:", companyId)
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("device_types")
    .select("*")
    .or(`company_id.eq.${companyId},company_id.is.null`)
    .eq("is_active", true)
    .order("service_category", { ascending: true })

  console.log("[v0] Device types query result:", { data, error })

  if (error) {
    console.error("[v0] Error fetching device types:", error)
    throw error
  }

  console.log("[v0] Returning device types:", data?.length || 0, "types found")
  return data
}

// Generates next correlative number in CRB format (001, 002, etc.) unique per location + zone
export async function getNextCRBNumber(locationId: string, zoneId?: string): Promise<string> {
  const supabase = await createClient()

  // Get device numbers from this location (optionally filtered by zone)
  let q = supabase
    .from("client_location_devices")
    .select("device_number")
    .eq("location_id", locationId)
    .eq("is_active", true)

  if (zoneId) {
    q = q.eq("zone_id", zoneId)
  }

  const { data, error } = await q

  if (error) throw error

  let nextNumber = 1
  if (data && data.length > 0) {
    // Extract all numeric values and find the maximum
    const numbers = data.map((d) => Number.parseInt(d.device_number.replace(/\D/g, "")) || 0).filter((n) => n > 0)

    if (numbers.length > 0) {
      const maxNumber = Math.max(...numbers)
      nextNumber = maxNumber + 1
    }
  }

  // Return formatted as 001, 002, 003, etc. (3 digits)
  return nextNumber.toString().padStart(3, "0")
}

export async function getNextDeviceNumber(
  locationId: string,
  isCorrelative: boolean,
  clientId?: string,
  zoneId?: string,
) {
  const supabase = await createClient()

  // device_number es varchar, asi que ordenarlo en SQL es alfabetico: con 10
  // unidades el mayor sale "9" y no "10", y la funcion sugiere un numero ya
  // usado. Se traen los numeros y se calcula el maximo numericamente.
  const maxNumero = (filas: { device_number: string | null }[] | null) =>
    (filas ?? []).reduce((max, f) => {
      const n = Number.parseInt(f.device_number ?? "", 10)
      return Number.isFinite(n) && n > max ? n : max
    }, 0)

  if (isCorrelative && clientId) {
    // Numeracion corrida entre las sedes del cliente: la sede A va del 1 al 10,
    // la B sigue en 11. Es lo que exigen los clientes certificados BRC, donde no
    // se puede repetir un numero de unidad.
    const { data, error } = await supabase
      .from("client_location_devices")
      .select("device_number, client_locations!inner(client_id)")
      .eq("is_active", true)
      .eq("client_locations.client_id", clientId)

    if (error) throw error
    return maxNumero(data as { device_number: string | null }[]) + 1
  }

  // Numeracion por zona: Exterior puede tener el #1 y Cocina tambien.
  let query = supabase
    .from("client_location_devices")
    .select("device_number")
    .eq("location_id", locationId)
    .eq("is_active", true)

  query = zoneId ? query.eq("zone_id", zoneId) : query.is("zone_id", null)

  const { data, error } = await query
  if (error) throw error
  return maxNumero(data) + 1
}

export async function createDevice(deviceData: {
  location_id: string
  device_type_id: string | null
  device_number?: string // Make optional - will be auto-generated with CRB
  device_name?: string
  location_detail?: string
  floor_level?: string
  zone?: string
  zone_id?: string
  service_type_id?: string
  correlated_device_id?: string
  installation_date?: string
  notes?: string
}) {
  const supabase = await createClient()

  const processedData = { ...deviceData }

  if (!processedData.device_number) {
    const nextNum = await getNextDeviceNumber(
      deviceData.location_id,
      false,
      undefined,
      deviceData.zone_id || undefined,
    )
    processedData.device_number = nextNum.toString()
  }

  if (deviceData.zone && !deviceData.zone_id) {
    try {
      const { data: existingZone } = await supabase
        .from("location_zones")
        .select("id")
        .eq("location_id", deviceData.location_id)
        .eq("name", deviceData.zone)
        .single()

      if (existingZone) {
        processedData.zone_id = existingZone.id
      } else {
        // Create new zone
        const { data: userProfile } = await supabase
          .from("user_profiles")
          .select("company_id")
          .eq("id", (await supabase.auth.getUser()).data.user?.id)
          .single()

        const { data: newZone } = await supabase
          .from("location_zones")
          .insert({
            location_id: deviceData.location_id,
            name: deviceData.zone,
            company_id: userProfile?.company_id,
          })
          .select()
          .single()

        if (newZone) {
          processedData.zone_id = newZone.id
        }
      }
    } catch (error) {
      console.error("[v0] Error processing zone:", error)
    }
  }

  if (!processedData.service_type_id && deviceData.device_type_id) {
    try {
      const { data: client } = await supabase
        .from("client_locations")
        .select("client_id")
        .eq("id", deviceData.location_id)
        .single()

      const { data: company } = await supabase.from("clients").select("company_id").eq("id", client?.client_id).single()

      const { data: deviceType } = await supabase
        .from("device_types")
        .select("service_category")
        .eq("id", deviceData.device_type_id)
        .single()

      const { data: serviceType } = await supabase
        .from("service_types")
        .select("id")
        .eq("company_id", company?.company_id)
        .eq("category", deviceType?.service_category)
        .single()

      if (serviceType) {
        processedData.service_type_id = serviceType.id
      }

      if (deviceType?.service_category) {
        await ensureServiceRegistered(deviceData.location_id, deviceType.service_category)
      }
    } catch (error) {
      console.error("[v0] Error linking to service type:", error)
    }
  }

  const { data, error } = await supabase.from("client_location_devices").insert(processedData).select().single()

  if (error) {
    console.error("[v0] Error inserting device:", { error, code: error.code, details: error.details, hint: error.hint, processedData })
    throw new Error(`Error al crear dispositivo: ${error.message}${error.details ? ` (${error.details})` : ""}`)
  }

  revalidatePath(`/dashboard/clients/[id]/locations/${deviceData.location_id}`)
  return data
}

export async function createBulkDevices(
  devices: Array<{
    location_id: string
    device_type_id: string
    device_number?: string
    device_name?: string
    location_detail?: string
    floor_level?: string
    zone?: string
    zone_id?: string
    service_type_id?: string
    installation_date?: string
  }>,
) {
  console.log("[v0] createBulkDevices called with:", {
    deviceCount: devices.length,
    firstDevice: devices[0],
  })

  const supabase = await createClient()

  let serviceCategoryToRegister: string | null = null
  if (devices.length > 0 && devices[0].device_type_id) {
    const { data: deviceType } = await supabase
      .from("device_types")
      .select("service_category")
      .eq("id", devices[0].device_type_id)
      .single()

    serviceCategoryToRegister = deviceType?.service_category || null
  }

  // Fetch existing device_numbers for this location + zone to avoid conflicts
  const locationId = devices[0]?.location_id
  const firstZoneId = devices[0]?.zone_id

  const { data: existingDevices } = (locationId && firstZoneId)
    ? await supabase
        .from("client_location_devices")
        .select("device_number")
        .eq("location_id", locationId)
        .eq("zone_id", firstZoneId)
    : { data: [] }

  const usedNumbers = new Set(
    (existingDevices ?? []).map((d: any) => parseInt(d.device_number, 10)).filter(Boolean),
  )

  // For each device that has a conflicting device_number, find the next available one
  let nextAvailable = usedNumbers.size > 0 ? Math.max(...usedNumbers) + 1 : 1

  const processedDevices = await Promise.all(
    devices.map(async (device, index) => {
      const processedDevice = { ...device }

      if (!processedDevice.device_number) {
        const zoneId = processedDevice.zone_id || undefined
        const nextNum = await getNextDeviceNumber(device.location_id, false, undefined, zoneId)
        processedDevice.device_number = (parseInt(nextNum.toString()) + index).toString().padStart(3, "0")
      }

      if (!device.zone_id && device.zone) {
        try {
          const { data: existingZone } = await supabase
            .from("location_zones")
            .select("id")
            .eq("location_id", device.location_id)
            .eq("name", device.zone)
            .single()

          if (existingZone) {
            processedDevice.zone_id = existingZone.id
          } else {
            const { data: userProfile } = await supabase
              .from("user_profiles")
              .select("company_id")
              .eq("id", (await supabase.auth.getUser()).data.user?.id)
              .single()

            const { data: newZone } = await supabase
              .from("location_zones")
              .insert({
                location_id: device.location_id,
                name: device.zone,
                company_id: userProfile?.company_id,
              })
              .select()
              .single()

            if (newZone) {
              processedDevice.zone_id = newZone.id
            }
          }
        } catch (error) {
          console.error("[v0] Error processing zone:", error)
        }
      }

      return {
        ...processedDevice,
        installation_date: processedDevice.installation_date || new Date().toISOString().split("T")[0],
      }
    }),
  )

  console.log("[v0] Processed devices:", processedDevices[0])

  try {
    const { data, error } = await supabase.from("client_location_devices").insert(processedDevices).select()

    if (error) {
      console.error("[v0] Error inserting bulk devices:", {
        error,
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      })
      throw error
    }

    if (serviceCategoryToRegister && devices.length > 0) {
      await ensureServiceRegistered(devices[0].location_id, serviceCategoryToRegister)
    }

    console.log("[v0] Bulk devices created successfully:", data?.length || 0, "devices")

    if (devices.length > 0) {
      revalidatePath(`/dashboard/clients/[id]/locations/${devices[0].location_id}`)
    }

    return data
  } catch (error: any) {
    console.error("[v0] Exception in createBulkDevices:", error)
    throw new Error(`Error al crear dispositivos: ${error.message || "Error desconocido"}`)
  }
}

export async function updateDevice(
  deviceId: string,
  updates: {
    device_type_id?: string
    device_number?: string
    device_name?: string
    location_detail?: string
    floor_level?: string
    zone?: string
    zone_id?: string
    service_type_id?: string
    correlated_device_id?: string
    installation_date?: string
    notes?: string
    is_active?: boolean
  },
) {
  console.log("[v0] updateDevice called with:", { deviceId, updates })
  const supabase = await createClient()

  try {
    const processedUpdates = { ...updates }
    if (updates.zone && !updates.zone_id) {
      try {
        const { data: device } = await supabase
          .from("client_location_devices")
          .select("location_id")
          .eq("id", deviceId)
          .single()

        const { data: existingZone } = await supabase
          .from("location_zones")
          .select("id")
          .eq("location_id", device?.location_id)
          .eq("name", updates.zone)
          .single()

        if (existingZone) {
          processedUpdates.zone_id = existingZone.id
        }
      } catch (error) {
        console.error("[v0] Error processing zone update:", error)
      }
    }

    const { data, error } = await supabase
      .from("client_location_devices")
      .update(processedUpdates)
      .eq("id", deviceId)
      .select()
      .single()

    if (error) {
      console.error("[v0] Error updating device:", error)
      return { success: false, error: error.message }
    }

    console.log("[v0] Device updated successfully:", data)
    revalidatePath(`/dashboard/clients/[id]/locations/[locationId]`)
    return { success: true, data }
  } catch (error: any) {
    console.error("[v0] Exception updating device:", error)
    return { success: false, error: error.message || "Error desconocido" }
  }
}

export async function deleteDevice(deviceId: string) {
  const supabase = await createClient()

  const { error } = await supabase.from("client_location_devices").update({ is_active: false }).eq("id", deviceId)

  if (error) throw error

  revalidatePath(`/dashboard/clients/[id]/locations/[locationId]`)
}

export async function deleteMultipleDevices(deviceIds: string[]) {
  console.log("[v0] deleteMultipleDevices called with:", deviceIds)
  const supabase = await createClient()

  const { error } = await supabase.from("client_location_devices").update({ is_active: false }).in("id", deviceIds)

  if (error) {
    console.error("[v0] Error deleting multiple devices:", error)
    throw error
  }

  console.log("[v0] Multiple devices deleted successfully")
  revalidatePath(`/dashboard/clients/[id]/locations/[locationId]`)
}

export async function deleteAreaService(serviceId: string) {
  const supabase = await createClient()

  const { error } = await supabase.from("client_location_services").update({ is_active: false }).eq("id", serviceId)

  if (error) throw error

  revalidatePath(`/dashboard/clients/[id]/locations/[locationId]`)
}

export async function getLocationZones(locationId: string) {
  console.log("[v0] getLocationZones called with locationId:", locationId)
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("location_zones")
    .select("*")
    .or(`location_id.eq.${locationId},location_id.is.null`)
    .eq("is_active", true)
    .order("is_global", { ascending: false })
    .order("name", { ascending: true })

  if (error) {
    console.error("[v0] Error fetching location zones:", error)
    throw error
  }

  console.log("[v0] Location zones found:", data?.length || 0)
  return data
}

export async function createLocationZone(zoneData: {
  location_id: string
  name: string
  description?: string
}) {
  const supabase = await createClient()

  const { data: userProfile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id)
    .single()

  const { data, error } = await supabase
    .from("location_zones")
    .insert({
      ...zoneData,
      company_id: userProfile?.company_id,
    })
    .select()
    .single()

  if (error) throw error

  revalidatePath(`/dashboard/clients/[id]/locations/${zoneData.location_id}`)
  return data
}

export async function updateLocationZone(
  zoneId: string,
  updates: {
    name?: string
    description?: string
    is_active?: boolean
  },
) {
  const supabase = await createClient()

  const { data, error } = await supabase.from("location_zones").update(updates).eq("id", zoneId).select().single()

  if (error) throw error

  revalidatePath(`/dashboard/clients/[id]/locations/[locationId]`)
  return data
}

export async function deleteLocationZone(zoneId: string) {
  const supabase = await createClient()

  const { error } = await supabase.from("location_zones").update({ is_active: false }).eq("id", zoneId)

  if (error) throw error

  revalidatePath(`/dashboard/clients/[id]/locations/[locationId]`)
}

export async function getLocationDevicesComplete(locationId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("v_devices_complete")
    .select("*")
    .eq("location_id", locationId)
    .eq("is_active", true)
    .order("device_number", { ascending: true })

  if (error) throw error
  return data
}

export async function createServiceOnly(serviceData: {
  location_id: string
  service_category: "desratizacion" | "desinsectacion" | "higienizado" | "sanitizacion"
  zone_id?: string
  zone?: string // New zone name to create
  notes?: string
}) {
  console.log("[v0] createServiceOnly called with:", serviceData)
  const supabase = await createClient()

  try {
    let finalZoneId = serviceData.zone_id

    if (!finalZoneId && serviceData.zone) {
      const { data: userProfile } = await supabase
        .from("user_profiles")
        .select("company_id")
        .eq("id", (await supabase.auth.getUser()).data.user?.id)
        .single()

      const { data: newZone, error: zoneError } = await supabase
        .from("location_zones")
        .insert({
          location_id: serviceData.location_id,
          name: serviceData.zone,
          company_id: userProfile?.company_id,
        })
        .select()
        .single()

      if (zoneError) {
        console.error("[v0] Error creating zone:", zoneError)
        throw new Error(`Error al crear la zona: ${zoneError.message}`)
      }

      finalZoneId = newZone.id
      console.log("[v0] New zone created:", newZone)
    }

    const { data: existing } = await supabase
      .from("client_location_services")
      .select("id, zone_id")
      .eq("location_id", serviceData.location_id)
      .eq("service_category", serviceData.service_category)
      .maybeSingle()

    if (existing) {
      console.log("[v0] Service already registered, updating:", existing)
      const { data, error } = await supabase
        .from("client_location_services")
        .update({
          last_service_date: new Date().toISOString(),
          is_active: true,
          zone_id: finalZoneId || null,
          notes: serviceData.notes || null,
        })
        .eq("id", existing.id)
        .select(`
          *,
          location_zones (
            id,
            name
          )
        `)
        .single()

      if (error) throw error
      console.log("[v0] Service updated successfully:", data)
      revalidatePath(`/dashboard/clients/[id]/locations/${serviceData.location_id}`)
      return data
    }

    const { data, error } = await supabase
      .from("client_location_services")
      .insert({
        location_id: serviceData.location_id,
        service_category: serviceData.service_category,
        zone_id: finalZoneId || null,
        notes: serviceData.notes || null,
        is_active: true,
        last_service_date: new Date().toISOString(),
      })
      .select(`
        *,
        location_zones (
          id,
          name
        )
      `)
      .single()

    if (error) {
      console.error("[v0] Error creating service:", error)
      throw error
    }

    console.log("[v0] Service created successfully:", data)
    revalidatePath(`/dashboard/clients/[id]/locations/${serviceData.location_id}`)
    return data
  } catch (error: any) {
    console.error("[v0] Exception in createServiceOnly:", error)
    throw new Error(`Error al registrar servicio: ${error.message || "Error desconocido"}`)
  }
}

export async function getLocationServices(locationId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("client_location_services")
    .select(
      `
      *,
      service_types (id, name, category),
      location_zones (id, name)
    `,
    )
    .eq("location_id", locationId)
    .eq("is_active", true)
    .order("created_at", { ascending: false })

  if (error) throw error
  return data
}

// Helper function to get service type by category
export async function getServiceTypeByCategory(category: string) {
  const supabase = await createClient()

  const { data, error } = await supabase.from("service_types").select("*").eq("category", category).limit(1).single()

  if (error) {
    console.error("Error fetching service type:", error)
    return null
  }

  return data
}

export async function bulkUpdateDevices(deviceIds: string[], updates: any) {
  console.log("[v0] bulkUpdateDevices called with:", { deviceIds, updates })
  const supabase = await createClient()

  try {
    // Process zone if needed
    const processedUpdates = { ...updates }

    if (updates.zone && !updates.zone_id) {
      // Get the location_id from the first device to create/find the zone
      const { data: device } = await supabase
        .from("client_location_devices")
        .select("location_id")
        .eq("id", deviceIds[0])
        .single()

      if (device) {
        // Check if zone exists
        const { data: existingZone } = await supabase
          .from("location_zones")
          .select("id")
          .eq("location_id", device.location_id)
          .eq("name", updates.zone)
          .single()

        if (existingZone) {
          processedUpdates.zone_id = existingZone.id
        } else {
          const { data: userProfile } = await supabase
            .from("user_profiles")
            .select("company_id")
            .eq("id", (await supabase.auth.getUser()).data.user?.id)
            .single()

          const { data: newZone } = await supabase
            .from("location_zones")
            .insert({
              location_id: device.location_id,
              name: updates.zone,
              company_id: userProfile?.company_id,
            })
            .select()
            .single()

          if (newZone) {
            processedUpdates.zone_id = newZone.id
          }
        }
      }
    }

    const { data, error } = await supabase
      .from("client_location_devices")
      .update(processedUpdates)
      .in("id", deviceIds)
      .select()

    if (error) {
      console.error("[v0] Error bulk updating devices:", error)
      throw error
    }

    console.log("[v0] Bulk devices updated successfully:", data?.length || 0)
    revalidatePath(`/dashboard/clients/[id]/locations/[locationId]`)
    return { success: true, data }
  } catch (error: any) {
    console.error("[v0] Exception in bulkUpdateDevices:", error)
    throw error
  }
}
