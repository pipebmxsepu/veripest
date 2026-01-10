"use client"

import type React from "react"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { addTechnicianCertification } from "@/actions/technicians"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

interface AddCertificationDialogProps {
  technicianId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
}

export function AddCertificationDialog({ technicianId, open, onOpenChange, children }: AddCertificationDialogProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    issuer: "",
    issue_date: "",
    expiry_date: "",
    certificate_number: "",
    file_url: "",
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const result = await addTechnicianCertification({
      technician_id: technicianId,
      name: formData.name,
      issuer: formData.issuer,
      issue_date: formData.issue_date,
      expiry_date: formData.expiry_date || undefined,
      certificate_number: formData.certificate_number || undefined,
      file_url: formData.file_url || undefined,
    })

    setLoading(false)

    if (result.success) {
      toast.success("Certificación agregada")
      onOpenChange(false)
      setFormData({ name: "", issuer: "", issue_date: "", expiry_date: "", certificate_number: "", file_url: "" })
      router.refresh()
    } else {
      toast.error(result.error || "Error al agregar certificación")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Agregar Certificación</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Nombre de la Certificación</Label>
            <Input
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Ej: Certificación en Control de Plagas"
            />
          </div>

          <div>
            <Label>Emisor</Label>
            <Input
              required
              value={formData.issuer}
              onChange={(e) => setFormData({ ...formData, issuer: e.target.value })}
              placeholder="Ej: ISP - Instituto de Salud Pública"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Fecha de Emisión</Label>
              <Input
                required
                type="date"
                value={formData.issue_date}
                onChange={(e) => setFormData({ ...formData, issue_date: e.target.value })}
              />
            </div>

            <div>
              <Label>Fecha de Vencimiento (opcional)</Label>
              <Input
                type="date"
                value={formData.expiry_date}
                onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })}
              />
            </div>
          </div>

          <div>
            <Label>Número de Certificado (opcional)</Label>
            <Input
              value={formData.certificate_number}
              onChange={(e) => setFormData({ ...formData, certificate_number: e.target.value })}
              placeholder="Ej: CERT-2024-001"
            />
          </div>

          <div>
            <Label>URL del Archivo (opcional)</Label>
            <Input
              type="url"
              value={formData.file_url}
              onChange={(e) => setFormData({ ...formData, file_url: e.target.value })}
              placeholder="https://..."
            />
          </div>

          <div className="flex gap-2 justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Guardando..." : "Guardar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
