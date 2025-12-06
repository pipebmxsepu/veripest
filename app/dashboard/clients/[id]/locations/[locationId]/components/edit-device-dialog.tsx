"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { updateDevice, getLocationZones } from "@/actions/devices"
import { toast } from "sonner"
import { Loader2, Plus } from "lucide-react"

interface EditDeviceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  device: any
  deviceTypes: any[]
  locationId: string
}

export function EditDeviceDialog({ open, onOpenChange, device, deviceTypes, locationId }: EditDeviceDialogProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [zones, setZones] = useState<any[]>([])
  const [loadingZones, setLoadingZones] = useState(true)
  const [showCustomZone, setShowCustomZone] = useState(false)
  const [customZone, setCustomZone] = useState("")
  const [selectedZoneId, setSelectedZoneId] = useState("")
  const [formData, setFormData] = useState({
    device_type_id: device.device_type_id || "",
    device_number: device.device_number || "",
    device_name: device.device_name || "",
    location_detail: device.location_detail || "",
    floor_level: device.floor_level || "",
    zone: device.zone || "",
    is_active: device.is_active ?? true,
    installation_date: device.installation_date || "",
    notes: device.notes || "",
  })

  useEffect(() => {
    if (open) {
      loadZones()
      if (device.zone_id) {
        setSelectedZoneId(device.zone_id)
      }
    }
  }, [open, locationId, device])

  const loadZones = async () => {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      const updateData: any = { ...formData }

      if (showCustomZone && customZone) {
        updateData.zone = customZone
      } else if (selectedZoneId) {
        const selectedZone = zones.find((z) => z.id === selectedZoneId)
        if (selectedZone) {
          updateData.zone_id = selectedZone.id
          updateData.zone = selectedZone.name
        }
      }

      const result = await updateDevice(device.id, updateData)

      if (result.success) {
        toast.success("Dispositivo actualizado correctamente")
        onOpenChange(false)
        router.refresh()
      } else {
        toast.error(result.error || "Error al actualizar el dispositivo")
      }
    } catch (error) {
      console.error("Error updating device:", error)
      toast.error("Error al actualizar el dispositivo")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Dispositivo</DialogTitle>
          <DialogDescription>Modifica los detalles del dispositivo instalado en esta sede</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="device_type_id">Tipo de Dispositivo *</Label>
              <Select
                value={formData.device_type_id}
                onValueChange={(value) => setFormData({ ...formData, device_type_id: value })}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar tipo" />
                </SelectTrigger>
                <SelectContent>
                  {deviceTypes.map((type) => (
                    <SelectItem key={type.id} value={type.id}>
                      {type.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="device_number">Código del Dispositivo *</Label>
              <Input
                id="device_number"
                value={formData.device_number}
                onChange={(e) => setFormData({ ...formData, device_number: e.target.value })}
                placeholder="Ej: 001"
                required
              />
              <p className="text-xs text-muted-foreground">Formato CRB: 001, 002, 003...</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="device_name">Nombre del Dispositivo</Label>
            <Input
              id="device_name"
              value={formData.device_name}
              onChange={(e) => setFormData({ ...formData, device_name: e.target.value })}
              placeholder="Ej: Estación de cebo principal"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="location_detail">Ubicación Específica *</Label>
            <Textarea
              id="location_detail"
              value={formData.location_detail}
              onChange={(e) => setFormData({ ...formData, location_detail: e.target.value })}
              placeholder="Ej: Esquina noreste del almacén, junto a la puerta de carga"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="floor_level">Piso/Nivel</Label>
              <Input
                id="floor_level"
                value={formData.floor_level}
                onChange={(e) => setFormData({ ...formData, floor_level: e.target.value })}
                placeholder="Ej: Piso 1, Subterráneo"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="zone">Zona</Label>
              {loadingZones ? (
                <div className="flex items-center justify-center h-9 border rounded-md">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              ) : showCustomZone ? (
                <div className="flex gap-2">
                  <Input
                    id="zone"
                    value={customZone}
                    onChange={(e) => setCustomZone(e.target.value)}
                    placeholder="Nombre de la zona personalizada"
                  />
                  <Button type="button" variant="outline" size="sm" onClick={() => setShowCustomZone(false)}>
                    Cancelar
                  </Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Select value={selectedZoneId} onValueChange={setSelectedZoneId}>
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
                    size="sm"
                    onClick={() => setShowCustomZone(true)}
                    title="Agregar zona personalizada"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="installation_date">Fecha de Instalación</Label>
            <Input
              id="installation_date"
              type="date"
              value={formData.installation_date}
              onChange={(e) => setFormData({ ...formData, installation_date: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notas Adicionales</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Observaciones, instrucciones especiales, etc."
              rows={3}
            />
          </div>

          <div className="flex items-center space-x-2">
            <Switch
              id="is_active"
              checked={formData.is_active}
              onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
            />
            <Label htmlFor="is_active">Dispositivo activo</Label>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar Cambios
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
