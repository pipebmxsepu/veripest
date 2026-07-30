"use client"

import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { FileCheck, Loader2 } from "lucide-react"
import { createPermissionRequest } from "@/actions/permissions"
import type { PermissionType } from "@/types/attendance"

export function PermissionRequestDialog() {
  const [open, setOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [type, setType] = useState<PermissionType>("half_day")
  const [permissionDate, setPermissionDate] = useState("")
  const [startTime, setStartTime] = useState("08:00")
  const [endTime, setEndTime] = useState("12:00")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [reason, setReason] = useState("")

  const handleSubmit = async () => {
    if (!reason.trim()) {
      toast.error("Ingresa el motivo del permiso")
      return
    }

    if (type === "half_day" && !permissionDate) {
      toast.error("Selecciona la fecha")
      return
    }

    if (type === "full_day" && !permissionDate) {
      toast.error("Selecciona la fecha")
      return
    }

    if (type === "vacation" && (!startDate || !endDate)) {
      toast.error("Selecciona las fechas de inicio y término")
      return
    }

    setIsLoading(true)

    const result = await createPermissionRequest({
      permission_type: type,
      permission_date: type !== "vacation" ? permissionDate : undefined,
      start_time: type === "half_day" ? startTime : undefined,
      end_time: type === "half_day" ? endTime : undefined,
      start_date: type === "vacation" ? startDate : type === "full_day" ? permissionDate : undefined,
      end_date: type === "vacation" ? endDate : undefined,
      reason: reason.trim(),
    })

    setIsLoading(false)

    if (result.success) {
      toast.success("Solicitud enviada correctamente")
      setOpen(false)
      resetForm()
    } else {
      toast.error(result.error || "Error al enviar solicitud")
    }
  }

  const resetForm = () => {
    setType("half_day")
    setPermissionDate("")
    setStartTime("08:00")
    setEndTime("12:00")
    setStartDate("")
    setEndDate("")
    setReason("")
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm() }}>
      <DialogTrigger asChild>
        <Button variant="outline" className="rounded-xl gap-2">
          <FileCheck className="h-4 w-4" />
          Solicitar Permiso
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileCheck className="h-5 w-5" />
            Solicitud de Permiso
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label>Tipo de permiso</Label>
            <Select value={type} onValueChange={(v) => setType(v as PermissionType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="half_day">Medio día</SelectItem>
                <SelectItem value="full_day">Día completo</SelectItem>
                <SelectItem value="vacation">Vacaciones</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {type === "half_day" && (
            <>
              <div className="space-y-2">
                <Label>Fecha</Label>
                <Input
                  type="date"
                  value={permissionDate}
                  onChange={(e) => setPermissionDate(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Hora inicio</Label>
                  <Input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Hora término</Label>
                  <Input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </div>
              </div>
            </>
          )}

          {type === "full_day" && (
            <div className="space-y-2">
              <Label>Fecha</Label>
              <Input
                type="date"
                value={permissionDate}
                onChange={(e) => setPermissionDate(e.target.value)}
              />
            </div>
          )}

          {type === "vacation" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Fecha inicio</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Fecha término</Label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label>Motivo</Label>
            <Textarea
              placeholder="Describe el motivo de tu solicitud..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
            />
          </div>

          <Button
            onClick={handleSubmit}
            disabled={isLoading}
            className="w-full rounded-xl"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : null}
            Enviar Solicitud
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
