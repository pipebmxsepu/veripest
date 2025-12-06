"use client"

import type React from "react"
import { useState, useEffect } from "react"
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { getLocationZones, bulkUpdateDevices } from "@/actions/devices"
import { toast } from "sonner"
import { Loader2, Plus } from "lucide-react"

interface BulkEditDeviceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  deviceIds: string[]
  locationId: string
  onSuccess?: () => void
}

export function BulkEditDeviceDialog({
  open,
  onOpenChange,
  deviceIds,
  locationId,
  onSuccess,
}: BulkEditDeviceDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [zones, setZones] = useState<any[]>([])
  const [loadingZones, setLoadingZones] = useState(true)
  const [showCustomZone, setShowCustomZone] = useState(false)
  const [customZone, setCustomZone] = useState("")
  const [selectedZoneId, setSelectedZoneId] = useState("")
  const [floorLevel, setFloorLevel] = useState("")

  useEffect(() => {
    if (open) {
      loadZones()
    }
  }, [open, locationId])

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
      const updates: any = {}

      if (showCustomZone && customZone) {
        updates.zone = customZone
      } else if (selectedZoneId) {
        const selectedZone = zones.find((z) => z.id === selectedZoneId)
        if (selectedZone) {
          updates.zone_id = selectedZone.id
          updates.zone = selectedZone.name
        }
      }

      if (floorLevel) {
        updates.floor_level = floorLevel
      }

      if (Object.keys(updates).length === 0) {
        toast.error("Debes seleccionar al menos un campo para actualizar")
        setIsLoading(false)
        return
      }

      await bulkUpdateDevices(deviceIds, updates)
      toast.success(`${deviceIds.length} dispositivo(s) actualizado(s) correctamente`)
      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      console.error("Error updating devices:", error)
      toast.error("Error al actualizar los dispositivos")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Editar Dispositivos Seleccionados</DialogTitle>
          <DialogDescription>Actualizar {deviceIds.length} dispositivo(s) con los siguientes valores</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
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

          <div className="space-y-2">
            <Label htmlFor="floor_level">Piso/Nivel (opcional)</Label>
            <Input
              id="floor_level"
              value={floorLevel}
              onChange={(e) => setFloorLevel(e.target.value)}
              placeholder="Ej: Piso 1, Subterráneo"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Actualizar Dispositivos
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
