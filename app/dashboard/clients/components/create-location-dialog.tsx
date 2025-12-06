"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import { Plus } from "lucide-react"
import { createClientLocation } from "@/actions/client-locations"
import { CHILE_REGIONS } from "@/lib/data/chile-regions"
import { useRouter } from "next/navigation"
import { useToast } from "@/hooks/use-toast"

interface CreateLocationDialogProps {
  clientId: string
  clientEmail?: string
  clientContactName?: string
  clientContactPhone?: string
}

const SERVICE_CATEGORIES = [
  { id: "desratizacion", label: "Desratización", description: "Control y eliminación de roedores" },
  { id: "desinsectacion", label: "Desinsectación", description: "Control de insectos y plagas" },
  { id: "higienizado", label: "Higienizado", description: "Limpieza y desinfección" },
  { id: "sanitizado", label: "Sanitizado", description: "Sanitización profunda" },
]

export function CreateLocationDialog({
  clientId,
  clientEmail,
  clientContactName,
  clientContactPhone,
}: CreateLocationDialogProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [selectedRegion, setSelectedRegion] = useState("")
  const [selectedServices, setSelectedServices] = useState<string[]>([])
  const [useClientContactInfo, setUseClientContactInfo] = useState(false)

  const selectedRegionData = CHILE_REGIONS.find((r) => r.name === selectedRegion)
  const hasClientContactInfo = !!(clientContactName || clientContactPhone || clientEmail)

  const toggleService = (serviceId: string) => {
    setSelectedServices((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId],
    )
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)

    const formData = new FormData(e.currentTarget)

    const locationData = {
      client_id: clientId,
      location_name: formData.get("location_name") as string,
      location_code: formData.get("location_code") as string,
      address: formData.get("address") as string,
      city: formData.get("city") as string,
      region: selectedRegion,
      contact_person:
        useClientContactInfo && clientContactName ? clientContactName : (formData.get("contact_person") as string),
      contact_phone:
        useClientContactInfo && clientContactPhone ? clientContactPhone : (formData.get("contact_phone") as string),
      contact_email: useClientContactInfo && clientEmail ? clientEmail : (formData.get("contact_email") as string),
      access_instructions: formData.get("access_instructions") as string,
      access_schedule: formData.get("access_schedule") as string,
      requires_appointment: formData.get("requires_appointment") === "on",
      special_instructions: formData.get("special_instructions") as string,
      is_active: true,
      services: selectedServices,
    }

    const result = await createClientLocation(locationData)

    if (result.success) {
      toast({
        title: "Sede creada correctamente",
        description: "La nueva sede ha sido agregada exitosamente.",
      })
      setOpen(false)
      setSelectedServices([])
      setSelectedRegion("")
      setUseClientContactInfo(false)
      router.refresh()
    } else {
      toast({
        title: "Error al crear la sede",
        description: result.error,
        variant: "destructive",
      })
    }

    setLoading(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Nueva Sede
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Crear Nueva Sede</DialogTitle>
          <DialogDescription>Agrega una nueva sede para este cliente</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Información Básica */}
          <div className="space-y-4">
            <h3 className="font-semibold">Información Básica</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="location_name">
                  Nombre de la Sede <span className="text-red-500">*</span>
                </Label>
                <Input id="location_name" name="location_name" required placeholder="Ej: Bodega Central" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="location_code">Código de Sede</Label>
                <Input id="location_code" name="location_code" placeholder="Ej: BOD-001" />
              </div>
            </div>
          </div>

          {/* Servicios a Realizar */}
          <div className="space-y-4">
            <h3 className="font-semibold">Servicios a Realizar</h3>
            <p className="text-sm text-muted-foreground">Selecciona los servicios que se realizarán en esta sede</p>
            <div className="grid gap-3 md:grid-cols-2">
              {SERVICE_CATEGORIES.map((category) => (
                <div
                  key={category.id}
                  className="flex items-start space-x-3 rounded-lg border p-4 hover:bg-accent transition-colors"
                >
                  <Checkbox
                    id={category.id}
                    checked={selectedServices.includes(category.id)}
                    onCheckedChange={() => toggleService(category.id)}
                  />
                  <div className="flex-1">
                    <Label htmlFor={category.id} className="font-medium cursor-pointer">
                      {category.label}
                    </Label>
                    <p className="text-sm text-muted-foreground">{category.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Ubicación */}
          <div className="space-y-4">
            <h3 className="font-semibold">Ubicación</h3>
            <div className="space-y-2">
              <Label htmlFor="address">
                Dirección <span className="text-red-500">*</span>
              </Label>
              <Input id="address" name="address" required placeholder="Calle, número, depto/oficina" />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="region">
                  Región <span className="text-red-500">*</span>
                </Label>
                <Select value={selectedRegion} onValueChange={setSelectedRegion} required>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar región" />
                  </SelectTrigger>
                  <SelectContent>
                    {CHILE_REGIONS.map((region) => (
                      <SelectItem key={region.code} value={region.name}>
                        {region.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="city">
                  Ciudad/Comuna <span className="text-red-500">*</span>
                </Label>
                <Select name="city" disabled={!selectedRegion} required>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar ciudad" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectedRegionData?.comunas.map((comuna) => (
                      <SelectItem key={comuna.code} value={comuna.name}>
                        {comuna.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Contacto */}
          <div className="space-y-4">
            <h3 className="font-semibold">Contacto en Sede</h3>
            {hasClientContactInfo && (
              <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg border">
                <div className="space-y-0.5">
                  <Label htmlFor="use_client_contact_info" className="text-base font-medium cursor-pointer">
                    Usar mismo contacto del cliente
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Autocompletar nombre, teléfono y correo con los datos del cliente
                  </p>
                </div>
                <Switch
                  id="use_client_contact_info"
                  checked={useClientContactInfo}
                  onCheckedChange={setUseClientContactInfo}
                />
              </div>
            )}
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="contact_person">Persona de Contacto</Label>
                <Input
                  id="contact_person"
                  name="contact_person"
                  placeholder="Nombre completo"
                  value={useClientContactInfo && clientContactName ? clientContactName : undefined}
                  disabled={useClientContactInfo && !!clientContactName}
                  className="transition-all"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contact_phone">Teléfono</Label>
                <Input
                  id="contact_phone"
                  name="contact_phone"
                  placeholder="+56 9 1234 5678"
                  value={useClientContactInfo && clientContactPhone ? clientContactPhone : undefined}
                  disabled={useClientContactInfo && !!clientContactPhone}
                  className="transition-all"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contact_email">Email</Label>
                <Input
                  id="contact_email"
                  name="contact_email"
                  type="email"
                  placeholder="contacto@empresa.cl"
                  value={useClientContactInfo && clientEmail ? clientEmail : undefined}
                  disabled={useClientContactInfo && !!clientEmail}
                  className="transition-all"
                />
              </div>
            </div>
          </div>

          {/* Acceso */}
          <div className="space-y-4">
            <h3 className="font-semibold">Información de Acceso</h3>
            <div className="space-y-2">
              <Label htmlFor="access_instructions">Instrucciones de Acceso</Label>
              <Textarea
                id="access_instructions"
                name="access_instructions"
                placeholder="Ej: Tocar timbre, pedir autorización en portería..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="access_schedule">Horario de Acceso</Label>
              <Input id="access_schedule" name="access_schedule" placeholder="Ej: Lunes a Viernes 8:00 - 18:00" />
            </div>
            <div className="flex items-center space-x-2">
              <Switch id="requires_appointment" name="requires_appointment" />
              <Label htmlFor="requires_appointment">Requiere cita previa</Label>
            </div>
          </div>

          {/* Instrucciones Especiales */}
          <div className="space-y-2">
            <Label htmlFor="special_instructions">Instrucciones Especiales</Label>
            <Textarea
              id="special_instructions"
              name="special_instructions"
              placeholder="Cualquier información adicional importante..."
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Creando..." : "Crear Sede"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
