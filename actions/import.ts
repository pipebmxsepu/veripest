"use server"

import ExcelJS from "exceljs"
import { createClient as createSupabaseClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import {
  CLIENTS_SHEET,
  LOCATIONS_SHEET,
  DEVICES_SHEET,
  CLIENTS_HEADERS,
  LOCATIONS_HEADERS,
  DEVICES_HEADERS,
  CLIENTS_EXAMPLE_ROW,
  LOCATIONS_EXAMPLE_ROW,
  DEVICES_EXAMPLE_ROW,
  INSTRUCTIONS_LINES,
  SERVICE_CATEGORIES,
  normalizeServiceCategory,
} from "@/lib/import-template"

export interface ParsedClientRow {
  rowNumber: number
  client_name: string
  client_rut: string
  contact_person: string
  contact_email: string
  contact_phone: string
  address: string
  city: string
  region: string
  existingClientId?: string
}

export interface ParsedLocationRow {
  rowNumber: number
  clientIndex: number
  location_name: string
  address: string
  city: string
  region: string
  contact_person: string
  contact_phone: string
  existingLocationId?: string
}

export interface ParsedDeviceRow {
  rowNumber: number
  clientIndex: number
  locationIndex: number
  device_number: string
  device_name: string
  service_category: string
  device_type_name: string
  location_detail: string
  existingDeviceId?: string
}

export interface ImportError {
  sheet: string
  row: number
  message: string
}

export interface DuplicateClientRow {
  rowNumber: number
  client_name: string
  matchedBy: "nombre" | "RUT"
}

export interface ParsedImport {
  clients: ParsedClientRow[]
  locations: ParsedLocationRow[]
  devices: ParsedDeviceRow[]
  errors: ImportError[]
  duplicates: DuplicateClientRow[]
}

export interface ClientImportBreakdown {
  client_name: string
  created: boolean
  matchedExisting: boolean
  locationsCreated: number
  devicesCreated: number
}

export async function generateImportTemplate() {
  const wb = new ExcelJS.Workbook()

  const instructionsSheet = wb.addWorksheet("Instrucciones")
  instructionsSheet.columns = [{ width: 90 }]
  INSTRUCTIONS_LINES.forEach((line) => instructionsSheet.addRow([line]))

  const clientsSheet = wb.addWorksheet(CLIENTS_SHEET)
  clientsSheet.columns = CLIENTS_HEADERS.map(() => ({ width: 24 }))
  clientsSheet.addRow([...CLIENTS_HEADERS])
  clientsSheet.addRow(CLIENTS_EXAMPLE_ROW)

  const locationsSheet = wb.addWorksheet(LOCATIONS_SHEET)
  locationsSheet.columns = LOCATIONS_HEADERS.map(() => ({ width: 24 }))
  locationsSheet.addRow([...LOCATIONS_HEADERS])
  locationsSheet.addRow(LOCATIONS_EXAMPLE_ROW)

  const devicesSheet = wb.addWorksheet(DEVICES_SHEET)
  devicesSheet.columns = DEVICES_HEADERS.map(() => ({ width: 24 }))
  devicesSheet.addRow([...DEVICES_HEADERS])
  devicesSheet.addRow(DEVICES_EXAMPLE_ROW)

  const buffer = await wb.xlsx.writeBuffer()
  const base64 = Buffer.from(buffer).toString("base64")
  return { success: true, base64 }
}

// columnCount fuerza el largo del array devuelto por fila (rellenando con "")
// para que el destructuring posicional de mas abajo (const [a,b,c] = row)
// no falle silenciosamente si las ultimas celdas de una fila vienen vacias
// -- ExcelJS no rellena celdas finales vacias como si hacia sheet_to_json.
function sheetRows(wb: ExcelJS.Workbook, sheetName: string, columnCount: number): string[][] {
  const sheet = wb.getWorksheet(sheetName)
  if (!sheet) return []
  const rows: string[][] = []
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return // Primera fila son encabezados -- se descarta.
    const values = (row.values as unknown[]).slice(1) // row.values es 1-indexado (values[0] = undefined)
    const cells: string[] = []
    for (let i = 0; i < columnCount; i++) {
      cells.push(String(values[i] ?? "").trim())
    }
    if (cells.some((cell) => cell)) rows.push(cells) // omite filas totalmente vacias
  })
  return rows
}

export async function parseImportFile(formData: FormData): Promise<{ success: boolean; data?: ParsedImport; error?: string }> {
  try {
    const file = formData.get("file") as File | null
    if (!file) return { success: false, error: "No se recibió ningún archivo" }

    const buffer = Buffer.from(await file.arrayBuffer())
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(buffer as any)

    const errors: ImportError[] = []

    // --- Clientes ---
    const clientRows = sheetRows(wb, CLIENTS_SHEET, CLIENTS_HEADERS.length)
    const clients: ParsedClientRow[] = []
    const clientNameToIndex = new Map<string, number>()

    clientRows.forEach((row, i) => {
      const rowNumber = i + 2 // +1 por header, +1 por indice 0-based
      const [client_name, client_rut, contact_person, contact_email, contact_phone, address, city, region] = row

      if (!client_name) {
        if (row.some((cell) => cell)) {
          errors.push({ sheet: CLIENTS_SHEET, row: rowNumber, message: "Falta el nombre del cliente" })
        }
        return
      }

      const key = client_name.trim().toLowerCase()
      if (clientNameToIndex.has(key)) {
        errors.push({
          sheet: CLIENTS_SHEET,
          row: rowNumber,
          message: `Nombre de cliente duplicado dentro del archivo: "${client_name}"`,
        })
        return
      }

      clientNameToIndex.set(key, clients.length)
      clients.push({
        rowNumber,
        client_name,
        client_rut: client_rut || "",
        contact_person: contact_person || "",
        contact_email: contact_email || "",
        contact_phone: contact_phone || "",
        address: address || "",
        city: city || "",
        region: region || "",
      })
    })

    // --- Duplicados contra clientes ya existentes en la empresa ---
    // Sin esto, subir el mismo archivo dos veces (o incluir un cliente que
    // ya se habia cargado a mano) crearia un cliente repetido en vez de
    // reutilizarlo y solo agregarle las sedes/dispositivos nuevos.
    const duplicates: DuplicateClientRow[] = []
    const supabaseForLookup = await createSupabaseClient()
    const {
      data: { user: lookupUser },
    } = await supabaseForLookup.auth.getUser()

    if (lookupUser) {
      const { data: lookupProfile } = await supabaseForLookup
        .from("user_profiles")
        .select("company_id")
        .eq("id", lookupUser.id)
        .single()

      if (lookupProfile?.company_id) {
        const { data: existingClients } = await supabaseForLookup
          .from("clients")
          .select("id, client_name, client_rut")
          .eq("company_id", lookupProfile.company_id)

        const existingByName = new Map<string, string>()
        const existingByRut = new Map<string, string>()
        for (const c of existingClients || []) {
          existingByName.set(c.client_name.trim().toLowerCase(), c.id)
          if (c.client_rut) existingByRut.set(c.client_rut.trim().toLowerCase(), c.id)
        }

        for (const row of clients) {
          const rutKey = row.client_rut.trim().toLowerCase()
          const nameKey = row.client_name.trim().toLowerCase()
          const matchId = (rutKey && existingByRut.get(rutKey)) || existingByName.get(nameKey)
          const matchedBy: "nombre" | "RUT" = rutKey && existingByRut.get(rutKey) ? "RUT" : "nombre"

          if (matchId) {
            row.existingClientId = matchId
            duplicates.push({ rowNumber: row.rowNumber, client_name: row.client_name, matchedBy })
          }
        }
      }
    }

    // --- Sedes ---
    const locationRows = sheetRows(wb, LOCATIONS_SHEET, LOCATIONS_HEADERS.length)
    const locations: ParsedLocationRow[] = []
    const locationKeyToIndex = new Map<string, number>()

    locationRows.forEach((row, i) => {
      const rowNumber = i + 2
      const [clientName, location_name, address, city, region, contact_person, contact_phone] = row

      if (!clientName && !location_name && !address) return // fila vacia

      if (!clientName || !location_name || !address) {
        errors.push({
          sheet: LOCATIONS_SHEET,
          row: rowNumber,
          message: "Faltan datos obligatorios (Cliente, Nombre de la Sede o Dirección)",
        })
        return
      }

      const clientIndex = clientNameToIndex.get(clientName.trim().toLowerCase())
      if (clientIndex === undefined) {
        errors.push({
          sheet: LOCATIONS_SHEET,
          row: rowNumber,
          message: `El cliente "${clientName}" no existe en la hoja Clientes`,
        })
        return
      }

      const key = `${clientIndex}::${location_name.trim().toLowerCase()}`
      if (locationKeyToIndex.has(key)) {
        errors.push({
          sheet: LOCATIONS_SHEET,
          row: rowNumber,
          message: `Sede duplicada para este cliente: "${location_name}"`,
        })
        return
      }

      locationKeyToIndex.set(key, locations.length)
      locations.push({
        rowNumber,
        clientIndex,
        location_name,
        address,
        city: city || "",
        region: region || "",
        contact_person: contact_person || "",
        contact_phone: contact_phone || "",
      })
    })

    // --- Dispositivos ---
    const deviceRows = sheetRows(wb, DEVICES_SHEET, DEVICES_HEADERS.length)
    const devices: ParsedDeviceRow[] = []

    deviceRows.forEach((row, i) => {
      const rowNumber = i + 2
      const [clientName, locationName, device_number, device_name, serviceCategoryRaw, device_type_name, location_detail] = row

      if (!clientName && !locationName && !device_number) return // fila vacia

      if (!clientName || !locationName || !device_number || !serviceCategoryRaw || !device_type_name) {
        errors.push({
          sheet: DEVICES_SHEET,
          row: rowNumber,
          message: "Faltan datos obligatorios (Cliente, Sede, Número, Categoría de Servicio o Tipo de Dispositivo)",
        })
        return
      }

      const clientIndex = clientNameToIndex.get(clientName.trim().toLowerCase())
      if (clientIndex === undefined) {
        errors.push({ sheet: DEVICES_SHEET, row: rowNumber, message: `El cliente "${clientName}" no existe en la hoja Clientes` })
        return
      }

      const locationIndex = locationKeyToIndex.get(`${clientIndex}::${locationName.trim().toLowerCase()}`)
      if (locationIndex === undefined) {
        errors.push({
          sheet: DEVICES_SHEET,
          row: rowNumber,
          message: `La sede "${locationName}" no existe para el cliente "${clientName}" en la hoja Sedes`,
        })
        return
      }

      const service_category = normalizeServiceCategory(serviceCategoryRaw)
      if (!service_category) {
        errors.push({
          sheet: DEVICES_SHEET,
          row: rowNumber,
          message: `Categoría de servicio inválida: "${serviceCategoryRaw}". Debe ser una de: ${SERVICE_CATEGORIES.map((c) => c.label).join(", ")}`,
        })
        return
      }

      devices.push({
        rowNumber,
        clientIndex,
        locationIndex,
        device_number,
        device_name: device_name || "",
        service_category,
        device_type_name,
        location_detail: location_detail || device_name || device_number,
      })
    })

    // --- Duplicados de sedes/dispositivos contra los que ya existen en
    // clientes reutilizados -- el bloque de arriba solo evita duplicar el
    // CLIENTE cuando ya existia por RUT/nombre, pero insertaba igual todas
    // sus sedes y dispositivos sin revisar si ya estaban cargados. Re-subir
    // el mismo archivo (o un archivo que agrega sedes a un cliente ya
    // cargado a mano) duplicaba cada sede y cada dispositivo existente.
    const reusedClientIds = clients
      .filter((c) => c.existingClientId)
      .map((c) => c.existingClientId as string)

    if (reusedClientIds.length > 0) {
      const { data: existingLocations } = await supabaseForLookup
        .from("client_locations")
        .select("id, client_id, location_name")
        .in("client_id", reusedClientIds)

      const existingLocationByKey = new Map<string, string>()
      for (const loc of existingLocations || []) {
        existingLocationByKey.set(`${loc.client_id}::${loc.location_name.trim().toLowerCase()}`, loc.id)
      }

      for (const row of locations) {
        const client = clients[row.clientIndex]
        if (!client.existingClientId) continue
        const matchId = existingLocationByKey.get(
          `${client.existingClientId}::${row.location_name.trim().toLowerCase()}`,
        )
        if (matchId) row.existingLocationId = matchId
      }

      const reusedLocationIds = locations.filter((l) => l.existingLocationId).map((l) => l.existingLocationId as string)

      if (reusedLocationIds.length > 0) {
        const { data: existingDevices } = await supabaseForLookup
          .from("client_location_devices")
          .select("id, location_id, device_number")
          .in("location_id", reusedLocationIds)

        const existingDeviceByKey = new Map<string, string>()
        for (const dev of existingDevices || []) {
          existingDeviceByKey.set(`${dev.location_id}::${dev.device_number.trim().toLowerCase()}`, dev.id)
        }

        for (const row of devices) {
          const location = locations[row.locationIndex]
          if (!location.existingLocationId) continue
          const matchId = existingDeviceByKey.get(
            `${location.existingLocationId}::${row.device_number.trim().toLowerCase()}`,
          )
          if (matchId) row.existingDeviceId = matchId
        }
      }
    }

    return { success: true, data: { clients, locations, devices, errors, duplicates } }
  } catch (error) {
    console.error("Error in parseImportFile:", error)
    return { success: false, error: "No se pudo leer el archivo. Verifica que sea un Excel (.xlsx) válido." }
  }
}

export async function confirmImport(parsed: ParsedImport) {
  try {
    const supabase = await createSupabaseClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) throw new Error("No autenticado")

    const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()
    if (!profile?.company_id) throw new Error("Usuario sin empresa asignada")
    const companyId = profile.company_id

    const failures: ImportError[] = []

    // 1. Clientes -- si ya existe uno igual (por RUT o nombre, detectado en
    // el parseo), se reutiliza su id en vez de crear un duplicado; sus
    // sedes/dispositivos nuevos igual se agregan a ese cliente existente.
    const clientIdByIndex = new Map<number, string>()
    const matchedExistingByIndex = new Set<number>()
    for (const [index, row] of parsed.clients.entries()) {
      if (row.existingClientId) {
        clientIdByIndex.set(index, row.existingClientId)
        matchedExistingByIndex.add(index)
        continue
      }

      const { data, error } = await supabase
        .from("clients")
        .insert({
          company_id: companyId,
          client_name: row.client_name,
          client_rut: row.client_rut || null,
          contact_person: row.contact_person || null,
          contact_email: row.contact_email || null,
          contact_phone: row.contact_phone || null,
          address: row.address || null,
          city: row.city || null,
          region: row.region || null,
          created_by: user.id,
        })
        .select("id")
        .single()

      if (error || !data) {
        failures.push({ sheet: CLIENTS_SHEET, row: row.rowNumber, message: error?.message || "Error al crear cliente" })
        continue
      }
      clientIdByIndex.set(index, data.id)
    }

    // Desglose por cliente -- para que el resumen final no sea solo 3
    // numeros globales, sino que muestre que se cargo en cada cliente.
    const locationsPerClient = new Map<number, number>()
    const devicesPerClient = new Map<number, number>()
    const locationIndexToClientIndex = new Map<number, number>()

    // 2. Sedes
    const locationIdByIndex = new Map<number, string>()
    let locationsCreatedCount = 0
    for (const [index, row] of parsed.locations.entries()) {
      const clientId = clientIdByIndex.get(row.clientIndex)
      if (!clientId) {
        failures.push({
          sheet: LOCATIONS_SHEET,
          row: row.rowNumber,
          message: "No se creó porque el cliente asociado falló",
        })
        continue
      }

      // Ya existia esta sede para el cliente reutilizado (detectado en el
      // parseo) -- se reutiliza en vez de duplicarla.
      if (row.existingLocationId) {
        locationIdByIndex.set(index, row.existingLocationId)
        locationIndexToClientIndex.set(index, row.clientIndex)
        continue
      }

      const { data, error } = await supabase
        .from("client_locations")
        .insert({
          client_id: clientId,
          location_name: row.location_name,
          address: row.address,
          city: row.city || null,
          region: row.region || null,
          contact_person: row.contact_person || null,
          contact_phone: row.contact_phone || null,
        })
        .select("id")
        .single()

      if (error || !data) {
        failures.push({ sheet: LOCATIONS_SHEET, row: row.rowNumber, message: error?.message || "Error al crear sede" })
        continue
      }
      locationIdByIndex.set(index, data.id)
      locationIndexToClientIndex.set(index, row.clientIndex)
      locationsPerClient.set(row.clientIndex, (locationsPerClient.get(row.clientIndex) || 0) + 1)
      locationsCreatedCount++
    }

    // 3. Tipos de dispositivo -- resolver existentes y crear los que falten
    const { data: existingTypes } = await supabase
      .from("device_types")
      .select("id, name, service_category")
      .eq("company_id", companyId)

    const deviceTypeIdByKey = new Map<string, string>()
    for (const t of existingTypes || []) {
      deviceTypeIdByKey.set(`${t.service_category}::${t.name.trim().toLowerCase()}`, t.id)
    }

    // 4. Dispositivos
    let devicesCreated = 0
    for (const row of parsed.devices) {
      const locationId = locationIdByIndex.get(row.locationIndex)
      if (!locationId) {
        failures.push({
          sheet: DEVICES_SHEET,
          row: row.rowNumber,
          message: "No se creó porque la sede asociada falló",
        })
        continue
      }

      // Ya existia este dispositivo (mismo numero) en la sede reutilizada.
      if (row.existingDeviceId) continue

      const typeKey = `${row.service_category}::${row.device_type_name.trim().toLowerCase()}`
      let deviceTypeId = deviceTypeIdByKey.get(typeKey)

      if (!deviceTypeId) {
        const { data: newType, error: typeError } = await supabase
          .from("device_types")
          .insert({
            company_id: companyId,
            name: row.device_type_name,
            service_category: row.service_category,
          })
          .select("id")
          .single()

        if (typeError || !newType) {
          failures.push({
            sheet: DEVICES_SHEET,
            row: row.rowNumber,
            message: typeError?.message || "Error al crear el tipo de dispositivo",
          })
          continue
        }
        deviceTypeId = newType.id as string
        deviceTypeIdByKey.set(typeKey, deviceTypeId)
      }

      const { error } = await supabase.from("client_location_devices").insert({
        location_id: locationId,
        device_type_id: deviceTypeId,
        device_number: row.device_number,
        device_name: row.device_name || null,
        location_detail: row.location_detail,
      })

      if (error) {
        failures.push({ sheet: DEVICES_SHEET, row: row.rowNumber, message: error.message })
        continue
      }
      devicesCreated++
      const ownerClientIndex = locationIndexToClientIndex.get(row.locationIndex)
      if (ownerClientIndex !== undefined) {
        devicesPerClient.set(ownerClientIndex, (devicesPerClient.get(ownerClientIndex) || 0) + 1)
      }
    }

    revalidatePath("/dashboard/clients")

    const breakdown: ClientImportBreakdown[] = parsed.clients.map((row, index) => ({
      client_name: row.client_name,
      created: clientIdByIndex.has(index),
      matchedExisting: matchedExistingByIndex.has(index),
      locationsCreated: locationsPerClient.get(index) || 0,
      devicesCreated: devicesPerClient.get(index) || 0,
    }))

    return {
      success: true,
      summary: {
        clientsCreated: clientIdByIndex.size - matchedExistingByIndex.size,
        clientsMatched: matchedExistingByIndex.size,
        locationsCreated: locationsCreatedCount,
        devicesCreated,
      },
      breakdown,
      failures,
    }
  } catch (error) {
    console.error("Error in confirmImport:", error)
    return { success: false, error: error instanceof Error ? error.message : "Error al importar los datos" }
  }
}
