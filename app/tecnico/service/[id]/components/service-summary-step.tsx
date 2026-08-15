"use client"

import { useState, useRef, useMemo, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { CheckCircle2, AlertCircle, FileText, Package, ArrowLeft, Pen, Trash2, User, WifiOff, Camera, X, MapPin, ChevronDown, ChevronRight, Sparkles, Bug, Activity, Shield, Clock, Loader2 } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { AccumulatedMaterials, DetectedPest, EquipmentCondition, ZoneSummary } from "@/types/service-execution"
import { queueOperation, saveDraftCompletion, saveDraftProductUsage, getCachedFormFields, cacheFormFields } from "@/lib/offline-db"
import { SERVICE_CATEGORY_LABELS } from "@/lib/service-categories"
import { getDeviceFormFields } from "@/actions/service-execution"

interface ServiceSummaryStepProps {
  serviceId: string
  executionId: string
  service: any
  devices: any[]
  inspectedDevices: Set<string>
  inspectionSavedData: Record<string, Record<string, unknown>>
  accumulatedMaterials: AccumulatedMaterials
  availableProducts: any[]
  onComplete: () => void
  onBackToInspection: () => void
  completedAreaData?: Record<string, Record<string, unknown>>
  completedCategoryIds?: Set<string>
  areaServiceZones?: Record<string, string>
  categorySteps?: { id: string; name: string; category: string; type: string; deviceCount: number; completed: boolean }[]
}

interface ProductAssignment {
  material_type: "bait" | "unit" | "plate" | "cv_plate" | "tube" | "chemical"
  device_type_name: string
  service_category: string
  total_quantity: number
  unit: string
  product_id: string | null
  split: boolean
  product_id_2: string | null
  quantity_2: number
}

// ── Valores exactos de "estado" por tipo de dispositivo, usados en
// "Condiciones de Equipos" (ver equipmentConditions mas abajo). Un tipo de
// dispositivo nuevo con un valor de estado que no este en ninguna de estas
// tres tablas cae en el "else" que muestra el texto tal cual, en vez de
// perderse en silencio.
const ESTADO_CONDITION_DANADO = new Set(["Deteriorada", "Dañada", "Dañado", "Mal estado"])
const ESTADO_CONDITION_PROPIA = new Set(["Extraviada", "Bloqueada", "Extraviado", "Saturada"])
// Campos que ya muestra alguna tarjeta curada (Trabajo Realizado, Plagas
// Detectadas, Condiciones de Equipos, Tratamientos de Área). Todo lo demas
// que el tecnico haya respondido con un valor real cae en la tarjeta
// "Otros Datos Registrados" mas abajo, para que un campo nuevo (o uno que
// las tarjetas curadas no cubren hoy, como "observaciones") no desaparezca
// en silencio del resumen.
const CAMPOS_YA_CUBIERTOS = new Set([
  // Dispositivos fisicos (11 tipos, device_type_custom_fields)
  "cambio_lamina", "cambio_placa", "cambio_placa_adhesiva", "cambio_tablero", "cambio_tubo",
  "cantidad_aproximada", "cantidad_capturada", "cantidad_roedores",
  "equipo_operativo", "equipo_presente", "especie_capturada", "especie_otra",
  "estado", "estado_conservacion", "estado_equipo", "estado_dispositivo",
  "estado_lamina_adhesiva", "estado_lamina", "estado_tubo_uv",
  "insectos_capturados", "motivo_mal_estado", "motivo_reposicion_cebo",
  "porcentaje_consumo", "porcentaje_saturacion", "reemplazo_lamina", "repone_cebo",
  "repone_unidad", "tipo_insecto", "tipo_insecto_otro", "tipo_insectos", "tipo_tratamiento",
  "tipos_control", "ubicacion_tratamiento", "unidad_presente", "uso_laminas", "zona_tratamiento",
  // Tratamientos de area (getDefaultFormFields, nombres reales -- ver
  // comentario en areaTreatments; distintos de device_type_custom_fields)
  "metodologia", "metodo_aplicacion", "metodo_aplicacion_otro",
  "tiempo_reingreso_min", "tiempo_ventilacion", "senalizacion",
  "plaga_controlada", "plaga_voladores", "plaga_voladores_otro",
  "plaga_rastreros", "plaga_rastreros_otro", "plaga_aracnidos", "plaga_aracnidos_otro",
  "plaga_en_transito", "plaga_en_reproduccion",
])

// "observaciones" solo esta cubierto en la tarjeta de Tratamientos de Área
// (se muestra ahi tal cual) -- para dispositivos fisicos ninguna tarjeta
// curada la muestra, asi que debe seguir cayendo en el fallback.
const CAMPOS_YA_CUBIERTOS_AREA = new Set([...CAMPOS_YA_CUBIERTOS, "observaciones"])

// Etiquetas de los campos de tratamiento de area que "Otros Datos
// Registrados" no cubre con una tarjeta curada -- sobre todo el formulario
// de Sanitizado, que trae mucho mas detalle (concentracion, dosis, area
// evacuada, nivel de riesgo, etc.) del que vale la pena armar una tarjeta a
// mano. Nombres tomados de getDefaultFormFields() en actions/service-execution.ts.
const AREA_FIELD_LABELS: Record<string, string> = {
  tipo_sanitizacion: "Tipo de Sanitización",
  tipo_sanitizacion_otro: "Especificar tipo",
  concentracion: "Concentración (%)",
  dosis_m2: "Dosis por m²",
  area_total_m2: "Área Total Tratada (m²)",
  area_evacuada: "¿El área fue evacuada?",
  razon_no_evacuada: "Razón de no evacuar",
  tiempo_exposicion: "Tiempo de Exposición (min)",
  areas_especificas: "Áreas Específicas",
  nivel_riesgo_biologico: "Nivel de Riesgo Biológico",
  seguimiento_riesgo: "¿Se recomienda seguimiento?",
  muestras_validacion: "¿Se tomaron muestras para validación?",
}

const ESTADO_DETALLE_OK: Record<string, string> = {
  "Buena": "Buen estado",
  "Bien": "Buen estado",
  "Intacta": "Intacta",
  "Sin captura": "Sin captura",
  "Captura": "Con captura",
  "Con captura": "Con captura",
  "Disparada": "Disparada",
}

export function ServiceSummaryStep({
  serviceId,
  executionId,
  service,
  devices,
  inspectedDevices,
  inspectionSavedData,
  accumulatedMaterials,
  availableProducts,
  onComplete,
  onBackToInspection,
  completedAreaData = {},
  completedCategoryIds = new Set(),
  areaServiceZones = {},
  categorySteps = [],
}: ServiceSummaryStepProps) {
  // ── Device lookup Map for O(1) access ──
  const devicesMap = useMemo(() => {
    const map = new Map<string, any>()
    for (const d of devices) map.set(d.id, d)
    return map
  }, [devices])

  // ── Auto-generate work description ──
  const autoWorkDescription = useMemo(() => {
    const parts: string[] = []
    const locationName = service?.location?.location_name || ""

    // Group devices by service category AND zone
    const byCatZone: Record<string, { devices: any[]; zoneCounts: Record<string, number> }> = {}
    for (const deviceId of Array.from(inspectedDevices)) {
      const device = devicesMap.get(deviceId)
      if (!device) continue
      const cat = device.device_type?.service_category || "general"
      const zone = device.location_zones?.name || device.location_detail || device.zone_name || ""
      const key = `${cat}::${zone}`
      if (!byCatZone[key]) {
        byCatZone[key] = { devices: [], zoneCounts: {} }
      }
      byCatZone[key].devices.push(device)
      const typeName = device.device_type?.name || device.device_types?.name || "Unidad"
      byCatZone[key].zoneCounts[typeName] = (byCatZone[key].zoneCounts[typeName] || 0) + 1
    }

    // Process each category + zone group
    for (const [key, data] of Object.entries(byCatZone)) {
      const [cat, zone] = key.split("::")
      const zoneText = zone ? ` en ${zone}` : locationName ? ` en ${locationName}` : ""

      // ── DESRATIZACIÓN ──
      if (cat === "desratizacion" || cat === "desratización") {
        let totalCapturados = 0
        let tieneCaptura = false
        let tieneReposicionCebo = false
        let motivoReposicion = ""
        let unidadesReemplazadas: string[] = []
        let reemplazosLamina: string[] = []
        const speciesFound: Record<string, number> = {}

        for (const device of data.devices) {
          const saved = inspectionSavedData[device.id] || {}
          const typeName = device.device_type?.name || device.device_types?.name || ""

          const estado = saved["estado"] || saved["estado_conservacion"] || ""
          if (estado === "Captura" || estado === "Con captura") {
            tieneCaptura = true
            const qty = Number(saved["cantidad_capturada"] || saved["cantidad_roedores"] || 0)
            totalCapturados += qty
            const species = String(saved["especie_capturada"] || "Roedor")
            if (species !== "Otro" && species !== "No aplica") {
              speciesFound[species] = (speciesFound[species] || 0) + qty
            }
          }

          if (saved["repone_cebo"] === true) {
            tieneReposicionCebo = true
            const motivo = saved["motivo_reposicion_cebo"]
            if (motivo && !motivoReposicion) motivoReposicion = String(motivo)
          }

          if (saved["unidad_presente"] === false && saved["repone_unidad"] === true) {
            unidadesReemplazadas.push(typeName || "unidad")
          } else if (estado === "Extraviada" || estado === "Bloqueada") {
            if (saved["repone_unidad"] === true) {
              const reasonLabel = estado === "Extraviada" ? "extravío" : "bloqueo"
              unidadesReemplazadas.push(`${typeName || "unidad"} por ${reasonLabel}`)
            }
          }

          // Captura Viva con Lámina: lamina replacement
          if (saved["reemplazo_lamina"] === true) {
            reemplazosLamina.push(typeName || "lámina adhesiva")
          }
        }

        // Captures sentence
        if (tieneCaptura && totalCapturados > 0) {
          const speciesList = Object.entries(speciesFound)
          if (speciesList.length > 0) {
            const speciesText = speciesList.map(([sp, qty]) => `${qty} ${sp.toLowerCase()}${qty > 1 ? "s" : ""}`).join(", ")
            parts.push(`Se ${totalCapturados === 1 ? "retira" : "retiran"} ${totalCapturados} ${totalCapturados === 1 ? "roedor" : "roedores"} capturado${totalCapturados === 1 ? "" : "s"} (${speciesText})${zoneText}.`)
          } else {
            const word = totalCapturados === 1 ? "roedor" : "roedores"
            parts.push(`Se ${totalCapturados === 1 ? "retira" : "retiran"} ${totalCapturados} ${word} capturado${totalCapturados === 1 ? "" : "s"}${zoneText}.`)
          }
        }

        // Bait replacement sentence with reason
        if (tieneReposicionCebo) {
          const reasonText = motivoReposicion ? ` por ${motivoReposicion.toLowerCase()}` : ""
          parts.push(`Se reponen cebos${reasonText}${zoneText}.`)
        }

        // Replaced units sentence
        if (unidadesReemplazadas.length > 0) {
          const unique = [...new Set(unidadesReemplazadas)]
          parts.push(`Se reponen ${unique.join(", ")}${zoneText}.`)
        }

        // Lamina replacement (Captura Viva con Lámina)
        if (reemplazosLamina.length > 0) {
          const unique = [...new Set(reemplazosLamina)]
          parts.push(`Se reemplaza ${unique.join(", ")}${zoneText}.`)
        }
      }

      // ── DESINSECTACIÓN ──
      else if (cat === "desinsectacion" || cat === "desinsectación") {
        let tieneTratamiento = false
        let tieneTuv = false
        let ubicacion = ""
        let cambioLaminaCount = 0
        let cambioTuboCount = 0
        let cambioTableroCount = 0
        let equipoOperativoCount = 0
        let equipoNoOperativoCount = 0
        const equipoDetailsSet = new Set<string>()
        const isUVLampName = (n: string) => {
          const nl = n.toLowerCase()
          return nl.includes("tuv") || nl.includes("uv") || nl.includes("lampara") || nl.includes("lámpara") || nl.includes("luz") || nl.includes("electro") || nl.includes("insectocutor") || nl.includes("control de vuelo") || nl.includes("equipo uv")
        }
        const insectNames: Record<string, string> = {
          moscas: "moscas", moscas_metalicas: "moscas metálicas", moscas_cadavericas: "moscas cadavéricas",
          drosofilas: "drosófilas", avispas: "avispas", zancudos_mosquitos: "zancudos/mosquitos", polillas: "polillas",
          otros_insectos: "otros insectos", cucarachas: "cucarachas", mosquitos: "mosquitos",
        }
        const insectsFound: string[] = []
        for (const device of data.devices) {
          const saved = inspectionSavedData[device.id] || {}
          const typeName = device.device_type?.name || device.device_types?.name || ""
          if (isUVLampName(typeName)) tieneTuv = true
          const tipoTratamiento = saved["tipo_tratamiento"] || saved["metodologia"]
          if (tipoTratamiento) tieneTratamiento = true
          const ubic = saved["ubicacion_tratamiento"] || saved["zona_tratamiento"]
          if (ubic) ubicacion = String(ubic)
          // Plate change — DB: "uso_laminas", hardcoded: "cambio_lamina"/"cambio_placa"
          if (saved["cambio_placa"] === true || saved["cambio_placa_adhesiva"] === true || saved["cambio_lamina"] === true || saved["uso_laminas"] === true) {
            cambioLaminaCount++
          }
          if (saved["cambio_tubo"] === true) {
            cambioTuboCount++
          }
          if (saved["cambio_tablero"] === true) {
            cambioTableroCount++
          }
          // Equipment status — DB: "estado", hardcoded: "estado_equipo"/"estado_tubo_uv"
          const estadoEquipo = saved["estado_equipo"] || saved["estado"]
          if (saved["equipo_operativo"] === true) equipoOperativoCount++
          else if (saved["equipo_operativo"] === false) equipoNoOperativoCount++
          const tuboEstado = saved["estado_tubo_uv"]
          if (tuboEstado) equipoDetailsSet.add(`Tubo UV: ${tuboEstado}`)
          // Lamina status — DB: "porcentaje_saturacion", hardcoded: "estado_lamina_adhesiva"
          const laminaEstado = saved["estado_lamina_adhesiva"] || saved["porcentaje_saturacion"]
          if (laminaEstado) equipoDetailsSet.add(`Lámina: ${laminaEstado}`)
          if (estadoEquipo) equipoDetailsSet.add(`Equipo: ${estadoEquipo}`)
          // Skip insect collection for TUV — they indicate plate saturation, not field findings
          if (!isUVLampName(typeName)) {
            // Individual insect counts (hardcoded form)
            for (const [field, label] of Object.entries(insectNames)) {
              const qty = Number(saved[field] || 0)
              if (qty > 0) {
                const text = qty === 1 ? `1 ${label}` : `${qty} ${label}`
                if (!insectsFound.some((s) => s.endsWith(label))) insectsFound.push(text)
              }
            }
            // DB form: tipo_insectos multiselect + percentage fields
            const tipoInsectos = saved["tipo_insectos"]
            if (Array.isArray(tipoInsectos) && tipoInsectos.length > 0) {
              for (const insect of tipoInsectos) {
                const insectLower = String(insect).toLowerCase()
                if (!insectsFound.some((s) => s.toLowerCase().includes(insectLower))) {
                  insectsFound.push(String(insect))
                }
              }
            }
            // Adhesive traps: tipo_insecto + cantidad_aproximada
            if (saved["insectos_capturados"] === true && saved["tipo_insecto"]) {
              const tipoLabel = String(saved["tipo_insecto"])
              const tipoFinal = saved["tipo_insecto_otro"] && tipoLabel === "Otro" ? String(saved["tipo_insecto_otro"]) : tipoLabel
              const plural = tipoFinal.endsWith("a") ? `${tipoFinal}s` : `${tipoFinal}s`
              const rango = saved["cantidad_aproximada"] ? String(saved["cantidad_aproximada"]) : ""
              const text = rango ? `${rango} ${plural.toLowerCase()}` : plural.toLowerCase()
              if (!insectsFound.some((s) => s.toLowerCase().includes(plural.toLowerCase()))) insectsFound.push(text)
            }
          }
        }
        const ubicText = ubicacion ? ` en ${ubicacion}` : zoneText
        if (tieneTuv && !tieneTratamiento) {
          const accion = cambioLaminaCount > 0 ? "lámina adhesiva" : "equipo TUV"
          parts.push(`Se cambia ${accion} de equipo TUV${zoneText}.`)
        } else if (tieneTratamiento) {
          parts.push(`Se desinsecta${ubicText}.`)
        } else {
          parts.push(`Se desinsecta${zoneText}.`)
        }

        if (insectsFound.length > 0) {
          parts.push(`Se detectan ${insectsFound.join(", ")}.`)
        }
        if (!tieneTuv) {
          if (cambioLaminaCount > 0) {
            parts.push(`Se ${cambioLaminaCount === 1 ? "cambia" : "cambian"} ${cambioLaminaCount === 1 ? "la lámina adhesiva" : `${cambioLaminaCount} láminas adhesivas`}${zoneText}.`)
          }
          if (cambioTableroCount > 0) {
            parts.push(`Se ${cambioTableroCount === 1 ? "cambia" : "cambian"} ${cambioTableroCount === 1 ? "el tablero adhesivo" : `${cambioTableroCount} tableros adhesivos`}${zoneText}.`)
          }
          if (cambioTuboCount > 0) {
            parts.push(`Se ${cambioTuboCount === 1 ? "cambia" : "cambian"} ${cambioTuboCount === 1 ? "el tubo UV" : `${cambioTuboCount} tubos UV`}${zoneText}.`)
          }
        }
      }

      // ── HIGIENIZACIÓN ──
      else if (cat === "higienizacion" || cat === "higienizado" || cat === "higienización") {
        parts.push(`Se higienizan las áreas.${zoneText ? ` ${zoneText.trimStart()}.` : ""}`)
      }

      // ── SANITIZACIÓN ──
      else if (cat === "sanitizacion" || cat === "sanitización") {
        parts.push(`Se sanitizan las áreas.${zoneText ? ` ${zoneText.trimStart()}.` : ""}`)
      }

      // ── OTHER ──
      else {
        const label = cat
        parts.push(`Se realiza ${label}${zoneText}.`)
      }
    }

    // Add area services (higienización/sanitización from virtual categories)
    for (const catId of Array.from(completedCategoryIds)) {
      if (catId.startsWith("virtual_")) {
        const serviceTypeId = catId.replace("virtual_", "")
        const areaZone = areaServiceZones[serviceTypeId] || ""
        const zoneText = areaZone ? ` en ${areaZone}` : ""
        if (catId.includes("higien")) {
          parts.push(`Se higienizan las áreas${zoneText}.`)
        } else if (catId.includes("sanit")) {
          parts.push(`Se sanitizan las áreas${zoneText}.`)
        } else {
          const label = catId.replace("virtual_", "").replace(/_/g, " ")
          parts.push(`Se realiza ${label}${zoneText}.`)
        }
      }
    }

    // Add pending (skipped) categories
    const skippedCats = categorySteps.filter((s) => !completedCategoryIds.has(s.id))
    if (skippedCats.length > 0) {
      const skippedNames = skippedCats.map((s) =>
        SERVICE_CATEGORY_LABELS[s.category?.toLowerCase()] || s.name
      )
      const joined = skippedNames.join(", ")
      parts.push(`Se dejaron pendientes: ${joined}.`)
    }

    if (parts.length === 0) {
      const contractType = service?.service_type?.name ?? ""
      if (contractType) parts.push(`Se realiza ${contractType.toLowerCase()}.`)
    }

    // Deduplicate identical sentences
    const unique = [...new Set(parts)]
    return unique.join(" ")
  }, [inspectedDevices, devices, inspectionSavedData, service, completedCategoryIds, completedAreaData, areaServiceZones, categorySteps])

  // ── Extract detected pests from inspection data ──
  const detectedPests = useMemo<DetectedPest[]>(() => {
    const pests: DetectedPest[] = []
    const seen = new Set<string>()

    for (const deviceId of Array.from(inspectedDevices)) {
      const saved = inspectionSavedData[deviceId]
      if (!saved) continue
      const device = devicesMap.get(deviceId)
      const zone = device?.location_zones?.name || device?.location_detail || device?.zone_name || ""

      // Insect counts from TUV / desinsectacion devices
      const insectFields: Record<string, string> = {
        moscas: "Moscas",
        moscas_metalicas: "Moscas metálicas",
        moscas_cadavericas: "Moscas cadavéricas",
        drosofilas: "Drosófilas",
        avispas: "Avispas",
        zancudos_mosquitos: "Zancudos/Mosquitos",
        polillas: "Polillas",
        otros_insectos: "Otros insectos",
        cucarachas: "Cucarachas",
      }
      for (const [field, label] of Object.entries(insectFields)) {
        const val = Number(saved[field] || 0)
        if (val > 0) {
          const key = `${label}::${zone}`
          if (!seen.has(key)) {
            seen.add(key)
            pests.push({ name: label, count: val, source: "inspection", zone })
          }
        }
      }

      // DB form: tipo_insectos multiselect (no individual counts)
      const tipoInsectos = saved["tipo_insectos"]
      if (Array.isArray(tipoInsectos)) {
        for (const insect of tipoInsectos) {
          const insectStr = String(insect)
          const key = `${insectStr}::${zone}`
          if (!seen.has(key)) {
            seen.add(key)
            pests.push({ name: insectStr, count: null, source: "inspection", zone })
          }
        }
      }

      // Adhesive traps: tipo_insecto (select) + cantidad_aproximada (select range)
      if (saved["insectos_capturados"] === true && saved["tipo_insecto"]) {
        const tipoLabel = String(saved["tipo_insecto"])
        const tipoFinal = saved["tipo_insecto_otro"] && tipoLabel === "Otro" ? String(saved["tipo_insecto_otro"]) : tipoLabel
        const rango = saved["cantidad_aproximada"] ? String(saved["cantidad_aproximada"]) : null
        const countApprox = rango === "Más de 50" ? 50
          : rango === "21-50" ? 35
          : rango === "6-20" ? 13
          : rango === "1-5" ? 3
          : null
        const key = `${tipoFinal}::${zone}`
        if (!seen.has(key)) {
          seen.add(key)
          pests.push({ name: tipoFinal, count: countApprox, source: "inspection", zone })
        }
      }

      // Rodent captures from desratizacion
      const captured = Number(saved["cantidad_capturada"] || saved["cantidad_roedores"] || 0)
      if (captured > 0) {
        const species = saved["especie_capturada"] || "Roedor"
        const name = species !== "Otro" ? String(species) : "Roedor"
        const key = `${name}::${zone}`
        if (!seen.has(key)) {
          seen.add(key)
          pests.push({ name, count: captured, source: "inspection", zone })
        }
      }
    }

    // Pests from area forms (Desinsectación química: plaga_voladores /
    // plaga_rastreros / plaga_aracnidos, las especies especificas dentro de
    // "Plaga Controlada"). Estos SI son los field_name reales -- estan
    // definidos en getDefaultFormFields() en actions/service-execution.ts,
    // no en device_type_custom_fields (que es lo que este formulario de
    // area no usa; ver comentario en areaTreatments mas arriba).
    // tipos_control (Higienizado/Sanitizado) no es una plaga encontrada
    // sino el tipo de contaminacion tratada, se muestra en la tarjeta
    // "Tratamientos de Área" en vez de aca.
    for (const [serviceTypeId, areaData] of Object.entries(completedAreaData)) {
      const zone = areaServiceZones[serviceTypeId] || ""
      const especies = [
        ...(Array.isArray(areaData["plaga_voladores"]) ? areaData["plaga_voladores"] as unknown[] : []),
        ...(Array.isArray(areaData["plaga_rastreros"]) ? areaData["plaga_rastreros"] as unknown[] : []),
        ...(Array.isArray(areaData["plaga_aracnidos"]) ? areaData["plaga_aracnidos"] as unknown[] : []),
      ]
      if (especies.length > 0) {
        for (const p of especies) {
          const key = `${p}::${zone}`
          if (!seen.has(key)) {
            seen.add(key)
            pests.push({ name: String(p), count: null, source: "area_form", zone })
          }
        }
      }
    }

    return pests
  }, [inspectedDevices, inspectionSavedData, devices, completedAreaData, areaServiceZones])

  // ── Extract equipment conditions ──
  const equipmentConditions = useMemo<EquipmentCondition[]>(() => {
    const conditions: EquipmentCondition[] = []

    for (const deviceId of Array.from(inspectedDevices)) {
      const saved = inspectionSavedData[deviceId]
      if (!saved) continue
      const device = devicesMap.get(deviceId)
      if (!device) continue
      const typeName = device.device_type?.name || device.device_types?.name || "Dispositivo"
      const zone = device.location_zones?.name || device.location_detail || device.zone_name || ""

      const details: string[] = []
      let condition = "Ok"

      // Equipment presence — DB: "equipo_presente", hardcoded: "unidad_presente"
      if (saved["unidad_presente"] === false || saved["equipo_presente"] === false) {
        condition = "Ausente"
        if (saved["repone_unidad"] === true) details.push("Reemplazado")
      }

      // Conservation / equipment state — DB: "estado", hardcoded: "estado_equipo"
      //
      // Comparacion por valor exacto, no por substring: antes "Saturada" y
      // "Sin captura" caian en la rama de "Sucio" solo porque contienen una
      // "S", y "Disparada" caia en "Dañado" por contener una "D". Con solo
      // 11 tipos de dispositivo y un puñado de valores posibles por campo,
      // una tabla explicita es mas simple de leer y no rompe con valores
      // nuevos que compartan una letra con otra palabra.
      const estado = String(saved["estado_equipo"] || saved["estado"] || saved["estado_conservacion"] || "")
      if (estado) {
        if (ESTADO_CONDITION_DANADO.has(estado)) {
          condition = "Dañado"
          details.push(estado)
        } else if (ESTADO_CONDITION_PROPIA.has(estado)) {
          // Extraviada / Bloqueada / Saturada: estados con nombre propio,
          // no equivalen a "Ok" ni a "Dañado".
          condition = estado
          details.push(estado)
        } else if (estado in ESTADO_DETALLE_OK) {
          if (condition === "Ok") details.push(ESTADO_DETALLE_OK[estado])
        } else {
          // Valor no reconocido: se muestra tal cual en vez de perderse en
          // silencio, para que un tipo de dispositivo nuevo no quede sin
          // rastro en el resumen mientras se actualiza esta tabla.
          details.push(estado)
        }
      }

      // Adhesive plate saturation — DB: "porcentaje_saturacion", hardcoded: "estado_lamina_adhesiva"
      const laminaEstado = saved["estado_lamina_adhesiva"] || saved["porcentaje_saturacion"]
      if (laminaEstado) details.push(`Lámina: ${laminaEstado}`)

      // UV tube status
      const tuboEstado = saved["estado_tubo_uv"]
      if (tuboEstado) details.push(`Tubo UV: ${tuboEstado}`)

      // DB: motivo_mal_estado
      const motivoMalEstado = saved["motivo_mal_estado"]
      if (motivoMalEstado) details.push(`Motivo: ${motivoMalEstado}`)

      // Bait consumption
      const consumo = saved["porcentaje_consumo"]
      if (consumo) details.push(`Consumo cebo: ${consumo}%`)

      conditions.push({
        device_id: deviceId,
        device_name: `${typeName} #${device.device_number || ""}`.trim(),
        zone,
        condition,
        details,
      })
    }

    return conditions
  }, [inspectedDevices, inspectionSavedData, devices])

  // ── Zone summary ──
  const zoneSummaries = useMemo<ZoneSummary[]>(() => {
    const zones: Record<string, ZoneSummary> = {}

    for (const deviceId of Array.from(inspectedDevices)) {
      const device = devicesMap.get(deviceId)
      if (!device) continue
      const zone = device.location_zones?.name || device.location_detail || device.zone_name || "Sin zona"
      const cat = device.device_type?.service_category || "general"
      const typeName = device.device_type?.name || device.device_types?.name || "Dispositivo"

      if (!zones[zone]) zones[zone] = { zone, categories: {} }
      if (!zones[zone].categories[cat]) zones[zone].categories[cat] = { device_count: 0, details: [] }
      zones[zone].categories[cat].device_count++
      const detail = `${typeName} #${device.device_number || ""}`.trim()
      if (!zones[zone].categories[cat].details.includes(detail)) {
        zones[zone].categories[cat].details.push(detail)
      }
    }

    return Object.values(zones)
  }, [inspectedDevices, devices])

  // ── Tratamientos de área (Desinsectación química / Higienizado / Sanitizado) ──
  // Estos 3 formularios no representan un dispositivo fisico (sin zona/tipo
  // propios como los del carrusel), asi que se muestran en su propia
  // tarjeta en vez de mezclarse con Condiciones de Equipos. completedAreaData
  // esta indexado por service_type_id, igual que categorySteps/areaServiceZones.
  //
  // Importante: estos 3 formularios NO leen device_type_custom_fields (la
  // tabla que define los campos de los otros 11 tipos) -- usan nombres de
  // campo hardcodeados en getDefaultFormFields() (actions/service-execution.ts),
  // distintos entre si:
  //   Higienizado/Sanitizado: metodo_aplicacion (select), tiempo_reingreso_min
  //   Desinsectación química: metodologia (multiselect), tiempo_reingreso_min,
  //                           plaga_controlada + plaga_voladores/rastreros/aracnidos
  // Por eso se leen ambos nombres de metodologia y se maneja cada forma por separado.
  const areaTreatments = useMemo(() => {
    return Object.entries(completedAreaData).map(([serviceTypeId, data]) => {
      const step = categorySteps.find((s) => s.id === serviceTypeId)
      const metodologiaRaw = data["metodo_aplicacion"] ?? data["metodologia"]
      const metodologia = Array.isArray(metodologiaRaw) ? metodologiaRaw as string[]
        : typeof metodologiaRaw === "string" && metodologiaRaw ? [metodologiaRaw] : []
      const reingresoMin = Number(data["tiempo_reingreso_min"]) || 0
      const ventilacionMin = Number(data["tiempo_ventilacion"]) || 0
      return {
        serviceTypeId,
        name: step?.name || "Tratamiento de área",
        zone: areaServiceZones[serviceTypeId] || "",
        tiempoReingresoMin: reingresoMin,
        tiempoVentilacionMin: ventilacionMin,
        metodologia,
        tipoTratamiento: data["tipo_tratamiento"] ? String(data["tipo_tratamiento"]) : "",
        senalizacion: data["senalizacion"] === true,
        tiposControl: Array.isArray(data["tipos_control"]) ? data["tipos_control"] as string[] : [],
        plagaControlada: Array.isArray(data["plaga_controlada"]) ? data["plaga_controlada"] as string[] : [],
        plagaVoladores: Array.isArray(data["plaga_voladores"]) ? data["plaga_voladores"] as string[] : [],
        plagaRastreros: Array.isArray(data["plaga_rastreros"]) ? data["plaga_rastreros"] as string[] : [],
        plagaAracnidos: Array.isArray(data["plaga_aracnidos"]) ? data["plaga_aracnidos"] as string[] : [],
        plagaEnTransito: data["plaga_en_transito"] === true,
        plagaEnReproduccion: data["plaga_en_reproduccion"] === true,
        observaciones: data["observaciones"] ? String(data["observaciones"]) : "",
      }
    })
  }, [completedAreaData, categorySteps, areaServiceZones])

  // "125" minutos -> "2h 5min"; "120" -> "2 horas"; "45" -> "45 minutos"
  function formatMinutos(min: number): string {
    if (min <= 0) return ""
    const h = Math.floor(min / 60)
    const m = min % 60
    if (h === 0) return `${m} minutos`
    if (m === 0) return h === 1 ? "1 hora" : `${h} horas`
    return `${h}h ${m}min`
  }

  const reentryTimes = useMemo(
    () => areaTreatments.filter((t) => t.tiempoReingresoMin > 0),
    [areaTreatments],
  )

  // ── Etiquetas de campo por tipo de dispositivo, para "Otros Datos
  // Registrados". Se piden solo los tipos realmente presentes entre los
  // dispositivos inspeccionados, con el mismo cache de IndexedDB que usa
  // device-inspection-step.tsx (misma clave v9_...) para no duplicar la
  // llamada a getDeviceFormFields si el tecnico ya lo cargo en esta visita.
  const [fieldLabelsByType, setFieldLabelsByType] = useState<Record<string, Record<string, string>>>({})

  useEffect(() => {
    let cancelled = false
    const typeIds = new Set<string>()
    for (const deviceId of Array.from(inspectedDevices)) {
      const device = devicesMap.get(deviceId)
      const typeId = device?.device_type?.id || device?.device_types?.id
      if (typeId && !fieldLabelsByType[typeId]) typeIds.add(typeId)
    }
    if (typeIds.size === 0) return

    ;(async () => {
      const next: Record<string, Record<string, string>> = {}
      for (const typeId of Array.from(typeIds)) {
        const device = Array.from(inspectedDevices)
          .map((id) => devicesMap.get(id))
          .find((d) => (d?.device_type?.id || d?.device_types?.id) === typeId)
        const typeName = device?.device_type?.name || device?.device_types?.name || ""
        const requiresBait = device?.device_type?.requires_bait
        const serviceCategory = device?.device_type?.service_category || device?.device_types?.service_category || ""
        const cacheKey = `v9_${typeId}_${serviceCategory}_${requiresBait ? "bait" : "no-bait"}`
        let fields = await getCachedFormFields(cacheKey).catch(() => null)
        if (!fields) {
          const res = await getDeviceFormFields(typeId, typeName, requiresBait)
          if (res.success && res.data) {
            fields = res.data
            cacheFormFields(cacheKey, res.data).catch(() => {})
          }
        }
        if (fields) {
          next[typeId] = Object.fromEntries((fields as { field_name: string; field_label: string }[]).map((f) => [f.field_name, f.field_label]))
        }
      }
      if (!cancelled && Object.keys(next).length > 0) {
        setFieldLabelsByType((prev) => ({ ...prev, ...next }))
      }
    })()

    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inspectedDevices, devicesMap])

  // ── "Otros Datos Registrados": cualquier campo respondido con un valor
  // real que ninguna tarjeta curada ya muestre. Se omiten booleanos en
  // "false" y valores vacios -- el objetivo es llamar la atencion sobre
  // datos con contenido, no volverse ruido con negativas.
  const otherDeviceData = useMemo(() => {
    const rows: { deviceId: string; deviceName: string; zone: string; label: string; value: string }[] = []
    for (const deviceId of Array.from(inspectedDevices)) {
      const saved = inspectionSavedData[deviceId]
      const device = devicesMap.get(deviceId)
      if (!saved || !device) continue
      const typeId = device.device_type?.id || device.device_types?.id || ""
      const labels = fieldLabelsByType[typeId] || {}
      const typeName = device.device_type?.name || device.device_types?.name || "Dispositivo"
      const zone = device.location_zones?.name || device.location_detail || device.zone_name || ""

      for (const [fieldName, value] of Object.entries(saved)) {
        if (CAMPOS_YA_CUBIERTOS.has(fieldName)) continue
        if (value === undefined || value === null || value === false || value === "") continue
        if (Array.isArray(value) && value.length === 0) continue
        if (typeof value === "number" && value === 0) continue

        const label = labels[fieldName] || fieldName
        const display = Array.isArray(value) ? value.join(", ") : value === true ? "Sí" : String(value)
        rows.push({
          deviceId,
          deviceName: `${typeName} #${device.device_number || ""}`.trim(),
          zone,
          label,
          value: display,
        })
      }
    }

    // Tratamientos de área: mismo criterio, con etiquetas de AREA_FIELD_LABELS
    for (const [serviceTypeId, data] of Object.entries(completedAreaData)) {
      const step = categorySteps.find((s) => s.id === serviceTypeId)
      const zone = areaServiceZones[serviceTypeId] || ""
      for (const [fieldName, value] of Object.entries(data)) {
        if (CAMPOS_YA_CUBIERTOS_AREA.has(fieldName)) continue
        if (value === undefined || value === null || value === false || value === "") continue
        if (Array.isArray(value) && value.length === 0) continue
        if (typeof value === "number" && value === 0) continue

        const label = AREA_FIELD_LABELS[fieldName] || fieldName
        const display = Array.isArray(value) ? value.join(", ") : value === true ? "Sí" : String(value)
        rows.push({
          deviceId: serviceTypeId,
          deviceName: step?.name || "Tratamiento de área",
          zone,
          label,
          value: display,
        })
      }
    }
    return rows
  }, [inspectedDevices, inspectionSavedData, devices, fieldLabelsByType, completedAreaData, categorySteps, areaServiceZones])

  // ── Pending (skipped) categories ──
  const pendingCategories = useMemo(() => {
    return categorySteps.filter((s) => !s.completed)
  }, [categorySteps])

  const RECOMMENDATION_PRESETS: { category: string; label: string }[] = [
    // Limpieza
    { category: "Limpieza", label: "Mantener áreas limpias y sin residuos" },
    { category: "Limpieza", label: "Limpiar derrames de alimentos inmediatamente" },
    { category: "Limpieza", label: "Retirar basura y desechos diariamente" },
    { category: "Limpieza", label: "Realizar limpieza profunda de forma periódica" },
    // Orden
    { category: "Orden", label: "Almacenar alimentos en recipientes herméticos" },
    { category: "Orden", label: "Organizar almacenes elevando productos del piso" },
    { category: "Orden", label: "Mantener áreas de servicio despejadas" },
    // Contaminación cruzada
    { category: "Contaminación cruzada", label: "Separar alimentos de productos químicos" },
    { category: "Contaminación cruzada", label: "Usar superficies dedicadas para productos crudos" },
    { category: "Contaminación cruzada", label: "Mantener áreas de alimentos cerradas" },
    // Puntos de ingreso
    { category: "Puntos de ingreso", label: "Sellar puntos de ingreso (puertas, ventanas)" },
    { category: "Puntos de ingreso", label: "Instalar cortinas de aire en puertas de alto tránsito" },
    { category: "Puntos de ingreso", label: "Sellar grietas y fisuras en paredes y pisos" },
    // Estaciones
    { category: "Estaciones", label: "No bloquear estaciones" },
    { category: "Estaciones", label: "Revisar estaciones periódicamente" },
    { category: "Estaciones", label: "Señalizar ubicación de estaciones" },
    // Almacenamiento
    { category: "Almacenamiento", label: "Mantener productos químicos en área designada" },
    { category: "Almacenamiento", label: "Rotar inventario usando sistema PEPS" },
    // Infraestructura
    { category: "Infraestructura", label: "Reparar filtraciones y humedades" },
    { category: "Infraestructura", label: "Mantener buenas condiciones de drenajes" },
    { category: "Infraestructura", label: "Instalar mallas en ventanas y ventilaciones" },
    // Mantenimiento
    { category: "Mantenimiento", label: "Mantener equipos de limpieza en buen estado" },
    { category: "Mantenimiento", label: "Programar mantenimiento preventivo de equipos" },
    // Mascotas
    { category: "Mascotas", label: "Mantener mascotas alejadas de estaciones de control" },
    { category: "Mascotas", label: "Informar sobre presencia de mascotas en el área" },
    { category: "Mascotas", label: "Asegurar que las mascotas no accedan a cebos" },
    // Seguimiento
    { category: "Seguimiento", label: "Programar visita de seguimiento" },
    { category: "Seguimiento", label: "Reportar actividad inusual inmediatamente" },
  ]

  // ── State ──
  const [workDescription, setWorkDescription] = useState(autoWorkDescription)
  const [selectedRecs, setSelectedRecs] = useState<Set<string>>(new Set())
  const [observations, setObservations] = useState("")
  const [freeRec, setFreeRec] = useState("")
  const [isCompleting, setIsCompleting] = useState(false)
  const [draftSaved, setDraftSaved] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [openCategory, setOpenCategory] = useState<string | null>(null)

  // Client data — auto-filled
  const [clientName, setClientName] = useState(
    service?.client?.contact_person || service?.client?.client_name || ""
  )
  const [clientRut, setClientRut] = useState(service?.client?.client_rut || "")
  const [clientEmail, setClientEmail] = useState(service?.client?.contact_email || "")

  const chipText = Array.from(selectedRecs).join(". ") + (selectedRecs.size > 0 ? ". " : "")
  const combinedRecs = chipText + freeRec

  // Signature
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [hasSignature, setHasSignature] = useState(false)
  const lastPos = useRef<{ x: number; y: number } | null>(null)

  // Photos
  const [photos, setPhotos] = useState<{ url: string; name: string; uploading?: boolean }[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ── Restore draft completion from IndexedDB on mount ─────────────────────
  useEffect(() => {
    if (!executionId) return
    let cancelled = false
    ;(async () => {
      try {
        const { getDraftCompletion } = await import("@/lib/offline-db")
        const draft = await getDraftCompletion(executionId)
        if (cancelled || !draft) return
        if (draft.workDescription) setWorkDescription(draft.workDescription)
        if (draft.observations) setObservations(draft.observations)
        if (draft.recommendations) {
          const parts = draft.recommendations.split(". ").filter(Boolean)
          const knownLabels = new Set(RECOMMENDATION_PRESETS.map((r) => r.label))
          const matched = new Set<string>()
          const free: string[] = []
          for (const p of parts) {
            const clean = p.replace(/\.$/, "").trim()
            if (knownLabels.has(clean)) matched.add(clean)
            else free.push(p)
          }
          setSelectedRecs(matched)
          setFreeRec(free.join(". "))
        }
        if (draft.clientNameSigned) setClientName(draft.clientNameSigned)
        if (draft.clientRut) setClientRut(draft.clientRut)
        if (draft.certificateSentTo) setClientEmail(draft.certificateSentTo)
      } catch { /* ignore */ }
    })()
    return () => { cancelled = true }
  }, [executionId])

  // ── Debounced auto-save to IndexedDB ──────────────────────────────────────
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!executionId) return

    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    autoSaveTimerRef.current = setTimeout(async () => {
      try {
        const chipTextInner = Array.from(selectedRecs).join(". ") + (selectedRecs.size > 0 ? ". " : "")
        const combinedRecsInner = chipTextInner + freeRec
        await saveDraftCompletion({
          executionId,
          serviceId,
          workDescription: workDescription || null,
          recommendations: combinedRecsInner || null,
          observations: observations || null,
          clientNameSigned: clientName || null,
          clientRut: clientRut || null,
          certificateNumber: null,
          certificateSentTo: clientEmail || null,
          clientSignatureUrl: null,
          endLatitude: null,
          endLongitude: null,
        })
        setDraftSaved(true)
        setTimeout(() => setDraftSaved(false), 2000)
      } catch { /* ignore */ }
    }, 2000)

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    }
  }, [workDescription, selectedRecs, observations, freeRec, clientName, clientRut, clientEmail])

  // ── Warn before leaving (only if changes were made) ─────────────────────
  const hasChangesRef = useRef(false)
  hasChangesRef.current = workDescription !== autoWorkDescription || selectedRecs.size > 0 || observations !== "" || freeRec !== ""

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (hasChangesRef.current) {
        e.preventDefault()
        e.returnValue = ""
      }
    }
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  }, [])

  // ── Products ──
  const [assignments, setAssignments] = useState<ProductAssignment[]>(() => {
    const initial: ProductAssignment[] = []

    // Build a map from device type name → service_category
    const deviceTypeCategoryMap = new Map<string, string>()
    for (const d of devices) {
      const cat = d.device_type?.service_category || ""
      if (cat && d.device_type?.name) {
        deviceTypeCategoryMap.set(d.device_type.name, cat)
      }
    }

    if (accumulatedMaterials.total_bait_grams > 0) {
      initial.push({
        material_type: "bait",
        device_type_name: "Cebo",
        service_category: "desratizacion",
        total_quantity: accumulatedMaterials.total_bait_grams,
        unit: "gr",
        product_id: null,
        split: false,
        product_id_2: null,
        quantity_2: 0,
      })
    }

    Object.entries(accumulatedMaterials.units_by_type).forEach(([deviceTypeName, count]) => {
      if (count > 0) {
        const category = deviceTypeCategoryMap.get(deviceTypeName) || "desratizacion"
        initial.push({
          material_type: "unit",
          device_type_name: deviceTypeName,
          service_category: category,
          total_quantity: count,
          unit: "u",
          product_id: null,
          split: false,
          product_id_2: null,
          quantity_2: 0,
        })
      }
    })

    // TUV adhesive plates (desinsectacion)
    if (accumulatedMaterials.adhesive_plates > 0) {
      initial.push({
        material_type: "plate",
        device_type_name: "Placa adhesiva TUV",
        service_category: "desinsectacion",
        total_quantity: accumulatedMaterials.adhesive_plates,
        unit: "u",
        product_id: null,
        split: false,
        product_id_2: null,
        quantity_2: 0,
      })
    }

    // Captura Viva con Lámina plates (desratizacion)
    if (accumulatedMaterials.cv_plates > 0) {
      initial.push({
        material_type: "cv_plate",
        device_type_name: "Lámina Captura Viva",
        service_category: "desratizacion",
        total_quantity: accumulatedMaterials.cv_plates,
        unit: "u",
        product_id: null,
        split: false,
        product_id_2: null,
        quantity_2: 0,
      })
    }

    if (accumulatedMaterials.uv_tubes > 0) {
      initial.push({
        material_type: "tube",
        device_type_name: "Tubo UV",
        service_category: "desinsectacion",
        total_quantity: accumulatedMaterials.uv_tubes,
        unit: "u",
        product_id: null,
        split: false,
        product_id_2: null,
        quantity_2: 0,
      })
    }

    return initial
  })

  function updateAssignment(index: number, updates: Partial<ProductAssignment>) {
    setAssignments((prev) =>
      prev.map((a, i) => (i === index ? { ...a, ...updates } : a))
    )
  }

  // Filter products by service category
  function getProductsForCategory(category: string, deviceName?: string) {
    const cat = category.toLowerCase()
    const byCategory = availableProducts.filter((p) => {
      const productCategory = (p.product?.service_category || "").toLowerCase()
      if (!productCategory) return true
      const normalizeCat = (c: string) => {
        if (c.includes("desrat")) return "desratizacion"
        if (c.includes("desinsect")) return "desinsectacion"
        if (c.includes("higieniz") || c.includes("higienizado")) return "higienizacion"
        if (c.includes("sanitiz") || c.includes("sanitizado")) return "sanitizacion"
        return c
      }
      const normalizedProduct = normalizeCat(productCategory)
      const normalizedRequest = normalizeCat(cat)
      return normalizedProduct === normalizedRequest
    })

    // If category match found products, return them
    if (byCategory.length > 0) return byCategory

    // Fallback: try matching by product name containing the device type name
    if (deviceName) {
      const normalizedName = deviceName.toLowerCase()
      const byName = availableProducts.filter((p) => {
        const productName = (p.product?.name || "").toLowerCase()
        return productName.includes(normalizedName) || normalizedName.includes(productName)
      })
      if (byName.length > 0) return byName
    }

    // Final fallback: return all products (NULL category = universal)
    return availableProducts.filter((p) => !(p.product?.service_category))
  }

  // ── Signature handlers ──
  const getCanvasPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.setPointerCapture(e.pointerId)
    setIsDrawing(true)
    lastPos.current = getCanvasPos(e)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !canvasRef.current || !lastPos.current) return
    const ctx = canvasRef.current.getContext("2d")
    if (!ctx) return
    const pos = getCanvasPos(e)
    ctx.beginPath()
    ctx.moveTo(lastPos.current.x, lastPos.current.y)
    ctx.lineTo(pos.x, pos.y)
    ctx.strokeStyle = "#1a1a1a"
    ctx.lineWidth = 2
    ctx.lineCap = "round"
    ctx.stroke()
    lastPos.current = pos
    setHasSignature(true)
  }

  const handlePointerUp = () => {
    setIsDrawing(false)
    lastPos.current = null
  }

  const clearSignature = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setHasSignature(false)
  }

  const getSignatureDataUrl = (): string | null => {
    if (!hasSignature || !canvasRef.current) return null
    return canvasRef.current.toDataURL("image/png")
  }

  // ── Photo handlers ──
  const handlePhotoCapture = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return
    for (const file of Array.from(files)) {
      setPhotos((prev) => [...prev, { url: "", name: file.name, uploading: true }])
      try {
        const { uploadServicePhoto } = await import("@/lib/upload-service-photo")
        const url = await uploadServicePhoto(executionId, file)
        if (url) {
          setPhotos((prev) => prev.map((p, i) =>
            i === prev.length - 1 ? { url, name: file.name, uploading: false } : p
          ))
        } else {
          const reader = new FileReader()
          reader.onload = (ev) => {
            setPhotos((prev) => prev.map((p, i) =>
              i === prev.length - 1 ? { url: ev.target?.result as string, name: file.name, uploading: false } : p
            ))
          }
          reader.readAsDataURL(file)
        }
      } catch {
        const reader = new FileReader()
        reader.onload = (ev) => {
          setPhotos((prev) => prev.map((p, i) =>
            i === prev.length - 1 ? { url: ev.target?.result as string, name: file.name, uploading: false } : p
          ))
        }
        reader.readAsDataURL(file)
      }
    }
    e.target.value = ""
  }

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index))
  }

  // ── Complete service ──
  async function handleCompleteService() {
    setIsCompleting(true)
    const isOffline = !navigator.onLine

    try {
      // 1. Save product usage
      let productIndex = 0
      for (const a of assignments) {
        const saveProduct = async (productId: string, quantity: number) => {
          const payload = {
            execution_id: executionId,
            product_id: productId,
            quantity,
            unit: a.unit,
            material_type: a.material_type,
            device_type_name: a.device_type_name,
          }
          if (isOffline) {
            await saveDraftProductUsage(executionId, productIndex, {
              executionId,
              productId,
              quantity,
              unit: a.unit,
              materialType: a.material_type,
              deviceTypeName: a.device_type_name,
            })
            await queueOperation("product-usage", "/api/services/add-product-usage", payload)
          } else {
            await fetch("/api/services/add-product-usage", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            })
          }
          productIndex++
        }

        if (a.split && a.product_id_2 && a.quantity_2) {
          const qty1 = a.total_quantity - a.quantity_2
          if (qty1 > 0 && a.product_id) await saveProduct(a.product_id, qty1)
          if (a.quantity_2 > 0) await saveProduct(a.product_id_2, a.quantity_2)
        } else if (a.product_id) {
          await saveProduct(a.product_id, a.total_quantity)
        }
      }

      // 2. Save completion
      const signatureDataUrl = getSignatureDataUrl()
      // Hora real de finalizacion, tomada aca y no en el servidor: si no hay
      // señal esta peticion se encola y puede llegar horas despues.
      const completedAtDevice = new Date().toISOString()
      const completionPayload = {
        execution_id: executionId,
        service_id: serviceId,
        completed_at_device: completedAtDevice,
        work_description: workDescription || null,
        recommendations: combinedRecs || null,
        observations: observations || null,
        client_name_signed: clientName || null,
        client_rut: clientRut || null,
        certificate_sent_to: clientEmail || null,
        client_signature_url: signatureDataUrl,
        photo_urls: photos.map((p) => p.url),
      }

      if (isOffline) {
        await saveDraftCompletion({
          executionId,
          serviceId,
          workDescription: workDescription || null,
          recommendations: combinedRecs || null,
          observations: observations || null,
          clientNameSigned: clientName || null,
          clientRut: clientRut || null,
          certificateSentTo: clientEmail || null,
          clientSignatureUrl: signatureDataUrl,
          endLatitude: null,
          endLongitude: null,
        })
        await queueOperation("complete-execution", "/api/services/complete-execution", completionPayload)
        await queueOperation("update-status", "/api/services/update-status", {
          service_id: serviceId,
          status: "pending_validation",
        })
      } else {
        const response = await fetch("/api/services/complete-execution", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(completionPayload),
        })
        if (!response.ok) {
          console.error("Error completing execution:", response.statusText)
        }
      }

      onComplete()
    } catch (error) {
      console.error("[v0] Error completing service:", error)
    } finally {
      setIsCompleting(false)
    }
  }

  const totalBaitGrams = accumulatedMaterials.total_bait_grams

  const missingProductCount = assignments.filter((a) => {
    const filtered = getProductsForCategory(a.service_category, a.device_type_name)
    return filtered.length > 0 && !a.product_id
  }).length

  return (
    <div className="min-h-screen bg-gray-50 pb-8">
      {/* Header */}
      <div className="bg-[#1b263b] text-white px-4 pt-5 pb-4">
        <div className="max-w-xl mx-auto">
          <button
            type="button"
            onClick={onBackToInspection}
            className="flex items-center gap-1.5 text-white/70 hover:text-white text-sm mb-3 -ml-0.5 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver
          </button>
          <h1 className="text-xl font-bold mb-1">Resumen del Servicio</h1>
          <p className="text-sm text-white/70">Revisa, agrega productos y finaliza</p>
        </div>
      </div>

      <div className="max-w-xl mx-auto px-4 mt-5 space-y-5">
        {!navigator.onLine && (
          <Alert className="border-amber-200 bg-amber-50">
            <WifiOff className="h-4 w-4 text-amber-600" />
            <AlertDescription className="text-amber-800 text-sm">
              Sin conexión — los datos se guardaron localmente y se sincronizarán cuando vuelva la señal.
            </AlertDescription>
          </Alert>
        )}

        {/* ── Section Navigation ── */}
        <nav className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-hide" style={{ scrollbarWidth: "none" }}>
          {[
            ...(reentryTimes.length > 0 ? [{ id: "sec-reentry", icon: Clock, label: "Reingreso" }] : []),
            { id: "sec-work", icon: FileText, label: "Trabajo" },
            ...(detectedPests.length > 0 ? [{ id: "sec-pests", icon: Bug, label: "Plagas" }] : []),
            ...(equipmentConditions.length > 0 ? [{ id: "sec-conditions", icon: Shield, label: "Equipos" }] : []),
            ...(areaTreatments.length > 0 ? [{ id: "sec-area", icon: Sparkles, label: "Tratamientos" }] : []),
            ...(zoneSummaries.length > 0 ? [{ id: "sec-zones", icon: MapPin, label: "Zonas" }] : []),
            ...(otherDeviceData.length > 0 ? [{ id: "sec-other", icon: FileText, label: "Otros" }] : []),
            ...(assignments.length > 0 ? [{ id: "sec-products", icon: Package, label: "Productos" }] : []),
            { id: "sec-client", icon: User, label: "Cliente" },
            { id: "sec-photos", icon: Camera, label: "Fotos" },
            { id: "sec-notes", icon: AlertCircle, label: "Notas" },
          ].map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => document.getElementById(section.id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200 text-gray-600 hover:border-[#1b263b] hover:text-[#1b263b] transition-colors flex-shrink-0"
            >
              <section.icon className="h-3.5 w-3.5" />
              {section.label}
            </button>
          ))}
        </nav>

        {/* ── Stats Overview ── */}
        {(inspectedDevices.size > 0 || detectedPests.length > 0 || zoneSummaries.length > 0) && (
          <div className="flex gap-2 flex-wrap">
            {inspectedDevices.size > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200">
                <Activity className="h-3.5 w-3.5 text-blue-600" />
                {inspectedDevices.size} dispositivo{inspectedDevices.size !== 1 ? "s" : ""}
              </span>
            )}
            {detectedPests.length > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200">
                <Bug className="h-3.5 w-3.5 text-amber-600" />
                {detectedPests.length} plaga{detectedPests.length !== 1 ? "s" : ""}
              </span>
            )}
            {zoneSummaries.length > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200">
                <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                {zoneSummaries.length} zona{zoneSummaries.length !== 1 ? "s" : ""}
              </span>
            )}
            {assignments.length > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-gray-200">
                <Package className="h-3.5 w-3.5 text-purple-600" />
                {assignments.length} producto{assignments.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>
        )}

        {/* ── Tiempo de Reingreso ── */}
        {/* Informacion de seguridad para el cliente: cuando puede volver a
            entrar al area tratada. Tarjeta propia y destacada -- antes esta
            respuesta se guardaba bien pero nunca llegaba a esta pantalla
            (ver comentario en completedAreaData mas arriba), asi que un
            supervisor podia aprobar un certificado sin saber cuanto tiempo
            debia esperar el cliente. */}
        {reentryTimes.length > 0 && (
          <Card id="sec-reentry" className="border-amber-300 bg-amber-50 shadow-sm scroll-mt-4">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2 text-amber-900">
                <Clock className="h-4 w-4" />
                Tiempo de Reingreso
              </CardTitle>
              <p className="text-xs text-amber-700 mt-0.5">
                El cliente no debe volver a entrar al área tratada antes de este tiempo
              </p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {reentryTimes.map((t) => (
                  <div key={t.serviceTypeId} className="flex items-center justify-between rounded-lg border border-amber-200 bg-white p-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{t.name}</p>
                      {t.zone && <p className="text-[10px] text-muted-foreground">{t.zone}</p>}
                      {t.tiempoVentilacionMin > 0 && (
                        <p className="text-[10px] text-amber-700 mt-0.5">+ {formatMinutos(t.tiempoVentilacionMin)} de ventilación después</p>
                      )}
                    </div>
                    <span className="text-sm font-bold text-amber-800 whitespace-nowrap">{formatMinutos(t.tiempoReingresoMin)}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Trabajo Realizado ── */}
        <Card id="sec-work" className="border shadow-sm scroll-mt-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Trabajo Realizado
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Generado automáticamente — edita si es necesario</p>
          </CardHeader>
          <CardContent>
            <Textarea
              value={workDescription}
              onChange={(e) => setWorkDescription(e.target.value)}
              rows={4}
              className="text-sm"
            />
          </CardContent>
        </Card>

        {/* ── Plagas Detectadas ── */}
        {detectedPests.length > 0 && (
          <Card id="sec-pests" className="border shadow-sm scroll-mt-4">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Bug className="h-4 w-4 text-amber-600" />
                Plagas Detectadas
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Evidencia encontrada durante la inspección</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {(() => {
                  const grouped: Record<string, DetectedPest[]> = {}
                  for (const pest of detectedPests) {
                    const key = pest.zone || "General"
                    if (!grouped[key]) grouped[key] = []
                    grouped[key].push(pest)
                  }
                  return Object.entries(grouped).map(([zone, pests]) => (
                    <div key={zone} className="rounded-lg border bg-muted/30 p-3">
                      {zone !== "General" && (
                        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1">
                          <MapPin className="h-3 w-3" /> {zone}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        {pests.map((pest) => (
                          <span key={`${pest.name}-${pest.zone}`} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border text-xs">
                            <span className="font-medium text-foreground">{pest.name}</span>
                            {pest.count !== null && (
                              <span className="text-amber-600 font-bold">{pest.count}</span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))
                })()}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Condiciones de Equipos ── */}
        {equipmentConditions.length > 0 && (
          <Card id="sec-conditions" className="border shadow-sm scroll-mt-4">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Shield className="h-4 w-4 text-blue-600" />
                Condiciones de Equipos
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                {equipmentConditions.filter((e) => e.condition !== "Ok").length > 0
                  ? `${equipmentConditions.filter((e) => e.condition !== "Ok").length} con problemas · ${equipmentConditions.length} total`
                  : `${equipmentConditions.length} unidades — todas OK`}
              </p>
            </CardHeader>
            <CardContent>
              {/* Solo se listan los dispositivos con problema. Un cliente
                  con 300 unidades no necesita ver las 297 que estan bien --
                  si el tecnico quiere revisar el detalle de alguna en buen
                  estado, vuelve a los formularios de inspeccion. */}
              <div className="space-y-2">
                {equipmentConditions.filter((eq) => eq.condition !== "Ok").map((eq) => {
                  const condColor = eq.condition.includes("Buen")
                    ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                    : eq.condition === "Ausente" || eq.condition === "Extraviada"
                    ? "bg-red-100 text-red-700 border-red-200"
                    : eq.condition === "Dañado" || eq.condition === "Bloqueada" || eq.condition === "Saturada"
                    ? "bg-amber-100 text-amber-700 border-amber-200"
                    : "bg-gray-100 text-gray-700 border-gray-200"
                  return (
                    <div key={eq.device_id} className="flex items-center justify-between rounded-lg border p-2.5 gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{eq.device_name}</p>
                        {eq.zone && <p className="text-[10px] text-muted-foreground">{eq.zone}</p>}
                        {eq.details.length > 0 && (
                          <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{eq.details.join(" · ")}</p>
                        )}
                      </div>
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border whitespace-nowrap ${condColor}`}>
                        {eq.condition}
                      </span>
                    </div>
                  )
                })}
                {equipmentConditions.filter((e) => e.condition !== "Ok").length === 0 && (
                  <div className="text-center py-4">
                    <CheckCircle2 className="h-8 w-8 text-emerald-400 mx-auto mb-1" />
                    <p className="text-sm text-muted-foreground">Todos los equipos en buen estado</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Tratamientos de Área ── */}
        {areaTreatments.length > 0 && (
          <Card id="sec-area" className="border shadow-sm scroll-mt-4">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#2c3e50]" />
                Tratamientos de Área
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Desinsectación química, higienizado o sanitizado</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {areaTreatments.map((t) => {
                  const plagas = [...t.plagaControlada, ...t.plagaVoladores, ...t.plagaRastreros, ...t.plagaAracnidos]
                  return (
                    <div key={t.serviceTypeId} className="rounded-lg border bg-muted/30 p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold">{t.name}</p>
                        {t.zone && <span className="text-[10px] text-muted-foreground">{t.zone}</span>}
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-xs">
                        {t.metodologia.map((m) => (
                          <span key={m} className="px-2 py-0.5 rounded-full bg-white border">{m}</span>
                        ))}
                        {t.tipoTratamiento && (
                          <span className="px-2 py-0.5 rounded-full bg-white border">{t.tipoTratamiento}</span>
                        )}
                        {t.senalizacion && (
                          <span className="px-2 py-0.5 rounded-full bg-white border">Señalizado</span>
                        )}
                        {(t.plagaEnTransito || t.plagaEnReproduccion) && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 border-amber-200 border text-amber-700">
                            {[t.plagaEnTransito && "En tránsito", t.plagaEnReproduccion && "En reproducción"].filter(Boolean).join(" · ")}
                          </span>
                        )}
                        {t.tiposControl.map((c) => (
                          <span key={c} className="px-2 py-0.5 rounded-full bg-white border">{c}</span>
                        ))}
                        {plagas.map((p) => (
                          <span key={p} className="px-2 py-0.5 rounded-full bg-white border">{p}</span>
                        ))}
                      </div>
                      {t.observaciones && (
                        <p className="text-xs text-muted-foreground">{t.observaciones}</p>
                      )}
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Resumen por Zonas ── */}
        {zoneSummaries.length > 0 && (
          <Card id="sec-zones" className="border shadow-sm scroll-mt-4">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <MapPin className="h-4 w-4 text-emerald-600" />
                Zonas Tratadas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {zoneSummaries.map((zs) => (
                  <div key={zs.zone} className="rounded-lg border bg-muted/30 p-3">
                    <p className="text-sm font-semibold mb-1.5">{zs.zone}</p>
                    <div className="space-y-1">
                      {Object.entries(zs.categories).map(([cat, data]) => (
                        <div key={cat} className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Badge variant="secondary" className="text-[10px]">
                            {SERVICE_CATEGORY_LABELS[cat] || cat}
                          </Badge>
                          <span>{data.device_count} dispositivo{data.device_count !== 1 ? "s" : ""}</span>
                          <span className="text-[10px]">({data.details.join(", ")})</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Otros Datos Registrados ── */}
        {otherDeviceData.length > 0 && (
          <Card id="sec-other" className="border shadow-sm scroll-mt-4">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-4 w-4 text-gray-500" />
                Otros Datos Registrados
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Respuestas que no aparecen en las tarjetas de arriba
              </p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {otherDeviceData.map((row, i) => (
                  <div key={`${row.deviceId}-${row.label}-${i}`} className="flex items-center justify-between rounded-lg border p-2.5 gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{row.label}</p>
                      <p className="text-[10px] text-muted-foreground truncate">{row.deviceName}{row.zone ? ` · ${row.zone}` : ""}</p>
                    </div>
                    <span className="text-xs font-medium text-foreground whitespace-nowrap">{row.value}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Categorías Pendientes ── */}
        {pendingCategories.length > 0 && (
          <Card className="border border-amber-200 bg-amber-50/30 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2 text-amber-700">
                <AlertCircle className="h-4 w-4" />
                Categorías No Realizadas
              </CardTitle>
              <p className="text-xs text-amber-600 mt-0.5">Estas categorías quedaron pendientes en este servicio</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {pendingCategories.map((cat) => (
                  <div key={cat.id} className="flex items-center justify-between rounded-lg border border-amber-200 bg-white p-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-foreground">
                        {SERVICE_CATEGORY_LABELS[cat.category?.toLowerCase()] || cat.name}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {cat.type === "device" ? `${cat.deviceCount} dispositivos` : "Formulario de área"}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-amber-600 bg-amber-100 px-2 py-0.5 rounded-full">
                      No realizado
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Materiales Usados ── */}
        <Card id="sec-products" className="border shadow-sm scroll-mt-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Package className="h-4 w-4" />
              Productos Utilizados
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Selecciona el producto de tu bodega para cada material
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {assignments.length === 0 ? (
              <div className="text-center py-6">
                <Package className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                <p className="text-sm text-muted-foreground">No se consumieron materiales en esta visita</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Si cambiaste láminas, tubos o cebos, revisa que las inspecciones estén guardadas</p>
              </div>
            ) : (<>
              {/* Summary of auto-calculated materials */}
              <div className="bg-[#2c3e50]/5 border border-[#2c3e50]/20 rounded-xl p-3">
                <div className="flex items-center gap-2 mb-2">
                  <Sparkles className="h-4 w-4 text-[#2c3e50]" />
                  <p className="text-xs font-semibold text-[#2c3e50]">Materiales calculados desde inspecciones</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {assignments.map((a, i) => {
                    const typeLabel = a.material_type === "unit" ? "Dispositivo"
                      : a.material_type === "bait" ? "Cebo"
                      : a.material_type === "plate" ? "Placa TUV"
                      : a.material_type === "cv_plate" ? "Lámina CV"
                      : a.material_type === "tube" ? "Tubo UV"
                      : ""
                    return (
                      <span key={i} className="inline-flex items-center gap-1 bg-white border border-[#2c3e50]/20 rounded-lg px-2.5 py-1 text-xs">
                        <span className="font-medium text-[#1b263b]">{a.device_type_name}</span>
                        <span className="text-[#2c3e50] font-bold">{a.total_quantity} {a.unit}</span>
                        {typeLabel && <span className="text-muted-foreground text-[10px]">({typeLabel})</span>}
                      </span>
                    )
                  })}
                </div>
              </div>

              {(() => {
                const CATEGORY_ORDER = ["desratizacion", "desinsectacion", "mantenimiento", "desinfeccion", "fumigacion", "limpieza", "general"]
                const grouped: Record<string, typeof assignments> = {}
                for (const a of assignments) {
                  const cat = a.service_category || "general"
                  if (!grouped[cat]) grouped[cat] = []
                  grouped[cat].push(a)
                }
                const orderedCats = Object.keys(grouped).sort((a, b) => {
                  const ai = CATEGORY_ORDER.indexOf(a)
                  const bi = CATEGORY_ORDER.indexOf(b)
                  return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
                })

                return orderedCats.map((cat) => {
                  const catAssignments = grouped[cat]
                  return (
                    <div key={cat} className="space-y-3">
                      <div className="flex items-center gap-2 pt-1">
                        <div className="h-px flex-1 bg-border/50" />
                        <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                          {SERVICE_CATEGORY_LABELS[cat] || cat} ({catAssignments.length})
                        </span>
                        <div className="h-px flex-1 bg-border/50" />
                      </div>
                      {catAssignments.map((assignment) => {
                        const idx = assignments.indexOf(assignment)
                        const filteredProducts = getProductsForCategory(assignment.service_category, assignment.device_type_name)
                        const hasMissingProduct = filteredProducts.length > 0 && !assignment.product_id

                        return (
                          <div key={idx} className={`border rounded-lg p-3 space-y-3 ${hasMissingProduct ? "border-amber-300 bg-amber-50/30" : ""}`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold">{assignment.device_type_name}</p>
                          {assignment.material_type === "unit" && (
                            <Badge variant="outline" className="text-[10px] bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-300">
                              Dispositivo reemplazado
                            </Badge>
                          )}
                          {assignment.material_type === "cv_plate" && (
                            <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300">
                              Lámina reemplazada
                            </Badge>
                          )}
                          {assignment.material_type === "plate" && (
                            <Badge variant="outline" className="text-[10px] bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/30 dark:text-purple-300">
                              Placa TUV reemplazada
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm font-bold text-[#2c3e50]">
                          {assignment.total_quantity} {assignment.unit}
                        </p>
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        {SERVICE_CATEGORY_LABELS[assignment.service_category] || assignment.service_category}
                      </Badge>
                    </div>

                    {filteredProducts.length > 0 ? (
                      <>
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-muted-foreground">
                            {assignment.split ? "Producto 1" : "Producto"}
                          </p>
                          <Select
                            value={assignment.product_id ?? ""}
                            onValueChange={(val) => updateAssignment(idx, { product_id: val })}
                          >
                            <SelectTrigger className="text-sm">
                              <SelectValue placeholder="Seleccionar producto" />
                            </SelectTrigger>
                            <SelectContent>
                              {filteredProducts.map((p) => {
                                const stock = p.current_stock ?? p.technician_stock ?? 0
                                const isOutOfStock = stock <= 0
                                return (
                                  <SelectItem key={p.id} value={p.product_id} className="text-sm">
                                    <div className="flex items-center justify-between w-full gap-4">
                                      <span className="truncate">{p.product?.name ?? p.name}</span>
                                      <span className={`text-[11px] tabular-nums whitespace-nowrap ${isOutOfStock ? "text-amber-600 font-medium" : "text-muted-foreground"}`}>
                                        {stock} {p.product?.application_unit ?? p.application_unit}
                                      </span>
                                    </div>
                                  </SelectItem>
                                )
                              })}
                            </SelectContent>
                          </Select>
                        </div>

                        {(() => {
                          const selectedProduct = filteredProducts.find((p) => p.product_id === assignment.product_id)
                          const stock = selectedProduct?.current_stock ?? selectedProduct?.technician_stock ?? 0
                          if (selectedProduct && stock <= 0) {
                            return (
                              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">
                                Este producto no tiene stock disponible. Se registrará como uso con déficit y la administración será notificada.
                              </p>
                            )
                          }
                          if (selectedProduct && assignment.total_quantity > stock) {
                            return (
                              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-2 py-1.5 font-medium">
                                Stock insuficiente: necesitás {assignment.total_quantity} {assignment.unit} pero solo tenés {stock} {assignment.unit} disponibles. Se registrará con déficit.
                              </p>
                            )
                          }
                          return null
                        })()}

                        {assignment.material_type === "bait" && !assignment.split && (
                          <button
                            type="button"
                            onClick={() => updateAssignment(idx, { split: true })}
                            className="text-xs text-[#2c3e50] font-medium underline underline-offset-2"
                          >
                            + Dividir en 2 productos
                          </button>
                        )}

                        {assignment.split && (
                          <>
                            <div className="space-y-2">
                              <p className="text-xs font-medium text-muted-foreground">Producto 2</p>
                              <Select
                                value={assignment.product_id_2 ?? ""}
                                onValueChange={(val) => updateAssignment(idx, { product_id_2: val })}
                              >
                                <SelectTrigger className="text-sm">
                                  <SelectValue placeholder="Seleccionar segundo producto" />
                                </SelectTrigger>
                                <SelectContent>
                                  {filteredProducts.map((p) => {
                                    const stock = p.current_stock ?? p.technician_stock ?? 0
                                    const isOutOfStock = stock <= 0
                                    return (
                                      <SelectItem key={p.id} value={p.product_id} className="text-sm">
                                        <div className="flex items-center justify-between w-full gap-4">
                                          <span className="truncate">{p.product?.name ?? p.name}</span>
                                          <span className={`text-[11px] tabular-nums whitespace-nowrap ${isOutOfStock ? "text-amber-600 font-medium" : "text-muted-foreground"}`}>
                                            {stock} {p.product?.application_unit ?? p.application_unit}
                                          </span>
                                        </div>
                                      </SelectItem>
                                    )
                                  })}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <p className="text-xs font-medium text-muted-foreground">
                                Cantidad Producto 2 (de {assignment.total_quantity} {assignment.unit})
                              </p>
                              <Input
                                type="number"
                                min={0}
                                max={assignment.total_quantity}
                                value={assignment.quantity_2}
                                onChange={(e) => {
                                  const val = Math.max(0, Math.min(assignment.total_quantity, Number(e.target.value) || 0))
                                  updateAssignment(idx, { quantity_2: val })
                                }}
                                className="text-sm"
                              />
                            </div>
                            {(() => {
                              const selectedProduct2 = filteredProducts.find((p) => p.product_id === assignment.product_id_2)
                              const stock2 = selectedProduct2?.current_stock ?? selectedProduct2?.technician_stock ?? 0
                              if (selectedProduct2 && stock2 <= 0) {
                                return (
                                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">
                                    Este producto no tiene stock disponible. Se registrará como uso con déficit.
                                  </p>
                                )
                              }
                              if (selectedProduct2 && assignment.quantity_2 > stock2) {
                                return (
                                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-2 py-1.5 font-medium">
                                    Stock insuficiente: necesitás {assignment.quantity_2} {assignment.unit} pero solo tenés {stock2} {assignment.unit}.
                                  </p>
                                )
                              }
                              return null
                            })()}
                            <button
                              type="button"
                              onClick={() => updateAssignment(idx, { split: false, product_id_2: null, quantity_2: 0 })}
                              className="text-xs text-red-600 font-medium underline underline-offset-2"
                            >
                              Cancelar división
                            </button>
                          </>
                        )}
                      </>
                    ) : (
                      <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">
                        {availableProducts.length === 0
                          ? "No tienes productos en tu bodega. Solicita productos desde el módulo Bodega."
                          : "No hay productos en tu bodega para esta categoría. El servicio se completará sin registro de productos y la administración será notificada."}
                      </p>
                    )}
                  </div>
                )
              })}
                    </div>
                  )
                })
              })()}
              {assignments.some((a) => a.product_id) && (
                <p className="text-xs text-muted-foreground">
                  Si algún producto no tiene stock suficiente, se registrará como déficit y la administración lo ajustará.
                </p>
              )}
            </>)}
          </CardContent>
        </Card>

        {/* ── Datos del Representante ── */}
        <Card id="sec-client" className="border shadow-sm scroll-mt-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <User className="h-4 w-4" />
              Datos del Representante
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="client-name" className="text-xs font-medium">Nombre</Label>
              <Input
                id="client-name"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Nombre completo"
                className="text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="client-rut" className="text-xs font-medium">RUT</Label>
                <Input
                  id="client-rut"
                  value={clientRut}
                  onChange={(e) => setClientRut(e.target.value)}
                  placeholder="12.345.678-9"
                  className="text-sm"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="client-email" className="text-xs font-medium">Correo</Label>
                <Input
                  id="client-email"
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="correo@ejemplo.cl"
                  className="text-sm"
                />
              </div>
            </div>

            {/* Signature */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-medium flex items-center gap-1.5">
                  <Pen className="h-3.5 w-3.5" />
                  Firma del Representante
                </Label>
                {hasSignature && (
                  <button
                    type="button"
                    onClick={clearSignature}
                    className="flex items-center gap-1 text-xs text-red-500 hover:text-red-700"
                  >
                    <Trash2 className="h-3 w-3" />
                    Borrar
                  </button>
                )}
              </div>
              <div className="border-2 border-dashed border-muted rounded-lg overflow-hidden bg-white touch-none">
                <canvas
                  ref={canvasRef}
                  width={800}
                  height={300}
                  className="w-full h-[200px] cursor-crosshair"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                />
              </div>
              {!hasSignature && (
                <p className="text-xs text-muted-foreground text-center">
                  Dibuja la firma con el dedo o cursor
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* ── Fotos ── */}
        <Card id="sec-photos" className="border shadow-sm scroll-mt-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Camera className="h-4 w-4" />
              Fotos del Servicio
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
            {photos.length > 0 && (
              <>
                <p className="text-xs text-muted-foreground">{photos.length} foto{photos.length !== 1 ? "s" : ""} adjunta{photos.length !== 1 ? "s" : ""}</p>
                <div className="grid grid-cols-3 gap-2">
                  {photos.map((photo, idx) => (
                    <div key={idx} className="relative group">
                      {photo.uploading ? (
                        <div className="w-full h-24 flex items-center justify-center rounded-lg border bg-muted">
                          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                        </div>
                      ) : (
                        <>
                          <img
                            src={photo.url}
                            alt={photo.name}
                            className="w-full h-24 object-cover rounded-lg border"
                          />
                          <button
                            type="button"
                            onClick={() => removePhoto(idx)}
                            className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-90 hover:opacity-100 transition-opacity"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={handlePhotoCapture}
              className="w-full"
            >
              <Camera className="h-4 w-4 mr-2" />
              {photos.length > 0 ? "Agregar más fotos" : "Tomar o seleccionar foto"}
            </Button>
          </CardContent>
        </Card>

        {/* ── Recomendaciones ── */}
        <Card id="sec-notes" className="border shadow-sm scroll-mt-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Recomendaciones</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-medium">Observaciones y recomendaciones para el cliente</label>
              <div className="space-y-2">
                {(() => {
                  const grouped = RECOMMENDATION_PRESETS.reduce<Record<string, typeof RECOMMENDATION_PRESETS>>((acc, r) => {
                    if (!acc[r.category]) acc[r.category] = []
                    acc[r.category].push(r)
                    return acc
                  }, {})
                  return Object.entries(grouped).map(([category, recs]) => {
                    const isOpen = openCategory === category
                    const selectedInCategory = recs.filter((r) => selectedRecs.has(r.label)).length
                    return (
                      <div key={category} className="border rounded-xl overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setOpenCategory(isOpen ? null : category)}
                          className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-50 transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-[#1b263b]">{category}</span>
                            {selectedInCategory > 0 && (
                              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#2c3e50] text-[10px] font-bold text-white px-1.5">
                                {selectedInCategory}
                              </span>
                            )}
                          </div>
                          {isOpen ? (
                            <ChevronDown className="h-4 w-4 text-[#1b263b]/40" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-[#1b263b]/40" />
                          )}
                        </button>
                        {isOpen && (
                          <div className="px-4 pb-3 flex flex-wrap gap-2">
                            {recs.map((rec) => (
                              <button
                                key={rec.label}
                                type="button"
                                onClick={() => {
                                  setSelectedRecs((prev) => {
                                    const next = new Set(prev)
                                    if (next.has(rec.label)) next.delete(rec.label); else next.add(rec.label)
                                    return next
                                  })
                                }}
                                className={`px-4 py-2.5 rounded-xl text-sm font-medium border-2 transition-all min-h-[44px] ${
                                  selectedRecs.has(rec.label)
                                    ? "bg-[#2c3e50] text-white border-[#2c3e50] shadow-sm"
                                    : "bg-white text-foreground border-border hover:border-[#2c3e50]/40 active:scale-95"
                                }`}
                              >
                                {rec.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })
                })()}
              </div>
              <Textarea
                id="summary-free-rec"
                value={freeRec}
                onChange={(e) => setFreeRec(e.target.value)}
                placeholder="Recomendaciones adicionales..."
                rows={2}
                className="text-sm mt-2"
              />
            </div>
          </CardContent>
        </Card>

        {draftSaved && (
          <p className="text-xs text-blue-600 text-center font-medium">Borrador guardado automáticamente</p>
        )}

        {missingProductCount > 0 && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-3 py-2 text-center font-medium">
            Faltan {missingProductCount} producto{missingProductCount > 1 ? "s" : ""} por seleccionar
          </p>
        )}

        <Button
          onClick={() => setShowConfirm(true)}
          disabled={isCompleting || missingProductCount > 0}
          className="w-full bg-[#1b263b] hover:bg-[#1e293b] text-white font-semibold disabled:opacity-50"
          size="lg"
        >
          <FileText className="h-5 w-5 mr-2" />
          Enviar para Validación
        </Button>

        <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>¿Enviar servicio?</DialogTitle>
              <DialogDescription>
                El servicio será enviado a validación. La administración revisará los datos y generará el certificado.
                {!hasSignature && " No has capturado la firma del cliente."}
              </DialogDescription>
            </DialogHeader>
            {!hasSignature && (
              <p className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                Recuerda capturar la firma del representante antes de finalizar.
              </p>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowConfirm(false)}>
                Cancelar
              </Button>
              <Button
                onClick={() => { setShowConfirm(false); handleCompleteService() }}
                className="bg-[#1b263b] hover:bg-[#1e293b] text-white"
              >
                {isCompleting ? "Finalizando..." : "Sí, completar"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
