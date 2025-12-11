"use client"

import { useState, useEffect } from "react"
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
import { CheckCircle2, Circle, AlertTriangle, Search, Filter, ChevronRight, X } from "lucide-react"
import { getDevicesForInspection, updateDeviceInspection, skipDeviceInspection } from "@/actions/service-execution"
import type { DeviceInspection } from "@/types/service-execution"
import { toast } from "sonner"

interface DeviceInspectionStepProps {
  locationId: string
  executionId: string
  onComplete: () => void
}

export function DeviceInspectionStep({ locationId, executionId, onComplete }: DeviceInspectionStepProps) {
  const [devices, setDevices] = useState<DeviceInspection[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDevice, setSelectedDevice] = useState<DeviceInspection | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [filterZone, setFilterZone] = useState<string>("all")
  const [filterStatus, setFilterStatus] = useState<string>("all")
  const [saving, setSaving] = useState(false)

  // Inspection form state
  const [condition, setCondition] = useState<string>("")
  const [activityLevel, setActivityLevel] = useState<number[]>([0])
  const [findings, setFindings] = useState("")
  const [actionsTaken, setActionsTaken] = useState("")
  const [baitReplaced, setBaitReplaced] = useState(false)
  const [baitConsumed, setBaitConsumed] = useState<number[]>([0])

  useEffect(() => {
    loadDevices()
  }, [locationId, executionId])

  const loadDevices = async () => {
    setLoading(true)
    const result = await getDevicesForInspection(locationId, executionId)
    if (result.success && result.data) {
      setDevices(result.data)
    }
    setLoading(false)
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
    inspected: devices.filter((d) => d.status === "inspected").length,
    skipped: devices.filter((d) => d.status === "skipped").length,
    pending: devices.filter((d) => d.status === "pending").length,
  }

  const handleOpenInspection = (device: DeviceInspection) => {
    setSelectedDevice(device)
    setCondition(device.condition || "")
    setActivityLevel([device.activity_level || 0])
    setFindings(device.findings || "")
    setActionsTaken(device.actions_taken || "")
    setBaitReplaced(device.bait_replaced || false)
    setBaitConsumed([device.bait_consumed_percentage || 0])
    setDialogOpen(true)
  }

  const handleSaveInspection = async () => {
    if (!selectedDevice) return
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

  if (devices.length === 0) {
    return (
      <div className="text-center py-12">
        <AlertTriangle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
        <h3 className="text-lg font-medium mb-2">Sin dispositivos</h3>
        <p className="text-muted-foreground mb-6">
          Esta ubicación no tiene dispositivos registrados para inspeccionar.
        </p>
        <Button onClick={onComplete}>Continuar sin inspección</Button>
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

      {/* Search and Filters */}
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

      {/* Devices List */}
      <div className="space-y-2 max-h-[400px] overflow-y-auto">
        {filteredDevices.map((device) => (
          <Card
            key={device.id}
            className={`cursor-pointer transition-colors hover:bg-muted/50 ${
              device.status === "inspected"
                ? "border-emerald-500/50"
                : device.status === "skipped"
                  ? "border-gray-500/50 opacity-60"
                  : ""
            }`}
            onClick={() => handleOpenInspection(device)}
          >
            <CardContent className="p-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {device.status === "inspected" ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                ) : device.status === "skipped" ? (
                  <X className="h-5 w-5 text-gray-500" />
                ) : (
                  <Circle className="h-5 w-5 text-muted-foreground" />
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">#{device.device_number}</span>
                    <Badge variant="outline" className="text-xs">
                      {device.device_type}
                    </Badge>
                  </div>
                  {device.zone_name && <p className="text-xs text-muted-foreground">{device.zone_name}</p>}
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        ))}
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
              Inspeccionar Dispositivo #{selectedDevice?.device_number}
              <Badge variant="outline">{selectedDevice?.device_type}</Badge>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Condition */}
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

            {/* Activity Level */}
            <div className="space-y-3">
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

            {/* Bait Station Fields */}
            {selectedDevice?.device_type.toLowerCase().includes("cebo") && (
              <>
                <div className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <Label>Cebo Reemplazado</Label>
                    <p className="text-xs text-muted-foreground">¿Se reemplazó el cebo?</p>
                  </div>
                  <Switch checked={baitReplaced} onCheckedChange={setBaitReplaced} />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Consumo del Cebo</Label>
                    <span className="text-sm font-medium">{baitConsumed[0]}%</span>
                  </div>
                  <Slider value={baitConsumed} onValueChange={setBaitConsumed} max={100} step={5} className="w-full" />
                </div>
              </>
            )}

            {/* Findings */}
            <div className="space-y-2">
              <Label htmlFor="findings">Hallazgos</Label>
              <Textarea
                id="findings"
                placeholder="Describa lo encontrado..."
                value={findings}
                onChange={(e) => setFindings(e.target.value)}
                rows={2}
              />
            </div>

            {/* Actions Taken */}
            <div className="space-y-2">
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

          <div className="flex justify-between pt-4 border-t">
            <Button variant="outline" onClick={handleSkipDevice} disabled={saving}>
              Omitir
            </Button>
            <Button onClick={handleSaveInspection} disabled={saving || !condition}>
              {saving ? "Guardando..." : "Guardar Inspección"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
