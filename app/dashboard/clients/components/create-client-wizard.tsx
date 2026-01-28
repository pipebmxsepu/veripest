"use client"

import type React from "react"
import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { createClient } from "@/actions/clients"
import { createClientLocation } from "@/actions/client-locations"
import { toast } from "sonner"
import { Loader2Icon, ChevronLeftIcon, ChevronRightIcon, CheckIcon } from "lucide-react"
import { CHILE_REGIONS, SERVICE_FREQUENCIES } from "@/lib/data/chile-regions"

export function CreateClientWizard({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [currentStep, setCurrentStep] = useState(1)
  const [selectedRegion, setSelectedRegion] = useState("")
  const [createAsLocation, setCreateAsLocation] = useState(false)

  // Form data state
  const [formData, setFormData] = useState({
    // Paso 1: Datos Básicos
    fantasy_name: "",
    client_rut: "",
    legal_representative: "",
    corporate_email: "",
    requester_name: "",
    requester_email: "",

    // Paso 2: Ubicación
    region: "",
    city: "",
    tax_address: "",
    property_address: "",

    // Paso 3: Configuración de Servicio
    service_frequency: "",
    client_type: "",
    payment_method: "",
    billing_currency: "",
    billing_amount: "",
    reminder_enabled: false,
    reminder_days_before: "5",
  })

  const updateFormData = (field: string, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleNext = () => {
    if (currentStep < 3) setCurrentStep(currentStep + 1)
  }

  const handleBack = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1)
  }

  const handleSubmit = async () => {
    setIsLoading(true)

    const clientData = {
      client_name: formData.fantasy_name,
      fantasy_name: formData.fantasy_name,
      client_rut: formData.client_rut,
      legal_representative: formData.legal_representative,
      corporate_email: formData.corporate_email,
      requester_name: formData.requester_name,
      requester_email: formData.requester_email,
      region: formData.region,
      city: formData.city,
      tax_address: formData.tax_address,
      property_address: formData.property_address,
      service_frequency: formData.service_frequency || null,
      client_type: formData.client_type as "residential" | "commercial" | "industrial" | "public",
      payment_method: formData.payment_method || null,
      billing_currency: formData.billing_currency || null,
      billing_amount: formData.billing_amount ? Number.parseFloat(formData.billing_amount) : null,
      reminder_enabled: formData.reminder_enabled,
      reminder_days_before: formData.reminder_enabled ? Number.parseInt(formData.reminder_days_before) : null,
      // Campos requeridos con valores por defecto
      contact_person: formData.requester_name,
      contact_email: formData.requester_email,
      contact_phone: "",
      contact_position: "",
      address: formData.property_address,
      monthly_contract_value: 0,
      payment_terms_days: 30,
      billing_email: formData.corporate_email,
      requires_photos: false,
      requires_detailed_reports: false,
      is_public_entity: false,
      notes: "",
      special_instructions: "",
    }

    const result = await createClient(clientData)

    if (result.success && createAsLocation && result.data) {
      const locationData = {
        client_id: result.data.id,
        location_name: `Sede Principal - ${formData.fantasy_name}`,
        location_code: "SEDE-01",
        address: formData.property_address,
        city: formData.city,
        region: formData.region,
        contact_person: formData.requester_name,
        contact_email: formData.requester_email,
        contact_phone: "",
        is_active: true,
        billing_currency: formData.billing_currency || null,
        billing_amount: formData.billing_amount ? Number.parseFloat(formData.billing_amount) : null,
      }

      const locationResult = await createClientLocation(locationData)

      if (!locationResult.success) {
        console.error("[v0] Error creating location:", locationResult.error)
        toast.error("Cliente creado pero hubo un error al crear la sede")
      }
    }

    setIsLoading(false)

    if (result.success) {
      toast.success(createAsLocation ? "Cliente y sede creados exitosamente" : "Cliente creado exitosamente")
      setOpen(false)
      setCurrentStep(1)
      setCreateAsLocation(false)
      setFormData({
        fantasy_name: "",
        client_rut: "",
        legal_representative: "",
        corporate_email: "",
        requester_name: "",
        requester_email: "",
        region: "",
        city: "",
        tax_address: "",
        property_address: "",
        service_frequency: "",
        client_type: "",
        payment_method: "",
        billing_currency: "",
        billing_amount: "",
        reminder_enabled: false,
        reminder_days_before: "5",
      })
    } else {
      toast.error(result.error || "Error al crear cliente")
    }
  }

  const selectedRegionData = CHILE_REGIONS.find((r) => r.name === formData.region)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl">
        <DialogHeader>
          <DialogTitle>Crear Nuevo Cliente</DialogTitle>
        </DialogHeader>

        {/* Stepper */}
        <div className="flex items-center justify-between mb-6">
          {[1, 2, 3].map((step) => (
            <div key={step} className="flex items-center flex-1">
              <div
                className={`flex items-center justify-center w-8 h-8 rounded-full border-2 transition-colors ${
                  currentStep >= step ? "bg-blue-500 border-blue-500 text-white" : "border-gray-300 text-gray-400"
                }`}
              >
                {currentStep > step ? <CheckIcon className="h-4 w-4" /> : step}
              </div>
              {step < 3 && (
                <div
                  className={`flex-1 h-0.5 mx-2 transition-colors ${
                    currentStep > step ? "bg-blue-500" : "bg-gray-300"
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Step 1: Datos Básicos */}
        {currentStep === 1 && (
          <div className="space-y-4">
            <h3 className="font-semibold text-lg">Datos Básicos del Cliente</h3>

            <div className="space-y-2">
              <Label htmlFor="fantasy_name">Nombre Fantasía *</Label>
              <Input
                id="fantasy_name"
                value={formData.fantasy_name}
                onChange={(e) => updateFormData("fantasy_name", e.target.value)}
                placeholder="Ej: Restaurant El Buen Sabor"
                className="rounded-lg"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="client_rut">RUT *</Label>
                <Input
                  id="client_rut"
                  value={formData.client_rut}
                  onChange={(e) => updateFormData("client_rut", e.target.value)}
                  placeholder="12.345.678-9"
                  className="rounded-lg"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="legal_representative">Razón Social *</Label>
                <Input
                  id="legal_representative"
                  value={formData.legal_representative}
                  onChange={(e) => updateFormData("legal_representative", e.target.value)}
                  placeholder="Ej: Restaurant El Buen Sabor SpA"
                  className="rounded-lg"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="corporate_email">Correo Corporativo *</Label>
              <Input
                id="corporate_email"
                type="email"
                value={formData.corporate_email}
                onChange={(e) => updateFormData("corporate_email", e.target.value)}
                placeholder="contacto@empresa.cl"
                className="rounded-lg"
                required
              />
              <p className="text-xs text-muted-foreground">Se usará para enviar certificados</p>
            </div>

            <div className="border-t pt-4 mt-4">
              <h4 className="font-medium mb-3">Solicitante del Servicio</h4>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="requester_name">Nombre Solicitante *</Label>
                  <Input
                    id="requester_name"
                    value={formData.requester_name}
                    onChange={(e) => updateFormData("requester_name", e.target.value)}
                    placeholder="Juan Pérez"
                    className="rounded-lg"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="requester_email">Correo Solicitante *</Label>
                  <Input
                    id="requester_email"
                    type="email"
                    value={formData.requester_email}
                    onChange={(e) => updateFormData("requester_email", e.target.value)}
                    placeholder="juan@empresa.cl"
                    className="rounded-lg"
                    required
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Ubicación */}
        {currentStep === 2 && (
          <div className="space-y-4">
            <h3 className="font-semibold text-lg">Ubicación</h3>

            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-900">
                <strong>Importante:</strong> La dirección tributaria se usa para facturación. La dirección del inmueble
                es donde se realizan los servicios.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="region">Región *</Label>
                <Select
                  value={formData.region}
                  onValueChange={(value) => {
                    updateFormData("region", value)
                    setSelectedRegion(value)
                    updateFormData("city", "")
                  }}
                >
                  <SelectTrigger className="rounded-lg">
                    <SelectValue placeholder="Seleccionar región" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl max-h-[300px]">
                    {CHILE_REGIONS.map((region) => (
                      <SelectItem key={region.code} value={region.name}>
                        {region.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="city">Ciudad/Comuna *</Label>
                <Select
                  value={formData.city}
                  onValueChange={(value) => updateFormData("city", value)}
                  disabled={!selectedRegionData}
                >
                  <SelectTrigger className="rounded-lg">
                    <SelectValue
                      placeholder={selectedRegionData ? "Seleccionar ciudad" : "Primero seleccione región"}
                    />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl max-h-[300px]">
                    {selectedRegionData?.comunas.map((comuna) => (
                      <SelectItem key={comuna.code} value={comuna.name}>
                        {comuna.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tax_address">Dirección Tributaria *</Label>
              <Input
                id="tax_address"
                value={formData.tax_address}
                onChange={(e) => updateFormData("tax_address", e.target.value)}
                placeholder="Av. Principal 123, Oficina 456"
                className="rounded-lg"
                required
              />
              <p className="text-xs text-muted-foreground">Para facturación y documentos tributarios</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="property_address">Dirección del Inmueble *</Label>
              <Input
                id="property_address"
                value={formData.property_address}
                onChange={(e) => updateFormData("property_address", e.target.value)}
                placeholder="Calle Secundaria 789"
                className="rounded-lg"
                required
              />
              <p className="text-xs text-muted-foreground">Donde se realizarán los servicios de control de plagas</p>
            </div>

            <div className="border-t pt-4 mt-4">
              <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border border-blue-200">
                <div className="flex-1">
                  <Label htmlFor="create_as_location" className="text-base font-semibold cursor-pointer">
                    Este cliente es también una sede
                  </Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Al activar, se creará automáticamente una sede usando la dirección del inmueble
                  </p>
                </div>
                <Switch
                  id="create_as_location"
                  checked={createAsLocation}
                  onCheckedChange={setCreateAsLocation}
                  className="ml-4"
                />
              </div>
              {createAsLocation && (
                <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                  <p className="text-sm text-green-800">
                    ✓ Se creará "Sede Principal - {formData.fantasy_name || "Cliente"}" usando la dirección del inmueble
                    (no la tributaria)
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 3: Configuración de Servicio */}
        {currentStep === 3 && (
          <div className="space-y-4">
            <h3 className="font-semibold text-lg">Configuración del Servicio</h3>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="service_frequency">Frecuencia de Servicio</Label>
                <Select
                  value={formData.service_frequency}
                  onValueChange={(value) => updateFormData("service_frequency", value)}
                >
                  <SelectTrigger className="rounded-lg">
                    <SelectValue placeholder="Seleccionar frecuencia" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {SERVICE_FREQUENCIES.map((freq) => (
                      <SelectItem key={freq.value} value={freq.value}>
                        {freq.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="client_type">Tipo de Cliente *</Label>
                <Select value={formData.client_type} onValueChange={(value) => updateFormData("client_type", value)}>
                  <SelectTrigger className="rounded-lg">
                    <SelectValue placeholder="Seleccionar tipo" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="residential">Residencial</SelectItem>
                    <SelectItem value="commercial">Comercial</SelectItem>
                    <SelectItem value="industrial">Industrial</SelectItem>
                    <SelectItem value="public">Público</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="border-t pt-4">
              <h4 className="font-medium mb-3">Información de Cobro (Opcional)</h4>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="billing_currency">Moneda</Label>
                  <Select
                    value={formData.billing_currency}
                    onValueChange={(value) => updateFormData("billing_currency", value)}
                  >
                    <SelectTrigger className="rounded-lg">
                      <SelectValue placeholder="Seleccionar moneda" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="CLP">CLP (Pesos Chilenos)</SelectItem>
                      <SelectItem value="UF">UF (Unidad de Fomento)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="billing_amount">Monto a Cobrar</Label>
                  <Input
                    id="billing_amount"
                    type="number"
                    step="0.01"
                    value={formData.billing_amount}
                    onChange={(e) => updateFormData("billing_amount", e.target.value)}
                    placeholder="0"
                    className="rounded-lg"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="payment_method">Método de Pago</Label>
                  <Select
                    value={formData.payment_method}
                    onValueChange={(value) => updateFormData("payment_method", value)}
                  >
                    <SelectTrigger className="rounded-lg">
                      <SelectValue placeholder="Seleccionar método" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="transfer">Transferencia</SelectItem>
                      <SelectItem value="check">Cheque</SelectItem>
                      <SelectItem value="cash">Efectivo</SelectItem>
                      <SelectItem value="invoice">Factura</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="border-t pt-4">
              <h4 className="font-medium mb-3">Recordatorios</h4>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="reminder_enabled">Requiere Recordatorio</Label>
                    <p className="text-xs text-muted-foreground">Alertar antes de realizar el servicio</p>
                  </div>
                  <Switch
                    id="reminder_enabled"
                    checked={formData.reminder_enabled}
                    onCheckedChange={(checked) => updateFormData("reminder_enabled", checked)}
                  />
                </div>

                {formData.reminder_enabled && (
                  <div className="space-y-2">
                    <Label htmlFor="reminder_days_before">Días de Anticipación</Label>
                    <Input
                      id="reminder_days_before"
                      type="number"
                      min="1"
                      value={formData.reminder_days_before}
                      onChange={(e) => updateFormData("reminder_days_before", e.target.value)}
                      className="rounded-lg"
                    />
                    <p className="text-xs text-muted-foreground">
                      Se alertará {formData.reminder_days_before} días antes del servicio
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex justify-between pt-4 border-t">
          <Button
            type="button"
            variant="outline"
            onClick={handleBack}
            disabled={currentStep === 1 || isLoading}
            className="rounded-lg bg-transparent"
          >
            <ChevronLeftIcon className="h-4 w-4 mr-2" />
            Anterior
          </Button>

          {currentStep < 3 ? (
            <Button type="button" onClick={handleNext} disabled={isLoading} className="rounded-lg">
              Siguiente
              <ChevronRightIcon className="h-4 w-4 ml-2" />
            </Button>
          ) : (
            <Button type="button" onClick={handleSubmit} disabled={isLoading} className="rounded-lg">
              {isLoading && <Loader2Icon className="h-4 w-4 mr-2 animate-spin" />}
              Crear Cliente
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
