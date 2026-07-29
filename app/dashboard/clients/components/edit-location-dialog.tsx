"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import {
  updateClientLocation,
  updateLocationServices,
  getLocationServices,
  type ClientLocation,
} from "@/actions/client-locations"
import { useToast } from "@/hooks/use-toast"
import { Loader2, Pencil, MapPin } from "lucide-react"
import { useRouter } from "next/navigation"
import { CHILE_REGIONS } from "@/lib/data/chile-regions"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface EditLocationDialogProps {
  location: ClientLocation
  children?: React.ReactNode
}

const SERVICE_CATEGORIES = [
  { id: "desratizacion", label: "Desratización", description: "Control y eliminación de roedores" },
  { id: "desinsectacion", label: "Desinsectación", description: "Control de insectos y plagas" },
  { id: "higienizado", label: "Higienizado", description: "Limpieza y desinfección" },
  { id: "sanitizado", label: "Sanitizado", description: "Sanitización profunda" },
]

export function EditLocationDialog({ location, children }: EditLocationDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()
  const router = useRouter()

  const [selectedServices, setSelectedServices] = useState<string[]>([])
  const [geocoding, setGeocoding] = useState(false)

  const [formData, setFormData] = useState({
    location_name: location.location_name || "",
    location_code: location.location_code || "",
    address: location.address || "",
    city: location.city || "",
    region: location.region || "",
    latitude: location.latitude ?? undefined as number | undefined,
    longitude: location.longitude ?? undefined as number | undefined,
    contact_person: location.contact_person || "",
    contact_phone: location.contact_phone || "",
    contact_email: location.contact_email || "",
    access_instructions: location.access_instructions || "",
    access_schedule: location.access_schedule || "",
    requires_appointment: location.requires_appointment || false,
    special_instructions: location.special_instructions || "",
    flat_rate_per_visit: location.flat_rate_per_visit ?? 0,
    billing_currency: location.billing_currency || "CLP",
    billing_frequency: location.billing_frequency || "per_visit",
    payment_terms_days: location.payment_terms_days ?? 30,
  })

  useEffect(() => {
    if (open) {
      loadExistingServices()
    }
  }, [open])

  async function loadExistingServices() {
    const result = await getLocationServices(location.id)
    if (result.success && result.data) {
      const services = result.data.map((s: any) => s.service_category)
      setSelectedServices(services)
    }
  }

  const toggleService = (serviceId: string) => {
    setSelectedServices((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId],
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const result = await updateClientLocation(location.id, formData)

      if (result.success) {
        await updateLocationServices(location.id, selectedServices)

        toast({
          title: "Sede actualizada",
          description: "La información de la sede se actualizó correctamente",
        })
        setOpen(false)
        router.refresh()
      } else {
        toast({
          title: "Error",
          description: result.error || "No se pudo actualizar la sede",
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Ocurrió un error al actualizar la sede",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  async function handleGeocode() {
    if (!formData.address.trim()) {
      toast({ title: "Dirección requerida", description: "Ingresa la dirección para obtener coordenadas", variant: "destructive" })
      return
    }
    setGeocoding(true)
    try {
      const q = encodeURIComponent(`${formData.address}, ${formData.city}, ${formData.region}, Chile`)
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${q}&limit=1`, {
        headers: { "User-Agent": "Veripest/1.0" }
      })
      const data = await res.json()
      if (data?.[0]) {
        setFormData(prev => ({
          ...prev,
          latitude: Number.parseFloat(data[0].lat),
          longitude: Number.parseFloat(data[0].lon),
        }))
        toast({ title: "Coordenadas obtenidas", description: `Lat: ${data[0].lat}, Lng: ${data[0].lon}` })
      } else {
        toast({ title: "No se encontraron coordenadas", description: "Revisa la dirección e intenta de nuevo", variant: "destructive" })
      }
    } catch (_) {
      toast({ title: "Error de geocodificación", description: "No se pudo conectar con el servicio", variant: "destructive" })
    }
    setGeocoding(false)
  }

  const selectedRegionData = CHILE_REGIONS.find((r) => r.name === formData.region)
  const cities = selectedRegionData?.comunas || []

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
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Sede</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Información Básica */}
          <div className="space-y-4">
            <h3 className="font-semibold">Información Básica</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="location_name">
                  Nombre de la Sede <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="location_name"
                  value={formData.location_name}
                  onChange={(e) => setFormData({ ...formData, location_name: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="location_code">Código de Sede</Label>
                <Input
                  id="location_code"
                  value={formData.location_code}
                  onChange={(e) => setFormData({ ...formData, location_code: e.target.value })}
                  placeholder="Ej: SEDE-001"
                />
              </div>
            </div>
          </div>

          {/* Servicios a Realizar */}
          <div className="space-y-4 border-t pt-4">
            <h3 className="font-semibold">Servicios a Realizar</h3>
            <p className="text-sm text-muted-foreground">Selecciona los servicios que se realizarán en esta sede</p>
            <div className="grid gap-3 md:grid-cols-2">
              {SERVICE_CATEGORIES.map((category) => (
                <div
                  key={category.id}
                  className="flex items-start space-x-3 rounded-lg border p-4 hover:bg-accent transition-colors"
                >
                  <Checkbox
                    id={`edit-${category.id}`}
                    checked={selectedServices.includes(category.id)}
                    onCheckedChange={() => toggleService(category.id)}
                  />
                  <div className="flex-1">
                    <Label htmlFor={`edit-${category.id}`} className="font-medium cursor-pointer">
                      {category.label}
                    </Label>
                    <p className="text-sm text-muted-foreground">{category.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Información de Cobro */}
          <div className="space-y-4 border-t pt-4">
            <h3 className="font-semibold">Información de Cobro</h3>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="flat_rate_per_visit">Tarifa por Visita</Label>
                <Input
                  id="flat_rate_per_visit"
                  type="number"
                  step="1"
                  value={formData.flat_rate_per_visit || ""}
                  onChange={(e) => setFormData({ ...formData, flat_rate_per_visit: e.target.value ? Number(e.target.value) : 0 })}
                  placeholder="0"
                />
                <p className="text-xs text-muted-foreground">Precio que se asigna automáticamente al crear servicios</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="billing_currency">Moneda</Label>
                <Select value={formData.billing_currency} onValueChange={(v) => setFormData({ ...formData, billing_currency: v })}>
                  <SelectTrigger id="billing_currency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CLP">CLP (Pesos)</SelectItem>
                    <SelectItem value="UF">UF</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="billing_frequency">Frecuencia de Cobro</Label>
                <Select value={formData.billing_frequency} onValueChange={(v) => setFormData({ ...formData, billing_frequency: v })}>
                  <SelectTrigger id="billing_frequency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="per_visit">Por Visita</SelectItem>
                    <SelectItem value="monthly">Mensual</SelectItem>
                    <SelectItem value="quarterly">Trimestral</SelectItem>
                    <SelectItem value="yearly">Anual</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="payment_terms_days">Plazo de Pago (días)</Label>
                <Input
                  id="payment_terms_days"
                  type="number"
                  min="0"
                  value={formData.payment_terms_days}
                  onChange={(e) => setFormData({ ...formData, payment_terms_days: Number(e.target.value) || 30 })}
                />
              </div>
            </div>
          </div>

          {/* Ubicación */}
          <div className="space-y-4 border-t pt-4">
            <h3 className="font-semibold">Ubicación</h3>
            <div className="space-y-2">
              <Label htmlFor="address">
                Dirección <span className="text-destructive">*</span>
              </Label>
              <Input
                id="address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                required
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="region">
                  Región <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={formData.region}
                  onValueChange={(value) =>
                    setFormData({
                      ...formData,
                      region: value,
                      city: "",
                    })
                  }
                >
                  <SelectTrigger id="region">
                    <SelectValue placeholder="Selecciona una región" />
                  </SelectTrigger>
                  <SelectContent>
                    {CHILE_REGIONS.map((region) => (
                      <SelectItem key={region.name} value={region.name}>
                        {region.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="city">
                  Ciudad/Comuna <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={formData.city}
                  onValueChange={(value) => setFormData({ ...formData, city: value })}
                  disabled={!formData.region}
                >
                  <SelectTrigger id="city">
                    <SelectValue placeholder="Selecciona una ciudad" />
                  </SelectTrigger>
                  <SelectContent>
                    {cities.map((city) => (
                      <SelectItem key={city.code} value={city.name}>
                        {city.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="latitude">Latitud</Label>
                <Input
                  id="latitude"
                  type="number"
                  step="any"
                  value={formData.latitude ?? ""}
                  onChange={(e) => setFormData({ ...formData, latitude: e.target.value ? Number(e.target.value) : undefined })}
                  placeholder="-33.4489"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="longitude">Longitud</Label>
                <Input
                  id="longitude"
                  type="number"
                  step="any"
                  value={formData.longitude ?? ""}
                  onChange={(e) => setFormData({ ...formData, longitude: e.target.value ? Number(e.target.value) : undefined })}
                  placeholder="-70.6693"
                />
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleGeocode}
              disabled={geocoding || !formData.address}
              className="gap-1 h-7 text-xs"
            >
              {geocoding ? <Loader2 className="h-3 w-3 animate-spin" /> : <MapPin className="h-3 w-3" />}
              {geocoding ? "Buscando..." : "Obtener coordenadas desde dirección"}
            </Button>
          </div>

          {/* Contacto en Sede */}
          <div className="space-y-4 border-t pt-4">
            <h3 className="font-semibold">Contacto en Sede</h3>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="contact_person">Persona de Contacto</Label>
                <Input
                  id="contact_person"
                  value={formData.contact_person}
                  onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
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

              <div className="space-y-2">
                <Label htmlFor="contact_email">Email</Label>
                <Input
                  id="contact_email"
                  type="email"
                  value={formData.contact_email}
                  onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Información de Acceso */}
          <div className="space-y-4 border-t pt-4">
            <h3 className="font-semibold">Información de Acceso</h3>
            <div className="space-y-2">
              <Label htmlFor="access_instructions">Instrucciones de Acceso</Label>
              <Textarea
                id="access_instructions"
                value={formData.access_instructions}
                onChange={(e) => setFormData({ ...formData, access_instructions: e.target.value })}
                placeholder="Ej: Tocar timbre, pedir autorización en portería..."
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="access_schedule">Horario de Acceso</Label>
              <Input
                id="access_schedule"
                value={formData.access_schedule}
                onChange={(e) => setFormData({ ...formData, access_schedule: e.target.value })}
                placeholder="Ej: Lunes a Viernes 8:00 - 18:00"
              />
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="requires_appointment"
                checked={formData.requires_appointment}
                onCheckedChange={(checked) => setFormData({ ...formData, requires_appointment: checked })}
              />
              <Label htmlFor="requires_appointment" className="cursor-pointer">
                Requiere cita previa
              </Label>
            </div>

            <div className="space-y-2">
              <Label htmlFor="special_instructions">Instrucciones Especiales</Label>
              <Textarea
                id="special_instructions"
                value={formData.special_instructions}
                onChange={(e) => setFormData({ ...formData, special_instructions: e.target.value })}
                placeholder="Cualquier información adicional importante..."
                rows={3}
              />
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
