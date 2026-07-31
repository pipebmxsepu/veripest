"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Skeleton } from "@/components/ui/skeleton"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Checkbox } from "@/components/ui/checkbox"
import { AlertTriangle, Search, Filter, ChevronRight, X, QrCode, MapPin, Lock, Shield, ShieldCheck, Camera, Trash2, Plus, Package, Loader2 } from "lucide-react"
import { getDevicesForInspection, updateDeviceInspection, skipDeviceInspection, getDeviceFormFields, saveDeviceInspectionV4 } from "@/actions/service-execution"
import { createDevice } from "@/actions/devices"
import { validateQRScan } from "@/actions/device-qr"
import { QRScanner } from "@/components/device-qr/qr-scanner"
import type { DeviceInspection, DeviceFormField } from "@/types/service-execution"
import { toast } from "sonner"

interface DeviceInspectionStepProps {
  locationId: string
  executionId: string
  serviceTypeCategory?: string
  serviceTypeName?: string
  onComplete: () => void
}

function PhotoFieldInline({ fieldName, value, onChange }: { fieldName: string; value: unknown; onChange: (v: string | null) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="space-y-2">
      {typeof value === "string" && value ? (
        <div className="relative rounded-lg overflow-hidden border">
          <img src={value} alt={fieldName} className="w-full h-48 object-cover" />
          <button
            type="button"
            onClick={() => onChange(null)}
            className="absolute top-2 right-2 p-1.5 bg-red-600 text-white rounded-full hover:bg-red-700 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => ref.current?.click()}
          className="w-full flex items-center justify-center gap-2 py-8 border-2 border-dashed rounded-lg text-muted-foreground hover:border-[#2d6a4f] hover:text-[#2d6a4f] transition-colors"
        >
          <Camera className="h-5 w-5" />
          <span className="text-sm font-medium">Tomar o seleccionar foto</span>
        </button>
      )}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (!file) return
          const reader = new FileReader()
          reader.onload = (ev) => onChange(ev.target?.result as string)
          reader.readAsDataURL(file)
          e.target.value = ""
        }}
      />
    </div>
  )
}

export function DeviceInspectionStep({ locationId, executionId, serviceTypeCategory, serviceTypeName, onComplete }: DeviceInspectionStepProps) {
  const [devices, setDevices] = useState<DeviceInspection[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDevice, setSelectedDevice] = useState<DeviceInspection | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [filterZone, setFilterZone] = useState<string>("all")
  const [filterStatus, setFilterStatus] = useState<string>("all")
  const [saving, setSaving] = useState(false)

  // QR Scanner state
  const [showScanner, setShowScanner] = useState(false)
  const [qrValidating, setQrValidating] = useState(false)
  const [qrValidated, setQrValidated] = useState(false)
  const [validationResult, setValidationResult] = useState<any>(null)
  const [currentLocation, setCurrentLocation] = useState<GeolocationPosition | null>(null)

  // Inspection form state (v3 for physical devices)
  const [condition, setCondition] = useState<string>("")
  const [activityLevel, setActivityLevel] = useState<number[]>([0])
  const [findings, setFindings] = useState("")
  const [actionsTaken, setActionsTaken] = useState("")
  const [baitReplaced, setBaitReplaced] = useState(false)
  const [baitConsumed, setBaitConsumed] = useState<number[]>([0])

  // Dynamic form state (for virtual / area-based devices)
  const [formFields, setFormFields] = useState<DeviceFormField[]>([])
  const [formData, setFormData] = useState<Record<string, any>>({})
  const [formLoading, setFormLoading] = useState(false)

  // Device registration state
  const [showRegisterDialog, setShowRegisterDialog] = useState(false)
  const [registering, setRegistering] = useState(false)
  const [newDeviceType, setNewDeviceType] = useState("")
  const [newDeviceZone, setNewDeviceZone] = useState("")
  const [newDeviceQuantity, setNewDeviceQuantity] = useState("1")
  const [newDeviceNotes, setNewDeviceNotes] = useState("")

  useEffect(() => {
    loadDevices()
    getCurrentLocation()
  }, [locationId, executionId])

  const getCurrentLocation = () => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setCurrentLocation(pos),
        (err) => console.error("Geolocation error:", err),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
      )
    }
  }

  const loadDevices = async () => {
    setLoading(true)
    const result = await getDevicesForInspection(locationId, executionId, serviceTypeCategory)
    if (result.success && result.data) {
      setDevices(result.data)
    }
    setLoading(false)
  }

  const handleRegisterDevice = async () => {
    if (!newDeviceType.trim()) {
      toast.error("Ingresa el tipo de dispositivo")
      return
    }
    setRegistering(true)
    try {
      const qty = Math.max(1, parseInt(newDeviceQuantity) || 1)
      for (let i = 0; i < qty; i++) {
        const result = await createDevice({
          location_id: locationId,
          device_type_id: null,
          device_name: newDeviceType.trim(),
          zone: newDeviceZone.trim() || undefined,
          notes: newDeviceNotes.trim() || undefined,
          installation_date: new Date().toISOString().split("T")[0],
        })
        if (!result.success) {
          toast.error(`Error al registrar dispositivo: ${result.error}`)
          setRegistering(false)
          return
        }
      }
      toast.success(`${qty} dispositivo${qty > 1 ? "s" : ""} registrado${qty > 1 ? "s" : ""} exitosamente`)
      setShowRegisterDialog(false)
      setNewDeviceType("")
      setNewDeviceZone("")
      setNewDeviceQuantity("1")
      setNewDeviceNotes("")
      await loadDevices()
    } catch (error) {
      console.error("Error registering device:", error)
      toast.error("Error inesperado al registrar dispositivo")
    } finally {
      setRegistering(false)
    }
  }

  const zones = [...new Set(devices.map((d) => d.zone_name).filter(Boolean))]

  const filteredDevices = devices.filter((device) => {
    const matchesSearch =
      device.device_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      device.device_type.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesZone = filterZone === "all" || device.zone_name === filterZone
    const matchesStatus = filterStatus === "all" || device.status === filterStatus
    return matchesSearch && matchesZone && matchesStatus
  })

  const stats = {
    total: devices.length,
    inspected: devices.filter((d) => d.status === "inspected" || d.status === "ok").length,
    skipped: devices.filter((d) => d.status === "skipped").length,
    pending: devices.filter((d) => d.status === "pending").length,
  }

  const isVirtual = (device: DeviceInspection) => device.id.startsWith("virtual_")

  const handleOpenInspection = async (device: DeviceInspection) => {
    setSelectedDevice(device)

    if (isVirtual(device)) {
      setFormLoading(true)
      setDialogOpen(true)
      const result = await getDeviceFormFields(device.device_type_id || "", serviceTypeName || device.device_type, true)
      if (result.success && result.data) {
        setFormFields(result.data)
        const initialData: Record<string, any> = {}
        for (const f of result.data) {
          if (f.field_type === "number") initialData[f.field_name] = 0
          else if (f.field_type === "boolean") initialData[f.field_name] = false
          else if (f.field_type === "multiselect") initialData[f.field_name] = []
          else initialData[f.field_name] = ""
        }
        initialData.resultado = device.form_data?.resultado || ""
        setFormData(initialData)
      } else {
        setFormFields([])
        setFormData({})
      }
      setFormLoading(false)
    } else {
      setCondition(device.condition || "")
      setActivityLevel([device.activity_level || 0])
      setFindings(device.findings || "")
      setActionsTaken(device.actions_taken || "")
      setBaitReplaced(device.bait_replaced || false)
      setBaitConsumed([device.bait_consumed_percentage || 0])
      setQrValidated(device.qr_scanned || false)
      setValidationResult(null)
      setDialogOpen(true)
    }
  }

  const handleQRScan = useCallback(
    async (scannedCode: string) => {
      if (!selectedDevice || qrValidating) return

      setQrValidating(true)

      const techLocation = currentLocation
        ? {
            latitude: currentLocation.coords.latitude,
            longitude: currentLocation.coords.longitude,
            accuracy: currentLocation.coords.accuracy,
          }
        : { latitude: 0, longitude: 0, accuracy: 0 }

      const result = await validateQRScan(selectedDevice.id, scannedCode, techLocation)

      setValidationResult(result)
      setQrValidating(false)

      if (result.success) {
        setQrValidated(true)
        setShowScanner(false)
        toast.success("QR verificado correctamente")
        if (result.warning) {
          toast.warning(result.warning)
        }
      } else {
        toast.error(result.error || "Error al validar QR")
      }
    },
    [selectedDevice, currentLocation, qrValidating],
  )

  const handleSaveInspection = async () => {
    if (!selectedDevice) return

    if (isVirtual(selectedDevice)) {
      setSaving(true)
      const result = await saveDeviceInspectionV4(executionId, selectedDevice.id, selectedDevice.device_type, formData)
      if (result.success) {
        toast.success("Inspección guardada")
        setDialogOpen(false)
        setDevices((prev) =>
          prev.map((d) => (d.id === selectedDevice.id ? { ...d, status: "ok" as DeviceInspection["status"] } : d)),
        )
      } else {
        toast.error(result.error || "Error al guardar")
      }
      setSaving(false)
      return
    }

    if (!qrValidated) {
      toast.error("Debes escanear el código QR del dispositivo")
      return
    }

    setSaving(true)

    const result = await updateDeviceInspection(selectedDevice.id, {
      condition: condition as any,
      activity_level: activityLevel[0] as any,
      findings,
      actions_taken: actionsTaken,
      bait_replaced: baitReplaced,
      bait_consumed_percentage: baitConsumed[0],
    })

    if (result.success) {
      toast.success("Inspección guardada")
      setDialogOpen(false)
      loadDevices()
    } else {
      toast.error(result.error || "Error al guardar")
    }
    setSaving(false)
  }

  const handleSkipDevice = async () => {
    if (!selectedDevice) return
    if (isVirtual(selectedDevice)) {
      toast.error("No se puede omitir el dispositivo virtual")
      return
    }
    setSaving(true)

    const result = await skipDeviceInspection(selectedDevice.id, "Dispositivo omitido")

    if (result.success) {
      toast.success("Dispositivo omitido")
      setDialogOpen(false)
      loadDevices()
    } else {
      toast.error(result.error || "Error al omitir")
    }
    setSaving(false)
  }

  const handleComplete = () => {
    if (stats.pending === 0 || stats.inspected > 0) {
      onComplete()
    }
  }

  const updateFormField = (name: string, value: any) => {
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    )
  }

  const hasVirtualDevice = devices.length === 1 && devices[0]?.id.startsWith("virtual_")

  if (devices.length === 0) {
    return (
      <div className="text-center py-8">
        <div className="w-16 h-16 mx-auto rounded-full bg-muted flex items-center justify-center mb-4">
          <Package className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-medium mb-2">Sin dispositivos registrados</h3>
        <p className="text-muted-foreground mb-6 max-w-sm mx-auto text-sm">
          Esta sede no tiene dispositivos. Registra los dispositivos que encontraste en terreno antes de continuar.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button onClick={() => setShowRegisterDialog(true)}
            className="gap-2 bg-[#1a1a2e] dark:bg-[#e2e8f0] dark:text-[#1a1a2e] text-white">
            <Plus className="h-4 w-4" />
            Registrar dispositivos
          </Button>
          <Button variant="outline" onClick={onComplete}>
            Continuar sin inspección
          </Button>
        </div>

        {/* Registration Dialog */}
        <Dialog open={showRegisterDialog} onOpenChange={setShowRegisterDialog}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="text-base">Registrar dispositivos</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-sm">Tipo de dispositivo *</Label>
                <Input placeholder="Ej: Trampa de cebo, Tubo cebero..." value={newDeviceType} onChange={(e) => setNewDeviceType(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label className="text-sm">Zona</Label>
                  <Input placeholder="Ej: Cocina, Bodega..." value={newDeviceZone} onChange={(e) => setNewDeviceZone(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm">Cantidad</Label>
                  <Input type="number" min="1" value={newDeviceQuantity} onChange={(e) => setNewDeviceQuantity(e.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-sm">Notas (opcional)</Label>
                <Input placeholder="Observaciones..." value={newDeviceNotes} onChange={(e) => setNewDeviceNotes(e.target.value)} />
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="ghost" onClick={() => setShowRegisterDialog(false)}>Cancelar</Button>
                <Button onClick={handleRegisterDevice} disabled={registering}
                  className="bg-[#1a1a2e] dark:bg-[#e2e8f0] dark:text-[#1a1a2e] text-white">
                  {registering ? <><Loader2 className="h-4 w-4 animate-spin" /> Registrando...</> : "Registrar"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-2">
        <div className="bg-muted/50 rounded-lg p-3 text-center">
          <p className="text-2xl font-bold">{stats.total}</p>
          <p className="text-xs text-muted-foreground">Total</p>
        </div>
        <div className="bg-emerald-500/10 rounded-lg p-3 text-center">
          <p className="text-2xl font-bold text-emerald-600">{stats.inspected}</p>
          <p className="text-xs text-muted-foreground">Inspeccionados</p>
        </div>
        <div className="bg-amber-500/10 rounded-lg p-3 text-center">
          <p className="text-2xl font-bold text-amber-600">{stats.pending}</p>
          <p className="text-xs text-muted-foreground">Pendientes</p>
        </div>
        <div className="bg-gray-500/10 rounded-lg p-3 text-center">
          <p className="text-2xl font-bold text-gray-500">{stats.skipped}</p>
          <p className="text-xs text-muted-foreground">Omitidos</p>
        </div>
      </div>

      {/* Add device button */}
      {!hasVirtualDevice && (
        <Button variant="outline" size="sm" onClick={() => setShowRegisterDialog(true)}
          className="gap-1.5 w-full border-dashed border-[#2d6a4f]/30 text-[#2d6a4f] hover:bg-[#2d6a4f]/5">
          <Plus className="h-3.5 w-3.5" />
          Agregar dispositivo
        </Button>
      )}

      <Alert variant={currentLocation ? "default" : "destructive"} className="py-2">
        <MapPin className="h-4 w-4" />
        <AlertDescription className="ml-2">
          {currentLocation ? (
            <span className="text-emerald-600">
              GPS activo - Precisión: {Math.round(currentLocation.coords.accuracy)}m
            </span>
          ) : (
            <span>Activando GPS para verificación de presencia...</span>
          )}
        </AlertDescription>
      </Alert>

      {/* Search and Filters */}
      {!hasVirtualDevice && (
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar dispositivo..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={filterZone} onValueChange={setFilterZone}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue placeholder="Zona" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las zonas</SelectItem>
              {zones.map((zone) => (
                <SelectItem key={zone} value={zone || "sin-zona"}>
                  {zone || "Sin zona"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-full sm:w-[150px]">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="pending">Pendientes</SelectItem>
              <SelectItem value="inspected">Inspeccionados</SelectItem>
              <SelectItem value="skipped">Omitidos</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Devices List */}
      <div className="space-y-2 max-h-[400px] overflow-y-auto">
        {filteredDevices.map((device) => {
          const virt = isVirtual(device)
          return (
            <Card
              key={device.id}
              className={`cursor-pointer transition-colors hover:bg-muted/50 ${
                device.status === "inspected" || device.status === "ok"
                  ? "border-emerald-500/50"
                  : device.status === "skipped"
                    ? "border-gray-500/50 opacity-60"
                    : virt
                      ? "border-primary/30 bg-primary/5"
                      : ""
              }`}
              onClick={() => handleOpenInspection(device)}
            >
              <CardContent className="p-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {device.status === "inspected" || device.status === "ok" ? (
                    <ShieldCheck className="h-5 w-5 text-emerald-500" />
                  ) : device.status === "skipped" ? (
                    <X className="h-5 w-5 text-gray-500" />
                  ) : (
                    <Shield className="h-5 w-5 text-muted-foreground" />
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{virt ? "Área de servicio" : `#${device.device_number}`}</span>
                      <Badge variant={virt ? "default" : "outline"} className="text-xs">
                        {device.device_type}
                      </Badge>
                      {device.qr_scanned && (
                        <Badge variant="secondary" className="text-xs bg-emerald-500/10 text-emerald-600">
                          <QrCode className="h-3 w-3 mr-1" />
                          Verificado
                        </Badge>
                      )}
                    </div>
                    {device.zone_name && <p className="text-xs text-muted-foreground">{device.zone_name}</p>}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Complete Button */}
      <div className="flex justify-end pt-4 border-t">
        <Button onClick={handleComplete} disabled={stats.inspected === 0 && stats.skipped === 0}>
          {stats.pending === 0 ? "Completar Inspección" : "Continuar"}
        </Button>
      </div>

      {/* Inspection Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedDevice && isVirtual(selectedDevice)
                ? `Registrar ${serviceTypeName || selectedDevice?.device_type || "Servicio"}`
                : `Inspeccionar Dispositivo #${selectedDevice?.device_number}`}
              <Badge variant="outline">{selectedDevice?.device_type}</Badge>
            </DialogTitle>
          </DialogHeader>

          {selectedDevice && isVirtual(selectedDevice) ? (
            <>
              <div className="space-y-4 py-4">
                {formLoading ? (
                  <div className="space-y-3">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : formFields.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>No hay campos de formulario configurados para este servicio.</p>
                  </div>
                ) : (
                  formFields.map((field) => {
                    const value = formData[field.field_name] ?? ""
                    let conditional = true
                    if (field.conditional_on && field.conditional_value) {
                      const depValue = formData[field.conditional_on]
                      if (field.conditional_value === "any") {
                        conditional = depValue !== undefined && depValue !== null
                      } else if (field.conditional_value.startsWith("gt:")) {
                        const threshold = Number(field.conditional_value.slice(3))
                        conditional = Number(depValue ?? 0) > threshold
                      } else if (field.conditional_value.startsWith("includes:")) {
                        const needle = field.conditional_value.slice(9)
                        if (Array.isArray(depValue)) conditional = depValue.includes(needle)
                        else conditional = String(depValue ?? "") === needle
                      } else if (field.conditional_value === "true") {
                        conditional = depValue === true
                      } else if (field.conditional_value === "false") {
                        conditional = depValue === false
                      } else {
                        conditional = depValue === field.conditional_value
                      }
                    }
                    if (field.conditional_on && !conditional) return null

                    return (
                      <div key={field.id || field.field_name} className="space-y-2">
                        <div>
                          <Label htmlFor={field.field_name}>
                            {field.field_label}
                            {field.is_required && <span className="text-destructive ml-1">*</span>}
                          </Label>
                          {field.field_name.startsWith("porcentaje_") && (() => {
                            const insect = field.field_name.replace("porcentaje_", "")
                            const labelMap: Record<string, string> = {
                              moscas: "moscas", moscas_metalicas: "moscas metálicas",
                              moscas_cadavericas: "moscas cadavéricas", drosofilas: "drosófilas",
                              avispas: "avispas", zancudos: "zancudos", polillas: "polillas",
                              otros_insectos: "otros insectos",
                            }
                            const name = labelMap[insect] || insect.replace(/_/g, " ")
                            return <p className="text-xs text-muted-foreground mt-0.5">¿Qué porcentaje del total de insectos capturados corresponden a {name}?</p>
                          })()}
                          {field.input_hint && !field.field_name.startsWith("porcentaje_") && (
                            <p className="text-xs text-muted-foreground mt-0.5">{field.input_hint}</p>
                          )}
                        </div>

                        {field.field_type === "text" ? (
                          <Textarea
                            id={field.field_name}
                            value={value as string}
                            onChange={(e) => updateFormField(field.field_name, e.target.value)}
                            rows={2}
                          />
                        ) : field.field_type === "number" ? (
                          <Input
                            id={field.field_name}
                            type="number"
                            value={value as number}
                            onChange={(e) => updateFormField(field.field_name, Number(e.target.value))}
                          />
                        ) : field.field_type === "boolean" ? (
                          <div className="flex items-center gap-2">
                            <Checkbox
                              id={field.field_name}
                              checked={!!value}
                              onCheckedChange={(checked) => updateFormField(field.field_name, !!checked)}
                            />
                            <Label htmlFor={field.field_name}>{field.field_label}</Label>
                          </div>
                        ) : field.field_type === "select" && field.field_options ? (
                          <Select
                            value={value as string}
                            onValueChange={(v) => updateFormField(field.field_name, v)}
                          >
                            <SelectTrigger id={field.field_name}>
                              <SelectValue placeholder={`Seleccionar ${field.field_label.toLowerCase()}...`} />
                            </SelectTrigger>
                            <SelectContent>
                              {field.field_options.map((opt) => (
                                <SelectItem key={opt} value={opt}>
                                  {opt}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : field.field_type === "multiselect" && field.field_options ? (
                          <div className="space-y-1">
                            {field.field_options.map((opt) => (
                              <label key={opt} className="flex items-center gap-2 p-2 rounded border hover:bg-muted/50 cursor-pointer">
                                <Checkbox
                                  checked={Array.isArray(value) && value.includes(opt)}
                                  onCheckedChange={(checked) => {
                                    const arr = Array.isArray(value) ? [...value] : []
                                    if (checked) { arr.push(opt) } else { const idx = arr.indexOf(opt); if (idx >= 0) arr.splice(idx, 1) }
                                    updateFormField(field.field_name, arr)
                                  }}
                                />
                                <span className="text-sm">{opt}</span>
                              </label>
                            ))}
                          </div>
                        ) : field.field_type === "info" ? (
                          <p className="text-sm text-muted-foreground">{field.field_label}</p>
                        ) : field.field_type === "photo" ? (
                          <PhotoFieldInline fieldName={field.field_name} value={value} onChange={(v) => updateFormField(field.field_name, v)} />
                        ) : (
                          <Input
                            id={field.field_name}
                            value={value as string}
                            onChange={(e) => updateFormField(field.field_name, e.target.value)}
                          />
                        )}
                      </div>
                    )
                  })
                )}
              </div>
              <div className="flex justify-end pt-4 border-t">
                <Button onClick={handleSaveInspection} disabled={saving || formLoading}>
                  {saving ? "Guardando..." : "Guardar"}
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-6 py-4">
                <div className="space-y-3">
                  <Label className="flex items-center gap-2">
                    <QrCode className="h-4 w-4" />
                    Verificación de Presencia
                  </Label>

                  {qrValidated ? (
                    <Alert className="bg-emerald-500/10 border-emerald-500/50">
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      <AlertDescription className="ml-2 text-emerald-600">
                        Dispositivo verificado con QR
                        {validationResult?.data?.distanceMeters && (
                          <span className="block text-xs mt-1">
                            Distancia: {Math.round(validationResult.data.distanceMeters)}m
                          </span>
                        )}
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <div className="space-y-2">
                      <Alert className="bg-amber-500/10 border-amber-500/50">
                        <Lock className="h-4 w-4 text-amber-600" />
                        <AlertDescription className="ml-2 text-amber-600">
                          Escanea el código QR del dispositivo para desbloquear la inspección
                        </AlertDescription>
                      </Alert>
                      <Button onClick={() => setShowScanner(true)} className="w-full" variant="outline">
                        <QrCode className="h-4 w-4 mr-2" />
                        Escanear QR del Dispositivo
                      </Button>
                    </div>
                  )}
                </div>

                <div className={!qrValidated ? "opacity-50 pointer-events-none" : ""}>
                  <div className="space-y-3">
                    <Label>Condición del dispositivo</Label>
                    <RadioGroup value={condition} onValueChange={setCondition} className="grid grid-cols-2 gap-2">
                      <Label
                        htmlFor="good"
                        className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                          condition === "good" ? "border-emerald-500 bg-emerald-500/10" : "hover:bg-muted"
                        }`}
                      >
                        <RadioGroupItem value="good" id="good" />
                        <span>Bueno</span>
                      </Label>
                      <Label
                        htmlFor="damaged"
                        className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                          condition === "damaged" ? "border-amber-500 bg-amber-500/10" : "hover:bg-muted"
                        }`}
                      >
                        <RadioGroupItem value="damaged" id="damaged" />
                        <span>Dañado</span>
                      </Label>
                      <Label
                        htmlFor="needs_replacement"
                        className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                          condition === "needs_replacement" ? "border-red-500 bg-red-500/10" : "hover:bg-muted"
                        }`}
                      >
                        <RadioGroupItem value="needs_replacement" id="needs_replacement" />
                        <span>Reemplazar</span>
                      </Label>
                      <Label
                        htmlFor="missing"
                        className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                          condition === "missing" ? "border-gray-500 bg-gray-500/10" : "hover:bg-muted"
                        }`}
                      >
                        <RadioGroupItem value="missing" id="missing" />
                        <span>Faltante</span>
                      </Label>
                    </RadioGroup>
                  </div>

                  <div className="space-y-3 mt-6">
                    <div className="flex items-center justify-between">
                      <Label>Nivel de Actividad</Label>
                      <span className="text-sm font-medium">{activityLevel[0]}/5</span>
                    </div>
                    <Slider value={activityLevel} onValueChange={setActivityLevel} max={5} step={1} className="w-full" />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Sin actividad</span>
                      <span>Alta actividad</span>
                    </div>
                  </div>

                  {selectedDevice?.device_type.toLowerCase().includes("cebo") && (
                    <>
                      <div className="flex items-center justify-between p-3 rounded-lg border mt-6">
                        <div>
                          <Label>Cebo Reemplazado</Label>
                          <p className="text-xs text-muted-foreground">¿Se reemplazó el cebo?</p>
                        </div>
                        <Switch checked={baitReplaced} onCheckedChange={setBaitReplaced} />
                      </div>
                      <div className="space-y-3 mt-6">
                        <div className="flex items-center justify-between">
                          <Label>Consumo del Cebo</Label>
                          <span className="text-sm font-medium">{baitConsumed[0]}%</span>
                        </div>
                        <Slider value={baitConsumed} onValueChange={setBaitConsumed} max={100} step={5} className="w-full" />
                      </div>
                    </>
                  )}

                  <div className="space-y-2 mt-6">
                    <Label htmlFor="findings">Hallazgos</Label>
                    <Textarea
                      id="findings"
                      placeholder="Describa lo encontrado..."
                      value={findings}
                      onChange={(e) => setFindings(e.target.value)}
                      rows={2}
                    />
                  </div>

                  <div className="space-y-2 mt-6">
                    <Label htmlFor="actions">Acciones Realizadas</Label>
                    <Textarea
                      id="actions"
                      placeholder="Describa las acciones tomadas..."
                      value={actionsTaken}
                      onChange={(e) => setActionsTaken(e.target.value)}
                      rows={2}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-between pt-4 border-t">
                <Button variant="outline" onClick={handleSkipDevice} disabled={saving}>
                  Omitir
                </Button>
                <Button onClick={handleSaveInspection} disabled={saving || !condition || !qrValidated}>
                  {saving ? "Guardando..." : "Guardar Inspección"}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* QR Scanner Modal */}
      {showScanner && (
        <QRScanner
          onScan={handleQRScan}
          onClose={() => setShowScanner(false)}
          expectedCode={selectedDevice?.qr_code}
          isValidating={qrValidating}
          validationResult={validationResult}
        />
      )}

      {/* Device Registration Dialog */}
      <Dialog open={showRegisterDialog} onOpenChange={setShowRegisterDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base">Agregar dispositivo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-sm">Tipo de dispositivo *</Label>
              <Input placeholder="Ej: Trampa de cebo, Tubo cebero..." value={newDeviceType} onChange={(e) => setNewDeviceType(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-sm">Zona</Label>
                <Input placeholder="Ej: Cocina, Bodega..." value={newDeviceZone} onChange={(e) => setNewDeviceZone(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label className="text-sm">Cantidad</Label>
                <Input type="number" min="1" value={newDeviceQuantity} onChange={(e) => setNewDeviceQuantity(e.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-sm">Notas (opcional)</Label>
              <Input placeholder="Observaciones..." value={newDeviceNotes} onChange={(e) => setNewDeviceNotes(e.target.value)} />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" onClick={() => setShowRegisterDialog(false)}>Cancelar</Button>
              <Button onClick={handleRegisterDevice} disabled={registering}
                className="bg-[#1a1a2e] dark:bg-[#e2e8f0] dark:text-[#1a1a2e] text-white">
                {registering ? <><Loader2 className="h-4 w-4 animate-spin" /> Registrando...</> : "Registrar"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
