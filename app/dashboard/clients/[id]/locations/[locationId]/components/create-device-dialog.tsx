"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Checkbox } from "@/components/ui/checkbox"
import {
  getDeviceTypes,
  getNextDeviceNumber,
  createDevice,
  createBulkDevices,
  getLocationZones,
  getLocationDevices,
  getNextCRBNumber,
  createServiceOnly,
  updateDevice,
} from "@/actions/devices"
import { toast } from "sonner"
import { Loader2, AlertCircle, Plus, Lock } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useRouter } from "next/navigation"

const SERVICE_CATEGORIES = [
  { value: "desratizacion", label: "Desratización" },
  { value: "higienizado", label: "Higienizado" },
  { value: "sanitizacion", label: "Sanitización" },
  { value: "desinsectacion", label: "Desinsectación" },
]

interface CreateDeviceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  locationId: string
  clientId: string
  companyId: string
  preSelectedServiceCategory?: string
  preSelectedZoneId?: string
  editingDevice?: any  // device object to edit (skips wizard)
  editingDeviceTypes?: any[] // device types for editing
  editingService?: any // area service object to edit (skips wizard)
}

// Services that don't require physical devices with numbering
const SERVICE_ONLY_CATEGORIES = ["higienizado", "sanitizacion"]

// Services that can be either device-based or service-only
const FLEXIBLE_CATEGORIES = ["desinsectacion"]

export function CreateDeviceDialog({
  open,
  onOpenChange,
  locationId,
  clientId,
  companyId,
  preSelectedServiceCategory,
  preSelectedZoneId,
  editingDevice,
  editingDeviceTypes,
  editingService,
}: CreateDeviceDialogProps) {
  const [loading, setLoading] = useState(false)
  const [loadingTypes, setLoadingTypes] = useState(false)
  const [deviceTypes, setDeviceTypes] = useState<any[]>([])
  const [filteredDeviceTypes, setFilteredDeviceTypes] = useState<any[]>([])
  const [zones, setZones] = useState<any[]>([])
  const [loadingZones, setLoadingZones] = useState(true)
  const [showCustomZone, setShowCustomZone] = useState(false)
  const [showCustomBulkZone, setShowCustomBulkZone] = useState(false)
  const [creationMode, setCreationMode] = useState<"single" | "bulk">("single")
  const [numberingMode, setNumberingMode] = useState<"correlative" | "independent">("independent")
  const [nextNumber, setNextNumber] = useState(1)
  const [existingDevices, setExistingDevices] = useState<any[]>([])
  const [nextCRBNumber, setNextCRBNumber] = useState<string>("001")

  const [selectedServiceCategory, setSelectedServiceCategory] = useState<string>("")
  const [isServiceOnly, setIsServiceOnly] = useState(false)

  // Formulario individual
  const [deviceTypeId, setDeviceTypeId] = useState("")
  const [deviceNumber, setDeviceNumber] = useState("")
  const [locationDetail, setLocationDetail] = useState("")
  const [floorLevel, setFloorLevel] = useState("")
  const [zone, setZone] = useState("")
  const [selectedZoneId, setSelectedZoneId] = useState("") // added zone_id tracking

  // Formulario masivo
  const [bulkQuantity, setBulkQuantity] = useState("1")
  const [bulkStartNumber, setBulkStartNumber] = useState("")
  const [bulkLocationTemplate, setBulkLocationTemplate] = useState("")
  const [bulkFloorLevel, setBulkFloorLevel] = useState("")
  const [bulkZone, setBulkZone] = useState("")
  const [selectedBulkZoneId, setSelectedBulkZoneId] = useState("") // added zone_id tracking for bulk

  const [correlateTUV, setCorrelateTUV] = useState(false)
  const [correlatedDeviceId, setCorrelatedDeviceId] = useState("") // changed to store device ID instead of number
  const [correlatedDeviceNumber, setCorrelatedDeviceNumber] = useState("")

  // Wizard step: "choose" → select mode (devices vs area), "configure" → fill form
  const [wizardStep, setWizardStep] = useState<"choose" | "configure">("choose")
  const [wizardMode, setWizardMode] = useState<"devices" | "area" | null>(null)

  const router = useRouter()

  const isFlexibleServiceOnly = FLEXIBLE_CATEGORIES.includes(selectedServiceCategory) && !deviceTypeId
  const effectiveServiceOnly = isServiceOnly || isFlexibleServiceOnly

  useEffect(() => {
    if (!open) return

    loadDeviceTypes()
    loadZones()
    loadExistingDevices()

    // EDIT MODE: initialize directly from the object, skip resetForm completely
    if (editingDevice) {
      setWizardMode("devices")
      setWizardStep("configure")
      setSelectedServiceCategory(editingDevice.device_types?.service_category || "")
      setDeviceTypeId(editingDevice.device_type_id || "")
      setDeviceNumber(editingDevice.device_number || "")
      setLocationDetail(editingDevice.location_detail || "")
      setFloorLevel(editingDevice.floor_level || "")
      setSelectedZoneId(editingDevice.zone_id || "")
      setZone(editingDevice.zone || "")
      // clear wizard-only states
      setCreationMode("single")
      setNumberingMode("independent")
      setShowCustomZone(false)
      setCorrelateTUV(false)
      setCorrelatedDeviceId("")
      setCorrelatedDeviceNumber("")
      return
    }

    if (editingService) {
      setWizardMode("area")
      setWizardStep("configure")
      setSelectedServiceCategory(editingService.service_category || "")
      setSelectedZoneId(editingService.zone_id || "")
      setLocationDetail(editingService.notes || "")
      return
    }

    // CREATION MODE
    resetForm()
    setWizardStep("choose")
    setWizardMode(null)

    if (preSelectedServiceCategory) {
      setSelectedServiceCategory(preSelectedServiceCategory)
      if (SERVICE_ONLY_CATEGORIES.includes(preSelectedServiceCategory)) {
        setWizardMode("area")
        setWizardStep("configure")
      } else if (preSelectedZoneId) {
        setWizardMode("area")
        setWizardStep("configure")
      } else if (!FLEXIBLE_CATEGORIES.includes(preSelectedServiceCategory)) {
        setWizardMode("devices")
        setWizardStep("configure")
      }
    }
    if (preSelectedZoneId) {
      setSelectedZoneId(preSelectedZoneId)
    }
  }, [open, preSelectedServiceCategory, preSelectedZoneId, editingDevice, editingService])

  useEffect(() => {
    if (selectedServiceCategory) {
      const filtered = deviceTypes.filter((type) => {
        if (type.service_category !== selectedServiceCategory) return false
        // Exclude device types that represent area services (not physical devices)
        const name = (type.name || "").toLowerCase()
        if (name.includes("quimica") || name.includes("química") || name.includes("área") || name.includes("area")) return false
        return true
      })
      setFilteredDeviceTypes(filtered)
      console.log("[v0] Filtered device types for category", selectedServiceCategory, ":", filtered)

      // Determine if this is a service-only category
      const isServiceOnlyCategory = SERVICE_ONLY_CATEGORIES.includes(selectedServiceCategory)
      setIsServiceOnly(isServiceOnlyCategory)

      // Reset device type selection when category changes (but not when editing)
      if (!editingDevice) setDeviceTypeId("")
    } else {
      setFilteredDeviceTypes([])
      setIsServiceOnly(false)
    }
  }, [selectedServiceCategory, deviceTypes, editingDevice])

  useEffect(() => {
    if (selectedServiceCategory && !effectiveServiceOnly && deviceTypeId && selectedZoneId) {
      loadNextNumber()
    }
  }, [numberingMode, selectedServiceCategory, effectiveServiceOnly, deviceTypeId, selectedZoneId])



  useEffect(() => {
    if (open && selectedServiceCategory && !effectiveServiceOnly) {
      loadNextCRBNumber()
    }
  }, [open, selectedServiceCategory, effectiveServiceOnly])

  useEffect(() => {
    if (selectedZoneId) {
      loadNextCRBNumber()
    }
  }, [selectedZoneId])

  async function loadDeviceTypes() {
    console.log("[v0] Loading device types for company:", companyId)
    setLoadingTypes(true)
    try {
      const types = await getDeviceTypes(companyId)
      console.log("[v0] Device types loaded:", types)
      setDeviceTypes(types || [])

      if (!types || types.length === 0) {
        toast.error("No hay tipos de dispositivos disponibles. Por favor, crea tipos de dispositivos primero.")
      }
    } catch (error) {
      console.error("[v0] Error loading device types:", error)
      toast.error("Error al cargar tipos de dispositivos")
      setDeviceTypes([])
    } finally {
      setLoadingTypes(false)
    }
  }

  async function loadNextNumber() {
    try {
      const isCorrelative = numberingMode === "correlative"
      const next = await getNextDeviceNumber(
        locationId,
        isCorrelative,
        isCorrelative ? clientId : undefined,
        selectedZoneId || undefined,
      )
      setNextNumber(next)
      setDeviceNumber(next.toString())
      setBulkStartNumber(next.toString())
    } catch (error) {
      console.error("Error loading next number:", error)
    }
  }

  async function loadNextCRBNumber() {
    try {
      const nextNum = await getNextCRBNumber(locationId, selectedZoneId || undefined)
      setNextCRBNumber(nextNum)
    } catch (error) {
      console.error("[v0] Error loading next CRB number:", error)
    }
  }

  async function loadZones() {
    try {
      setLoadingZones(true)
      const data = await getLocationZones(locationId)
      setZones(data || [])
    } catch (error) {
      console.error("Error loading zones:", error)
      toast.error("Error al cargar las zonas")
    } finally {
      setLoadingZones(false)
    }
  }

  async function loadExistingDevices() {
    try {
      const devices = await getLocationDevices(locationId)
      setExistingDevices(devices || [])
    } catch (error) {
      console.error("Error loading existing devices:", error)
    }
  }

  async function handleSubmitSingle(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    try {
      if (effectiveServiceOnly) {
        if (!selectedZoneId && !zone) {
          toast.error("Debes seleccionar o crear una zona")
          setLoading(false)
          return
        }

        console.log("[v0] Creating service-only with zone_id:", selectedZoneId, "zone:", zone)

        await createServiceOnly({
          location_id: locationId,
          service_category: selectedServiceCategory as any,
          zone_id: selectedZoneId || undefined, // Pass zone_id when existing zone selected
          zone: !selectedZoneId && zone ? zone : undefined, // Pass zone name only if creating new zone
          notes: locationDetail || undefined,
        })

        toast.success(editingService ? "Servicio actualizado correctamente" : "Servicio registrado correctamente")
        onOpenChange(false)
        resetForm()
        router.refresh()
        setLoading(false)
        return
      }

      // Editing existing device
      if (editingDevice) {
        const result = await updateDevice(editingDevice.id, {
          device_type_id: deviceTypeId,
          device_number: deviceNumber,
          zone_id: selectedZoneId || undefined,
          location_detail: locationDetail || undefined,
          floor_level: floorLevel || undefined,
          zone: zone || undefined,
        })
        if (!result.success) {
          throw new Error(result.error || "Error al actualizar")
        }
        toast.success("Dispositivo actualizado correctamente")
      } else if (correlateTUV && correlatedDeviceId) {
        await createDevice({
          location_id: locationId,
          device_type_id: deviceTypeId,
          device_number: correlatedDeviceNumber,
          device_name: "TUV Correlacionado",
          zone_id: selectedZoneId || undefined,
          floor_level: floorLevel || undefined,
          correlated_device_id: correlatedDeviceId,
          installation_date: new Date().toISOString().split("T")[0],
        })
        toast.success("TUV correlacionado creado exitosamente")
      } else {
        // Regular device creation
        await createDevice({
          location_id: locationId,
          device_type_id: deviceTypeId,
          device_number: deviceNumber,
          zone_id: selectedZoneId || undefined,
          location_detail: locationDetail || undefined,
          floor_level: floorLevel || undefined,
          installation_date: new Date().toISOString().split("T")[0],
        })
        toast.success("Dispositivo creado exitosamente")
      }

      onOpenChange(false)
      resetForm()
    } catch (error: any) {
      console.error("Error creating device:", error)
      toast.error(error.message || "Error al crear dispositivo")
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmitBulk(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    try {
      if (!deviceTypeId) {
        toast.error("Debes seleccionar un tipo de dispositivo")
        setLoading(false)
        return
      }

      const quantity = Number.parseInt(bulkQuantity)
      const startNumber = Number.parseInt(bulkStartNumber)

      console.log("[v0] Creating bulk devices:", {
        quantity,
        startNumber,
        locationId,
        deviceTypeId: deviceTypeId,
        selectedBulkZoneId,
        bulkZone,
      })

      const devices = Array.from({ length: quantity }, (_, i) => ({
        location_id: locationId,
        device_type_id: deviceTypeId,
        device_number: (startNumber + i).toString(),
        device_name: `Unidad ${startNumber + i}`,
        location_detail: bulkLocationTemplate || `Dispositivo ${startNumber + i}`,
        zone_id: selectedBulkZoneId || undefined,
        zone: !selectedBulkZoneId && bulkZone ? bulkZone : undefined,
        floor_level: bulkFloorLevel || undefined,
        installation_date: new Date().toISOString().split("T")[0],
      }))

      console.log("[v0] Devices to create:", devices)

      await createBulkDevices(devices)

      toast.success(`${quantity} dispositivos creados exitosamente`)
      onOpenChange(false)
      resetForm()
    } catch (error: any) {
      console.error("[v0] Error creating bulk devices:", error)
      toast.error(error.message || "Error al crear dispositivos")
    } finally {
      setLoading(false)
    }
  }

  function resetForm() {
    if (!preSelectedServiceCategory) {
      setSelectedServiceCategory("")
    }
    setDeviceTypeId("")
    setDeviceNumber("")
    setLocationDetail("")
    setFloorLevel("")
    setZone("")
    if (!preSelectedZoneId) {
      setSelectedZoneId("")
    }
    setBulkQuantity("1")
    setBulkLocationTemplate("")
    setBulkFloorLevel("")
    setBulkZone("")
    setSelectedBulkZoneId("")
    setCreationMode("single")
    setNumberingMode("independent")
    setShowCustomZone(false)
    setShowCustomBulkZone(false)
    setCorrelateTUV(false)
    setCorrelatedDeviceId("")
    setCorrelatedDeviceNumber("")
  }

  const isTUVDevice = deviceTypeId && filteredDeviceTypes.find((t) => t.id === deviceTypeId)?.name === "Equipo TUV"

  function ZoneSelector({
    value,
    onChange,
    customValue,
    onCustomChange,
    showCustom,
    onToggleCustom,
    disabled,
  }: {
    value: string
    onChange: (id: string) => void
    customValue: string
    onCustomChange: (name: string) => void
    showCustom: boolean
    onToggleCustom: () => void
    disabled?: boolean
  }) {
    if (loadingZones) {
      return <div className="flex items-center justify-center h-9 border rounded-md"><Loader2 className="h-4 w-4 animate-spin" /></div>
    }
    if (showCustom) {
      return (
        <div className="flex gap-2">
          <Input value={customValue} onChange={(e) => onCustomChange(e.target.value)} placeholder="Nombre de nueva zona" required />
          <Button type="button" variant="outline" size="sm" onClick={onToggleCustom}>Cancelar</Button>
        </div>
      )
    }
    return (
      <div className="flex gap-2">
        <Select value={value} onValueChange={onChange} required disabled={disabled}>
          <SelectTrigger>
            <SelectValue placeholder="Seleccionar zona" />
          </SelectTrigger>
          <SelectContent>{zones.map((z) => <SelectItem key={z.id} value={z.id}>{z.name}</SelectItem>)}</SelectContent>
        </Select>
        <Button type="button" variant="outline" size="sm" onClick={onToggleCustom} title="Crear nueva zona">
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={`max-h-[90vh] overflow-y-auto ${wizardStep === "choose" ? "max-w-lg" : "max-w-2xl"}`}
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle>
            {editingDevice
              ? "Editar Dispositivo"
              : editingService
                ? "Editar Servicio de Área"
                : wizardStep === "choose"
                  ? "¿Qué deseas hacer?"
                  : wizardMode === "area"
                    ? "Registrar Servicio de Área"
                    : "Agregar Dispositivos"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {wizardStep === "configure" && !editingDevice && !editingService && (
            <div className="flex items-center justify-center gap-0.5">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-l-full text-sm bg-primary/10 text-primary font-medium">
                <div className="flex items-center justify-center w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs font-bold">1</div>
                Elegir tipo
              </div>
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-r-full text-sm bg-primary/10 text-primary font-medium`}>
                <div className="flex items-center justify-center w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs font-bold">2</div>
                {wizardMode === "area" ? "Registrar" : "Configurar"}
              </div>
            </div>
          )}

          {/* Step 1 */}
          {wizardStep === "choose" && (
            <div className="grid gap-4">
              <p className="text-sm text-muted-foreground">Selecciona el tipo de registro que deseas realizar:</p>

              <button type="button" onClick={() => { setWizardMode("devices"); setWizardStep("configure") }}
                className="group flex items-start gap-4 rounded-xl border-2 border-transparent p-5 text-left hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 transition-all"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600 group-hover:scale-110 transition-transform">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-base">Agregar Dispositivos</p>
                  <p className="text-sm text-muted-foreground">Crea dispositivos numerados con ubicación específica</p>
                  <p className="text-xs text-muted-foreground/70">Desratización, Desinsectación con equipos • Tubos, cajas cebadoras, estaciones, TUV</p>
                </div>
              </button>

              <button type="button" onClick={() => { setWizardMode("area"); setWizardStep("configure") }}
                className="group flex items-start gap-4 rounded-xl border-2 border-transparent p-5 text-left hover:border-green-500 hover:bg-green-50/50 dark:hover:bg-green-950/20 transition-all"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-green-100 text-green-600 group-hover:scale-110 transition-transform">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 12h3l2-9 4 18 4-18 2 9h3"/></svg>
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-base">Registrar Servicio de Área</p>
                  <p className="text-sm text-muted-foreground">Para servicios que NO requieren dispositivos físicos</p>
                  <p className="text-xs text-muted-foreground/70">Higienizado, Sanitización, Desinsectación (sin equipos) • Solo zona y notas</p>
                </div>
              </button>
            </div>
          )}

          {/* Step 2 */}
          {wizardStep === "configure" && (
            <div className="space-y-6">
              {!editingDevice && !editingService && (
                <>
                  <Button variant="ghost" size="sm" onClick={() => { setWizardStep("choose"); setWizardMode(null) }}
                    className="-ml-2 text-muted-foreground"
                  >
                    ← Volver
                  </Button>

                  <div className="space-y-2">
                    <Label htmlFor="serviceCategory">Tipo de Servicio</Label>
                    <Select value={selectedServiceCategory} onValueChange={setSelectedServiceCategory} required>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleccionar servicio" />
                      </SelectTrigger>
                      <SelectContent>
                        {(wizardMode === "area"
                          ? SERVICE_CATEGORIES.filter(c => SERVICE_ONLY_CATEGORIES.includes(c.value) || FLEXIBLE_CATEGORIES.includes(c.value))
                          : SERVICE_CATEGORIES.filter(c => !SERVICE_ONLY_CATEGORIES.includes(c.value))
                        ).map((c) => (
                          <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}

              {selectedServiceCategory && (
                <div className="space-y-6">
                  {wizardMode === "devices" && !isServiceOnly && (
                    <div className="rounded-lg border bg-card p-4 space-y-3">
                      <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Dispositivo</h4>
                      <div className="space-y-2">
                        <Label htmlFor="deviceType">Tipo de Dispositivo</Label>
                        {editingDevice ? (
                          <div className="flex h-9 w-full items-center rounded-md border border-input bg-muted/50 px-3 py-2 text-sm">
                            {filteredDeviceTypes.find((t) => t.id === deviceTypeId)?.name || deviceTypeId}
                          </div>
                        ) : (
                          <Select value={deviceTypeId} onValueChange={(v) => setDeviceTypeId(v)} required>
                            <SelectTrigger>
                              <SelectValue placeholder="Seleccionar tipo" />
                            </SelectTrigger>
                            <SelectContent>
                              {filteredDeviceTypes.length === 0 ? (
                                <div className="p-2 text-sm text-muted-foreground">No hay tipos disponibles para este servicio</div>
                              ) : (
                                filteredDeviceTypes.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)
                              )}
                            </SelectContent>
                          </Select>
                        )}
                      </div>
                    </div>
                  )}

                  {wizardMode === "devices" && deviceTypeId && !editingDevice && (
                    <div className="rounded-lg border bg-card p-4 space-y-4">
                      <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Numeración y Modo</h4>

                      <div className="p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-900">
                        <p className="text-sm text-blue-900 dark:text-blue-100">
                          Próximo CRB: <span className="text-lg font-bold">{nextCRBNumber}</span>
                          <span className="text-xs ml-2 text-blue-700 dark:text-blue-300">3 dígitos • único por sede</span>
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label>Modo</Label>
                        <RadioGroup value={creationMode} onValueChange={(v: any) => setCreationMode(v)} className="flex gap-4">
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="single" id="single" />
                            <Label htmlFor="single" className="font-normal cursor-pointer">Uno</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="bulk" id="bulk" />
                            <Label htmlFor="bulk" className="font-normal cursor-pointer">Varios</Label>
                          </div>
                        </RadioGroup>
                      </div>

                      <div className="space-y-2">
                        <Label>Numeración</Label>
                        <RadioGroup value={numberingMode} onValueChange={(v: any) => setNumberingMode(v)} className="flex gap-4">
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="independent" id="independent" />
                            <Label htmlFor="independent" className="font-normal cursor-pointer">Por sede</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="correlative" id="correlative" />
                            <Label htmlFor="correlative" className="font-normal cursor-pointer">Correlativa</Label>
                          </div>
                        </RadioGroup>
                        <p className="text-xs text-muted-foreground">Siguiente: <span className="font-semibold">{nextNumber}</span></p>
                      </div>
                    </div>
                  )}

                  {wizardMode === "devices" && selectedServiceCategory === "desinsectacion" && isTUVDevice && creationMode === "single" && !editingDevice && (
                    <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
                      <div className="flex items-center space-x-2">
                        <Checkbox id="correlateTUV" checked={correlateTUV} onCheckedChange={(c) => setCorrelateTUV(c as boolean)} />
                        <Label htmlFor="correlateTUV" className="font-normal cursor-pointer text-sm">
                          Correlacionar con tubo o caja cebadora existente
                        </Label>
                      </div>
                      {correlateTUV && (
                        <div className="space-y-2">
                          <Label htmlFor="correlatedDevice">Dispositivo existente</Label>
                          <Select value={correlatedDeviceId} onValueChange={setCorrelatedDeviceId}>
                            <SelectTrigger><SelectValue placeholder="Seleccionar" /></SelectTrigger>
                            <SelectContent>
                              {existingDevices.filter((d) => d.device_types?.service_category === "desratizacion" && (d.device_types?.name?.includes("Tubo") || d.device_types?.name?.includes("Caja"))).map((d) => (
                                <SelectItem key={d.id} value={d.id}>{d.device_types?.name} - {d.device_number}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>
                  )}

                  {wizardMode === "devices" && creationMode === "single" && deviceTypeId && (
                    <form onSubmit={handleSubmitSingle} className="rounded-lg border bg-card p-4 space-y-4">
                      <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Datos del Dispositivo</h4>

                      <div className="space-y-2">
                        <Label htmlFor="deviceNumber">N° de Unidad</Label>
                        <Input id="deviceNumber" value={deviceNumber} onChange={(e) => setDeviceNumber(e.target.value)} placeholder="001" required />
                      </div>
                      <div className="space-y-2">
                        <Label>Zona</Label>
                        <ZoneSelector
                          value={selectedZoneId} onChange={setSelectedZoneId}
                          customValue={zone} onCustomChange={setZone}
                          showCustom={showCustomZone} onToggleCustom={() => setShowCustomZone(!showCustomZone)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="locationDetail">Ubicación</Label>
                        <Textarea id="locationDetail" value={locationDetail} onChange={(e) => setLocationDetail(e.target.value)}
                          placeholder="Ej: Esquina noreste del almacén" rows={2} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="floorLevel">Piso</Label>
                        <Input id="floorLevel" value={floorLevel} onChange={(e) => setFloorLevel(e.target.value)} placeholder="Ej: Piso 1" />
                      </div>
                      <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
                        <Button type="submit" disabled={loading}>
                          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          {editingDevice ? "Guardar Cambios" : "Crear Dispositivo"}
                        </Button>
                      </div>
                    </form>
                  )}

                  {wizardMode === "devices" && creationMode === "bulk" && deviceTypeId && (
                    <form onSubmit={handleSubmitBulk} className="rounded-lg border bg-card p-4 space-y-4">
                      <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Creación Múltiple</h4>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="bulkQuantity">Cantidad</Label>
                          <Input id="bulkQuantity" type="number" min="1" max="100" value={bulkQuantity} onChange={(e) => setBulkQuantity(e.target.value)} required />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="bulkStartNumber">Número inicial</Label>
                          <Input id="bulkStartNumber" type="number" min="1" value={bulkStartNumber} onChange={(e) => setBulkStartNumber(e.target.value)} required />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label>Zona (todos)</Label>
                        <ZoneSelector
                          value={selectedBulkZoneId} onChange={setSelectedBulkZoneId}
                          customValue={bulkZone} onCustomChange={setBulkZone}
                          showCustom={showCustomBulkZone} onToggleCustom={() => setShowCustomBulkZone(!showCustomBulkZone)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="bulkLocationTemplate">Ubicación</Label>
                        <Input id="bulkLocationTemplate" value={bulkLocationTemplate} onChange={(e) => setBulkLocationTemplate(e.target.value)} placeholder="Ej: Perímetro exterior" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="bulkFloorLevel">Piso</Label>
                        <Input id="bulkFloorLevel" value={bulkFloorLevel} onChange={(e) => setBulkFloorLevel(e.target.value)} placeholder="Ej: Piso 1" />
                      </div>
                      <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
                        <Button type="submit" disabled={loading}>
                          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Crear {bulkQuantity} Dispositivos
                        </Button>
                      </div>
                    </form>
                  )}

                  {wizardMode === "area" && (
                    <form onSubmit={handleSubmitSingle} className="rounded-lg border bg-card p-4 space-y-4">
                      <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Servicio de Área</h4>

                      <div className="space-y-2">
                        <Label>Zona</Label>
                        <ZoneSelector
                          value={selectedZoneId} onChange={setSelectedZoneId}
                          customValue={zone} onCustomChange={setZone}
                          showCustom={showCustomZone} onToggleCustom={() => setShowCustomZone(!showCustomZone)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="locationDetail">Ubicación</Label>
                        <Textarea id="locationDetail" value={locationDetail} onChange={(e) => setLocationDetail(e.target.value)}
                          placeholder="Ej: Esquina noreste" rows={2} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="floorLevel">Piso</Label>
                        <Input id="floorLevel" value={floorLevel} onChange={(e) => setFloorLevel(e.target.value)} placeholder="Ej: Piso 1" />
                      </div>
                      <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
                        <Button type="submit" disabled={loading}>
                          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          {editingService ? "Guardar Cambios" : "Registrar Servicio"}
                        </Button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
