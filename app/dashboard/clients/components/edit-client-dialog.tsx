"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { updateClient, type Client } from "@/actions/clients"
import { useToast } from "@/hooks/use-toast"
import { Loader2, Pencil } from "lucide-react"
import { useRouter } from "next/navigation"

interface EditClientDialogProps {
  client: Client
  children?: React.ReactNode
}

export function EditClientDialog({ client, children }: EditClientDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [clientTypes, setClientTypes] = useState<Array<{ id: string; type_name: string }>>([])
  const { toast } = useToast()
  const router = useRouter()

  const [formData, setFormData] = useState({
    client_name: client.client_name || "",
    fantasy_name: client.fantasy_name || "",
    client_rut: client.client_rut || "",
    client_type: client.client_type || "",
    requester_name: client.requester_name || "",
    requester_email: client.requester_email || "",
    contact_phone: client.contact_phone || "",
    service_frequency: client.service_frequency || "monthly",
  })

  useEffect(() => {
    if (open) {
      loadClientTypes()
      setFormData({
        client_name: client.client_name || "",
        fantasy_name: client.fantasy_name || "",
        client_rut: client.client_rut || "",
        client_type: client.client_type || "",
        requester_name: client.requester_name || "",
        requester_email: client.requester_email || "",
        contact_phone: client.contact_phone || "",
        service_frequency: client.service_frequency || "monthly",
      })
    }
  }, [open, client])

  const loadClientTypes = async () => {
    try {
      const response = await fetch("/api/client-types")
      if (response.ok) {
        const types = await response.json()
        setClientTypes(types)
      }
    } catch (error) {
      console.error("Error loading client types:", error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const result = await updateClient(client.id, formData)

      if (result.success) {
        toast({
          title: "Cliente actualizado",
          description: "La información del cliente se actualizó correctamente",
        })
        setOpen(false)
        router.refresh()
      } else {
        toast({
          title: "Error",
          description: result.error || "No se pudo actualizar el cliente",
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Ocurrió un error al actualizar el cliente",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button variant="outline" size="sm">
            <Pencil className="h-4 w-4 mr-2" />
            Editar
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Cliente</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="client_name">
                Razón Social <span className="text-destructive">*</span>
              </Label>
              <Input
                id="client_name"
                value={formData.client_name}
                onChange={(e) => setFormData({ ...formData, client_name: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fantasy_name">Nombre de Fantasía</Label>
              <Input
                id="fantasy_name"
                value={formData.fantasy_name}
                onChange={(e) => setFormData({ ...formData, fantasy_name: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="client_rut">
                RUT <span className="text-destructive">*</span>
              </Label>
              <Input
                id="client_rut"
                value={formData.client_rut}
                onChange={(e) => setFormData({ ...formData, client_rut: e.target.value })}
                placeholder="12.345.678-9"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="client_type">
                Tipo de Cliente <span className="text-destructive">*</span>
              </Label>
              <Select
                value={formData.client_type}
                onValueChange={(value) => setFormData({ ...formData, client_type: value })}
              >
                <SelectTrigger id="client_type">
                  <SelectValue placeholder="Seleccionar tipo" />
                </SelectTrigger>
                <SelectContent>
                  {clientTypes.map((type) => (
                    <SelectItem key={type.id} value={type.id}>
                      {type.type_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="service_frequency">Frecuencia de Servicio</Label>
              <Select
                value={formData.service_frequency}
                onValueChange={(value) => setFormData({ ...formData, service_frequency: value })}
              >
                <SelectTrigger id="service_frequency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly">Semanal</SelectItem>
                  <SelectItem value="biweekly">Quincenal</SelectItem>
                  <SelectItem value="monthly">Mensual</SelectItem>
                  <SelectItem value="bimonthly">Bimestral</SelectItem>
                  <SelectItem value="quarterly">Trimestral</SelectItem>
                  <SelectItem value="semiannual">Semestral</SelectItem>
                  <SelectItem value="annual">Anual</SelectItem>
                  <SelectItem value="on_demand">Bajo Demanda</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="border-t pt-4">
            <h3 className="font-semibold mb-4">Información de Contacto</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="requester_name">Nombre del Solicitante</Label>
                <Input
                  id="requester_name"
                  value={formData.requester_name}
                  onChange={(e) => setFormData({ ...formData, requester_name: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="contact_phone">Teléfono</Label>
                <Input
                  id="contact_phone"
                  type="tel"
                  value={formData.contact_phone}
                  onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                  placeholder="+56 9 1234 5678"
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="requester_email">Email</Label>
                <Input
                  id="requester_email"
                  type="email"
                  value={formData.requester_email}
                  onChange={(e) => setFormData({ ...formData, requester_email: e.target.value })}
                  placeholder="contacto@empresa.cl"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Guardar Cambios
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
