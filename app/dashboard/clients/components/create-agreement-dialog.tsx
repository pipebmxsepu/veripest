"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus, Trash2 } from "lucide-react"
import { createServiceAgreement, type ServiceAgreement } from "@/actions/service-agreements"
import { toast } from "sonner"

interface CreateAgreementDialogProps {
  clientId: string
  onCreated?: () => void
}

const SERVICE_OPTIONS = [
  { value: "desratizacion", label: "Desratización" },
  { value: "desinsectacion", label: "Desinsectación" },
  { value: "higienizado", label: "Higienizado" },
  { value: "sanitizacion", label: "Sanitización" },
]

const FREQUENCY_OPTIONS = [
  { value: "Semanal", label: "Semanal" },
  { value: "Quincenal", label: "Quincenal" },
  { value: "Mensual", label: "Mensual" },
  { value: "Bimestral", label: "Bimestral" },
  { value: "Trimestral", label: "Trimestral" },
  { value: "Semestral", label: "Semestral" },
  { value: "Anual", label: "Anual" },
]

export function CreateAgreementDialog({ clientId, onCreated }: CreateAgreementDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [agreementName, setAgreementName] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [servicesIncluded, setServicesIncluded] = useState<string[]>([])
  const [frequency, setFrequency] = useState("")
  const [monthlyValue, setMonthlyValue] = useState("")
  const [notes, setNotes] = useState("")

  const toggleService = (value: string) => {
    setServicesIncluded((prev) =>
      prev.includes(value) ? prev.filter((s) => s !== value) : [...prev, value],
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!agreementName || !startDate || servicesIncluded.length === 0) return

    setLoading(true)
    const result = await createServiceAgreement({
      client_id: clientId,
      agreement_name: agreementName,
      start_date: startDate,
      end_date: endDate || undefined,
      services_included: servicesIncluded,
      frequency_description: frequency || undefined,
      monthly_value: Number(monthlyValue) || 0,
      is_active: true,
    })
    setLoading(false)

    if (result.success) {
      toast({ title: "Acuerdo creado", description: "El acuerdo de servicio se creó correctamente" })
      setOpen(false)
      resetForm()
      onCreated?.()
    } else {
      toast({ title: "Error", description: result.error, variant: "destructive" })
    }
  }

  function resetForm() {
    setAgreementName("")
    setStartDate("")
    setEndDate("")
    setServicesIncluded([])
    setFrequency("")
    setMonthlyValue("")
    setNotes("")
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button onClick={() => setOpen(true)} size="sm">
        <Plus className="h-4 w-4 mr-1" />
        Nuevo Acuerdo
      </Button>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Crear Acuerdo de Servicio</DialogTitle>
          <DialogDescription>Define los términos del acuerdo con el cliente</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Nombre del Acuerdo *</Label>
            <Input value={agreementName} onChange={(e) => setAgreementName(e.target.value)} required placeholder="Ej: Contrato Anual Desratización" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Fecha Inicio *</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label>Fecha Fin</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Servicios Incluidos *</Label>
            <div className="flex flex-wrap gap-2">
              {SERVICE_OPTIONS.map((svc) => (
                <Button
                  key={svc.value}
                  type="button"
                  variant={servicesIncluded.includes(svc.value) ? "default" : "outline"}
                  size="sm"
                  onClick={() => toggleService(svc.value)}
                >
                  {svc.label}
                </Button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Frecuencia</Label>
              <Select value={frequency} onValueChange={setFrequency}>
                <SelectTrigger><SelectValue placeholder="Seleccionar" /></SelectTrigger>
                <SelectContent>
                  {FREQUENCY_OPTIONS.map((f) => (
                    <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Valor Mensual ($)</Label>
              <Input type="number" value={monthlyValue} onChange={(e) => setMonthlyValue(e.target.value)} placeholder="0" />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={loading || !agreementName || !startDate || servicesIncluded.length === 0}>
              {loading ? "Creando..." : "Crear Acuerdo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
