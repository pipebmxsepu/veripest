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
} from "@/actions/devices"
import { toast } from "sonner"
import { Loader2, AlertCircle, Plus } from "lucide-react"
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
  preSelectedZoneId?: string // Added preSelectedZoneId to restore zone when editing higienizado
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
  const [deviceName, setDeviceName] = useState("")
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

  const router = useRouter()

  const isFlexibleServiceOnly = FLEXIBLE_CATEGORIES.includes(selectedServiceCategory) && !deviceTypeId
  const effectiveServiceOnly = isServiceOnly || isFlexibleServiceOnly

  useEffect(() => {
    if (open) {
      resetForm()
      loadDeviceTypes()
      loadZones()
      loadExistingDevices()

      // Apply preselected values AFTER reset to ensure they stick
      if (preSelectedServiceCategory) {
        console.log("[v0] Preselecting service category:", preSelectedServiceCategory)
        setSelectedServiceCategory(preSelectedServiceCategory)
      }
      if (preSelectedZoneId) {
        console.log("[v0] Preselecting zone:", preSelectedZoneId)
        setSelectedZoneId(preSelectedZoneId)
      }
    }
  }, [open, preSelectedServiceCategory, preSelectedZoneId])

  useEffect(() => {
    if (selectedServiceCategory) {
      const filtered = deviceTypes.filter((type) => type.service_category === selectedServiceCategory)
      setFilteredDeviceTypes(filtered)
      console.log("[v0] Filtered device types for category", selectedServiceCategory, ":", filtered)

      // Determine if this is a service-only category
      const isServiceOnlyCategory = SERVICE_ONLY_CATEGORIES.includes(selectedServiceCategory)
      setIsServiceOnly(isServiceOnlyCategory)

      // Reset device type selection when category changes
      setDeviceTypeId("")
    } else {
      setFilteredDeviceTypes([])
      setIsServiceOnly(false)
    }
  }, [selectedServiceCategory, deviceTypes])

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

        toast.success("Servicio registrado correctamente")
        onOpenChange(false)
        resetForm()
        router.refresh()
        setLoading(false)
        return
      }

      // TUV correlation case
      if (correlateTUV && correlatedDeviceId) {
        await createDevice({
          location_id: locationId,
          device_type_id: deviceTypeId,
          device_number: correlatedDeviceNumber,
          device_name: deviceName || "TUV Correlacionado",
          zone_id: selectedZoneId || undefined, // use zone_id
          floor_level: floorLevel || undefined,
          correlated_device_id: correlatedDeviceId, // store device ID
          installation_date: new Date().toISOString().split("T")[0],
        })

        toast.success("TUV correlacionado creado exitosamente")
      } else {
        // Regular device creation
        await createDevice({
          location_id: locationId,
          device_type_id: deviceTypeId,
          device_number: deviceNumber,
          device_name: deviceName || undefined,
          zone_id: selectedZoneId || undefined, // use zone_id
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
    setDeviceName("")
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

  const requiresDevice = !effectiveServiceOnly && selectedServiceCategory !== ""
  const showDeviceFields = requiresDevice && (deviceTypeId || effectiveServiceOnly)
  const isTUVDevice = deviceTypeId && filteredDeviceTypes.find((t) => t.id === deviceTypeId)?.name === "Equipo TUV"
  const showNumberingFields = requiresDevice && !effectiveServiceOnly

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {selectedServiceCategory && effectiveServiceOnly ? "Registrar Servicio de Área" : "Agregar Unidades"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {loadingTypes && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              <span className="ml-2 text-muted-foreground">Cargando tipos de dispositivos...</span>
            </div>
          )}

          {!loadingTypes && deviceTypes.length === 0 && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                No hay tipos de dispositivos disponibles. Por favor, crea tipos de dispositivos en la configuración
                antes de agregar dispositivos a esta sede.
              </AlertDescription>
            </Alert>
          )}

          {!loadingTypes && deviceTypes.length > 0 && (
            <>
              <div className="space-y-2">
                <Label htmlFor="serviceCategory">Tipo de Servicio *</Label>
                <Select value={selectedServiceCategory} onValueChange={setSelectedServiceCategory} required>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar servicio" />
                  </SelectTrigger>
                  <SelectContent>
                    {SERVICE_CATEGORIES.map((category) => (
                      <SelectItem key={category.value} value={category.value}>
                        {category.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Show rest of form only after service is selected */}
              {selectedServiceCategory && (
                <>
                  {!isServiceOnly && (
                    <div className="space-y-2">
                      <Label htmlFor="deviceType">
                        Tipo de Dispositivo {FLEXIBLE_CATEGORIES.includes(selectedServiceCategory) ? "(opcional)" : "*"}
                      </Label>
                      <div className="text-xs text-muted-foreground mb-2">
                        Tipos disponibles: {filteredDeviceTypes.length}
                      </div>
                      <Select
                        value={deviceTypeId}
                        onValueChange={(value) => {
                          console.log("[v0] Device type selected:", value)
                          setDeviceTypeId(value)
                        }}
                        required={!FLEXIBLE_CATEGORIES.includes(selectedServiceCategory)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Seleccionar tipo de dispositivo" />
                        </SelectTrigger>
                        <SelectContent>
                          {filteredDeviceTypes.length === 0 ? (
                            <div className="p-2 text-sm text-muted-foreground">
                              No hay tipos de dispositivos disponibles para este servicio
                            </div>
                          ) : (
                            filteredDeviceTypes.map((type) => (
                              <SelectItem key={type.id} value={type.id}>
                                {type.name}
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                      {FLEXIBLE_CATEGORIES.includes(selectedServiceCategory) && !deviceTypeId && (
                        <p className="text-sm text-muted-foreground">
                          Si no seleccionas un dispositivo, se registrará solo como servicio
                        </p>
                      )}
                    </div>
                  )}

                  {showNumberingFields && deviceTypeId && (
                    <>
                      <div className="space-y-2 p-3 border border-blue-200 bg-blue-50 dark:bg-blue-950/20 dark:border-blue-900 rounded-lg">
                        <p className="text-sm font-semibold text-blue-900 dark:text-blue-100">
                          Próximo Número Correlativo CRB: <span className="text-lg font-bold">{nextCRBNumber}</span>
                        </p>
                        <p className="text-xs text-blue-700 dark:text-blue-300">
                          Formato: 3 dígitos • Único por sede • Correlativo entre todos los dispositivos
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label>Modo de Creación</Label>
                        <RadioGroup value={creationMode} onValueChange={(v: any) => setCreationMode(v)}>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="single" id="single" />
                            <Label htmlFor="single" className="font-normal cursor-pointer">
                              Crear un dispositivo
                            </Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="bulk" id="bulk" />
                            <Label htmlFor="bulk" className="font-normal cursor-pointer">
                              Crear múltiples dispositivos
                            </Label>
                          </div>
                        </RadioGroup>
                      </div>

                      <div className="space-y-2">
                        <Label>Numeración de Dispositivos</Label>
                        <RadioGroup value={numberingMode} onValueChange={(v: any) => setNumberingMode(v)}>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="independent" id="independent" />
                            <Label htmlFor="independent" className="font-normal cursor-pointer">
                              Independiente por sede (ej: Sede 1: 1-10, Sede 2: 1-10)
                            </Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="correlative" id="correlative" />
                            <Label htmlFor="correlative" className="font-normal cursor-pointer">
                              Correlativa entre sedes (ej: Sede 1: 1-10, Sede 2: 11-20)
                            </Label>
                          </div>
                        </RadioGroup>
                        <p className="text-sm text-muted-foreground">
                          Próximo número disponible: <span className="font-semibold">{nextNumber}</span>
                        </p>
                      </div>
                    </>
                  )}

                  {selectedServiceCategory === "desinsectacion" && isTUVDevice && creationMode === "single" && (
                    <div className="space-y-2 p-4 border rounded-lg bg-muted/50">
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id="correlateTUV"
                          checked={correlateTUV}
                          onCheckedChange={(checked) => setCorrelateTUV(checked as boolean)}
                        />
                        <Label htmlFor="correlateTUV" className="font-normal cursor-pointer">
                          Correlacionar con número de tubo o caja cebadora existente
                        </Label>
                      </div>
                      {correlateTUV && (
                        <div className="space-y-2 mt-2">
                          <Label htmlFor="correlatedDevice">Seleccionar dispositivo existente</Label>
                          <Select value={correlatedDeviceId} onValueChange={setCorrelatedDeviceId}>
                            <SelectTrigger>
                              <SelectValue placeholder="Seleccionar dispositivo" />
                            </SelectTrigger>
                            <SelectContent>
                              {existingDevices
                                .filter(
                                  (d) =>
                                    d.device_types?.service_category === "desratizacion" &&
                                    (d.device_types?.name?.includes("Tubo") || d.device_types?.name?.includes("Caja")),
                                )
                                .map((device) => (
                                  <SelectItem key={device.id} value={device.id}>
                                    {device.device_types?.name} - {device.device_number} (
                                    {device.device_name || "Sin nombre"})
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Formulario individual */}
                  {creationMode === "single" && !effectiveServiceOnly && deviceTypeId && (
                    <form onSubmit={handleSubmitSingle} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="deviceNumber">Código del Dispositivo *</Label>
                        <Input
                          id="deviceNumber"
                          value={deviceNumber}
                          onChange={(e) => setDeviceNumber(e.target.value)}
                          placeholder="001"
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="deviceName">Nombre del Dispositivo</Label>
                        <Input
                          id="deviceName"
                          value={deviceName}
                          onChange={(e) => setDeviceName(e.target.value)}
                          placeholder="Ej: Unidad Principal"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="zone">Zona *</Label>
                        {loadingZones ? (
                          <div className="flex items-center justify-center h-9 border rounded-md">
                            <Loader2 className="h-4 w-4 animate-spin" />
                          </div>
                        ) : showCustomZone ? (
                          <div className="flex gap-2">
                            <Input
                              id="zone"
                              value={zone}
                              onChange={(e) => setZone(e.target.value)}
                              placeholder="Nombre de la zona personalizada"
                              required
                            />
                            <Button type="button" variant="outline" size="sm" onClick={() => setShowCustomZone(false)}>
                              Cancelar
                            </Button>
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <Select value={selectedZoneId} onValueChange={setSelectedZoneId} required>
                              <SelectTrigger>
                                <SelectValue placeholder="Seleccionar o crear zona" />
                              </SelectTrigger>
                              <SelectContent>
                                {zones.map((z) => (
                                  <SelectItem key={z.id} value={z.id}>
                                    {z.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setShowCustomZone(true)}
                              title="Agregar zona personalizada"
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="locationDetail">Ubicación Detallada (opcional)</Label>
                        <Textarea
                          id="locationDetail"
                          value={locationDetail}
                          onChange={(e) => setLocationDetail(e.target.value)}
                          placeholder="Ej: Esquina noreste del almacén, junto a la puerta de entrada"
                          rows={3}
                        />
                        <p className="text-sm text-muted-foreground">
                          Puedes dejar esto vacío si la zona es suficiente para identificar la ubicación
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="floorLevel">Piso (opcional)</Label>
                        <Input
                          id="floorLevel"
                          value={floorLevel}
                          onChange={(e) => setFloorLevel(e.target.value)}
                          placeholder="Ej: Piso 1, Subterráneo"
                        />
                      </div>

                      <div className="flex justify-end gap-2 pt-4">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                          Cancelar
                        </Button>
                        <Button type="submit" disabled={loading}>
                          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Crear Dispositivo
                        </Button>
                      </div>
                    </form>
                  )}

                  {/* Simplified Service-only form */}
                  {creationMode === "single" && effectiveServiceOnly && (
                    <form onSubmit={handleSubmitSingle} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="singleZone">Zona *</Label>
                        <div className="flex gap-2">
                          <Select
                            value={selectedZoneId}
                            onValueChange={(value) => {
                              setSelectedZoneId(value)
                              const selectedZone = zones.find((z) => z.id === value)
                              if (selectedZone) {
                                setZone(selectedZone.name)
                              }
                            }}
                            disabled={showCustomZone || loadingZones}
                          >
                            <SelectTrigger className="flex-1">
                              <SelectValue placeholder={loadingZones ? "Cargando zonas..." : "Seleccionar zona"} />
                            </SelectTrigger>
                            <SelectContent>
                              {zones.map((z) => (
                                <SelectItem key={z.id} value={z.id}>
                                  {z.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => {
                              setShowCustomZone(!showCustomZone)
                              if (!showCustomZone) {
                                setSelectedZoneId("")
                                setZone("")
                              }
                            }}
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                        {showCustomZone && (
                          <Input
                            value={zone}
                            onChange={(e) => setZone(e.target.value)}
                            placeholder="Nombre de nueva zona"
                            required
                          />
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="locationDetail">Ubicación Detallada (opcional)</Label>
                        <Textarea
                          id="locationDetail"
                          value={locationDetail}
                          onChange={(e) => setLocationDetail(e.target.value)}
                          placeholder="Ej: Esquina noreste del almacén, junto a la puerta de entrada"
                          rows={3}
                        />
                        <p className="text-sm text-muted-foreground">
                          Puedes dejar esto vacío si la zona es suficiente para identificar la ubicación
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="floorLevel">Piso (opcional)</Label>
                        <Input
                          id="floorLevel"
                          value={floorLevel}
                          onChange={(e) => setFloorLevel(e.target.value)}
                          placeholder="Ej: Piso 1, Subterráneo"
                        />
                      </div>

                      <div className="flex justify-end gap-2 pt-4">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                          Cancelar
                        </Button>
                        <Button type="submit" disabled={loading}>
                          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Registrar Servicio
                        </Button>
                      </div>
                    </form>
                  )}

                  {/* Formulario masivo - only for device-based services */}
                  {creationMode === "bulk" && showNumberingFields && deviceTypeId && (
                    <form onSubmit={handleSubmitBulk} className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="bulkQuantity">Cantidad *</Label>
                          <Input
                            id="bulkQuantity"
                            type="number"
                            min="1"
                            max="100"
                            value={bulkQuantity}
                            onChange={(e) => setBulkQuantity(e.target.value)}
                            required
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="bulkStartNumber">Número Inicial *</Label>
                          <Input
                            id="bulkStartNumber"
                            type="number"
                            min="1"
                            value={bulkStartNumber}
                            onChange={(e) => setBulkStartNumber(e.target.value)}
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="bulkZone">Zona (para todos) *</Label>
                        {loadingZones ? (
                          <div className="flex items-center justify-center h-9 border rounded-md">
                            <Loader2 className="h-4 w-4 animate-spin" />
                          </div>
                        ) : showCustomBulkZone ? (
                          <div className="flex gap-2">
                            <Input
                              id="bulkZone"
                              value={bulkZone}
                              onChange={(e) => setBulkZone(e.target.value)}
                              placeholder="Nombre de la zona personalizada"
                              required
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setShowCustomBulkZone(false)}
                            >
                              Cancelar
                            </Button>
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <Select
                              value={selectedBulkZoneId}
                              onValueChange={(value) => {
                                setSelectedBulkZoneId(value)
                                setBulkZone("")
                              }}
                              required
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Seleccionar zona" />
                              </SelectTrigger>
                              <SelectContent>
                                {zones.map((zone) => (
                                  <SelectItem key={zone.id} value={zone.id}>
                                    {zone.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              onClick={() => setShowCustomBulkZone(true)}
                              title="Agregar zona personalizada"
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="bulkLocationTemplate">Plantilla de Ubicación (opcional)</Label>
                        <Input
                          id="bulkLocationTemplate"
                          value={bulkLocationTemplate}
                          onChange={(e) => setBulkLocationTemplate(e.target.value)}
                          placeholder="Ej: Perímetro exterior"
                        />
                        <p className="text-xs text-muted-foreground">Se agregará el número de unidad automáticamente</p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="bulkFloorLevel">Piso (para todos, opcional)</Label>
                        <Input
                          id="bulkFloorLevel"
                          value={bulkFloorLevel}
                          onChange={(e) => setBulkFloorLevel(e.target.value)}
                          placeholder="Ej: Piso 1"
                        />
                      </div>

                      <div className="flex justify-end gap-2 pt-4">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                          Cancelar
                        </Button>
                        <Button type="submit" disabled={loading}>
                          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Crear {bulkQuantity} Dispositivos
                        </Button>
                      </div>
                    </form>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
