"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import { createClient } from "@/actions/clients"
import { createClientLocation, updateLocationServices } from "@/actions/client-locations"
import { toast } from "sonner"
import { Loader2Icon, ChevronLeftIcon, ChevronRightIcon, CheckIcon, PlusIcon } from "lucide-react"
import { CHILE_REGIONS, SERVICE_FREQUENCIES } from "@/lib/data/chile-regions"
import { createClientType, getClientTypes, type ClientType } from "@/actions/client-types"

const SERVICE_CATEGORIES = [
  { id: "desratizacion", label: "Desratización", description: "Control y eliminación de roedores" },
  { id: "desinsectacion", label: "Desinsectación", description: "Control de insectos y plagas" },
  { id: "higienizado", label: "Higienizado", description: "Limpieza y desinfección de superficies" },
  { id: "sanitizacion", label: "Sanitizado", description: "Sanitización y desinfección profunda" },
]

export function CreateClientDialog({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [currentStep, setCurrentStep] = useState(1)
  const [selectedRegion, setSelectedRegion] = useState("")
  const [createAsLocation, setCreateAsLocation] = useState(false)
  const [selectedServices, setSelectedServices] = useState<string[]>([])

  const [formData, setFormData] = useState({
    fantasy_name: "",
    client_rut: "",
    client_name: "",
    corporate_email: "",
    requester_name: "",
    requester_email: "",
    requester_phone: "",
    region: "",
    city: "",
    tax_address: "",
    property_address: "",
    client_type: "",
    service_frequency: "",
    billing_currency: "",
    billing_amount: "",
    payment_method: "",
    reminder_enabled: false,
    reminder_days_before: "5",
  })

  const [clientTypes, setClientTypes] = useState<ClientType[]>([])
  const [showNewTypeDialog, setShowNewTypeDialog] = useState(false)
  const [newTypeName, setNewTypeName] = useState("")
  const [ufRate, setUfRate] = useState<number | null>(null)
  const [ufDate, setUfDate] = useState<string | null>(null)
  const [ufUnavailable, setUfUnavailable] = useState(false)

  const validateStep = (step: number): boolean => {
    if (step === 1) {
      return !!(
        formData.fantasy_name &&
        formData.client_rut &&
        formData.client_name &&
        formData.corporate_email &&
        formData.requester_name &&
        formData.requester_email
      )
    }
    if (step === 2) {
      return !!(formData.region && formData.city && formData.tax_address && formData.property_address)
    }
    if (step === 3) {
      return !!formData.client_type
    }
    return true
  }

  const handleInputChange = (field: string, value: string | boolean) => {
    console.log("[v0] handleInputChange called:", field, value)
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const toggleService = (categoryId: string) => {
    console.log("[v0] toggleService called for:", categoryId)
    setSelectedServices((prev) =>
      prev.includes(categoryId) ? prev.filter((id) => id !== categoryId) : [...prev, categoryId],
    )
  }

  const handleCheckboxChange = (categoryId: string, e?: React.MouseEvent) => {
    console.log("[v0] handleCheckboxChange called for:", categoryId)
    if (e) {
      e.stopPropagation()
      e.preventDefault()
    }
    toggleService(categoryId)
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    console.log("[v0] handleSubmit called, currentStep:", currentStep)
    e.preventDefault()
    e.stopPropagation()

    if (currentStep !== 4) {
      console.log("[v0] Preventing submit - not on step 4")
      return
    }

    setIsLoading(true)

    try {
      const clientData = {
        client_name: formData.client_name,
        fantasy_name: formData.fantasy_name,
        client_rut: formData.client_rut,
        corporate_email: formData.corporate_email,
        requester_name: formData.requester_name,
        requester_email: formData.requester_email,
        region: formData.region,
        city: formData.city,
        tax_address: formData.tax_address,
        property_address: formData.property_address,
        service_frequency: formData.service_frequency || null,
        client_type: formData.client_type || null, // This is already a UUID from the select
        payment_method: formData.payment_method || null,
        reminder_enabled: formData.reminder_enabled,
        reminder_days_before: formData.reminder_enabled ? Number.parseInt(formData.reminder_days_before) : null,
      }

      if (!clientData.client_name) {
        toast.error("La razón social es obligatoria")
        setIsLoading(false)
        return
      }

      const result = await createClient(clientData)
      console.log("[v0] createClient result:", result)

      if (result.success) {
        console.log("[v0] createAsLocation flag:", createAsLocation)
        console.log("[v0] selectedServices:", selectedServices)

        if (createAsLocation) {
          const locationData = {
            client_id: result.data.id,
            location_name: `Sede Principal - ${formData.fantasy_name}`,
            location_code: "SEDE-01",
            address: formData.property_address,
            city: formData.city,
            region: formData.region,
            contact_person: formData.requester_name,
            contact_email: formData.requester_email,
            contact_phone: formData.requester_phone || "",
            is_active: true,
            billing_currency: formData.billing_currency || null,
            billing_amount: formData.billing_amount ? Number.parseFloat(formData.billing_amount) : null,
            reminder_enabled: formData.reminder_enabled || false,
            reminder_days_before: formData.reminder_enabled ? Number.parseInt(formData.reminder_days_before) : null,
            services: selectedServices.length > 0 ? selectedServices : undefined,
          }

          console.log("[v0] Creating location with data:", locationData)
          const locationResult = await createClientLocation(locationData)
          console.log("[v0] createClientLocation result:", locationResult)

          if (locationResult.success) {
            toast.success("Cliente y sede creados exitosamente")
          } else {
            console.error("[v0] Error creating location:", locationResult.error)
            toast.warning("Cliente creado, pero hubo un error al crear la sede")
          }
        } else {
          toast.success("Cliente creado exitosamente")
        }

        setOpen(false)
        resetForm()
        router.push(`/dashboard/clients/${result.data.id}`)
        router.refresh()
      } else {
        toast.error(result.error || "Error al crear el cliente")
      }
    } catch (error) {
      console.error("[v0] Error in handleSubmit:", error)
      toast.error("Error inesperado al crear el cliente")
    } finally {
      setIsLoading(false)
    }
  }

  const nextStep = () => {
    console.log("[v0] nextStep called, currentStep:", currentStep)
    if (!validateStep(currentStep)) {
      toast.error("Por favor complete todos los campos obligatorios")
      return
    }
    setCurrentStep((prev) => Math.min(prev + 1, 4))
  }

  const prevStep = () => {
    console.log("[v0] prevStep called, currentStep:", currentStep)
    setCurrentStep((prev) => Math.max(prev - 1, 1))
  }

  const selectedRegionData = CHILE_REGIONS.find((r) => r.name === selectedRegion)

  const handleKeyDown = (e: React.KeyboardEvent) => {
    console.log("[v0] handleKeyDown called, key:", e.key, "currentStep:", currentStep)
    if (e.key === "Enter") {
      e.preventDefault()
      e.stopPropagation()
      if (currentStep < 4) {
        nextStep()
      }
    }
  }

  useEffect(() => {
    console.log("[v0] Step changed to:", currentStep)
  }, [currentStep])

  const loadClientTypes = async () => {
    const result = await getClientTypes()
    if (result.success && result.data) {
      const sortedTypes = result.data.sort((a, b) =>
        a.type_name.localeCompare(b.type_name, "es", { sensitivity: "base" }),
      )
      setClientTypes(sortedTypes)
    }
  }

  const fetchUFRate = async () => {
    setUfUnavailable(false)
    setUfRate(null)
    setUfDate(null)
    try {
      const response = await fetch("/api/uf")
      const data = await response.json()
      if (!response.ok || typeof data.uf !== "number" || typeof data.fecha !== "string") {
        setUfUnavailable(true)
        return
      }
      setUfRate(data.uf)
      setUfDate(data.fecha)
    } catch {
      setUfUnavailable(true)
    }
  }

  const handleCreateNewType = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }

    if (!newTypeName.trim()) {
      toast.error("El nombre del tipo es obligatorio")
      return
    }

    try {
      const typeCode = newTypeName.toLowerCase().replace(/\s+/g, "_")
      const result = await createClientType({
        type_name: newTypeName,
        type_code: typeCode,
      })

      if (result.success && result.data) {
        const newType = result.data

        setClientTypes((prev) => {
          const updatedTypes = [...prev, newType]
          return updatedTypes.sort((a, b) => a.type_name.localeCompare(b.type_name, "es", { sensitivity: "base" }))
        })

        // Close dialog and reset
        setShowNewTypeDialog(false)
        setNewTypeName("")

        toast.success(`Tipo "${newType.type_name}" creado exitosamente`)

        setTimeout(() => {
          setFormData((prev) => ({
            ...prev,
            client_type: newType.id,
          }))
        }, 100)
      } else {
        toast.error(result.error || "Error al crear tipo de cliente")
      }
    } catch (error) {
      console.error("Error creating client type:", error)
      toast.error("Error al crear tipo de cliente")
    }
  }

  const calculateCLPAmount = () => {
    if (formData.billing_currency === "UF" && formData.billing_amount && ufRate) {
      return (Number.parseFloat(formData.billing_amount) * ufRate).toFixed(0)
    }
    return null
  }

  const clpAmount = calculateCLPAmount()

  useEffect(() => {
    if (open) {
      loadClientTypes()
      fetchUFRate()
    }
  }, [open])

  const resetForm = () => {
    setCurrentStep(1)
    setFormData({
      fantasy_name: "",
      client_rut: "",
      client_name: "",
      corporate_email: "",
      requester_name: "",
      requester_email: "",
      requester_phone: "",
      region: "",
      city: "",
      tax_address: "",
      property_address: "",
      client_type: "",
      service_frequency: "",
      billing_currency: "",
      billing_amount: "",
      payment_method: "",
      reminder_enabled: false,
      reminder_days_before: "5",
    })
    setSelectedRegion("")
    setCreateAsLocation(false)
    setSelectedServices([])
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl">
        <DialogHeader>
          <DialogTitle>Crear Nuevo Cliente</DialogTitle>
        </DialogHeader>

        <div className="flex items-center justify-center gap-2 mb-6">
          {[1, 2, 3, 4].map((step) => (
            <div key={step} className="flex items-center">
              <div
                className={`flex items-center justify-center w-8 h-8 rounded-full border-2 transition-colors ${
                  currentStep === step
                    ? "border-primary bg-primary text-primary-foreground"
                    : currentStep > step
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-muted-foreground/30 text-muted-foreground"
                }`}
              >
                {currentStep > step ? <CheckIcon className="h-4 w-4" /> : step}
              </div>
              {step < 4 && (
                <div className={`w-12 h-0.5 mx-2 ${currentStep > step ? "bg-primary" : "bg-muted-foreground/30"}`} />
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} onKeyDown={handleKeyDown} className="space-y-6">
          {currentStep === 1 && (
            <div className="space-y-4">
              <h3 className="font-semibold text-lg">Datos Básicos del Cliente</h3>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fantasy_name">Nombre Fantasía *</Label>
                  <Input
                    id="fantasy_name"
                    required
                    value={formData.fantasy_name}
                    onChange={(e) => handleInputChange("fantasy_name", e.target.value)}
                    className="rounded-lg"
                    placeholder="Ej: EcoSan Plagas"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="client_rut">RUT *</Label>
                  <Input
                    id="client_rut"
                    required
                    value={formData.client_rut}
                    onChange={(e) => handleInputChange("client_rut", e.target.value)}
                    placeholder="12.345.678-9"
                    className="rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="client_name">Razón Social *</Label>
                <Input
                  id="client_name"
                  required
                  value={formData.client_name}
                  onChange={(e) => handleInputChange("client_name", e.target.value)}
                  className="rounded-lg"
                  placeholder="Ej: EcoSan Servicios Integrales SpA"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="corporate_email">Correo Corporativo *</Label>
                <Input
                  id="corporate_email"
                  type="email"
                  required
                  value={formData.corporate_email}
                  onChange={(e) => handleInputChange("corporate_email", e.target.value)}
                  className="rounded-lg"
                  placeholder="contacto@empresa.cl"
                />
                <p className="text-xs text-muted-foreground">Se usará para enviar certificados</p>
              </div>

              <div className="border-t pt-4 mt-4">
                <h4 className="font-medium mb-3">Solicitante del Servicio</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="requester_name">Nombre Completo *</Label>
                    <Input
                      id="requester_name"
                      required
                      value={formData.requester_name}
                      onChange={(e) => handleInputChange("requester_name", e.target.value)}
                      className="rounded-lg"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="requester_email">Correo Electrónico *</Label>
                    <Input
                      id="requester_email"
                      type="email"
                      required
                      value={formData.requester_email}
                      onChange={(e) => handleInputChange("requester_email", e.target.value)}
                      className="rounded-lg"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="requester_phone">Teléfono</Label>
                    <Input
                      id="requester_phone"
                      value={formData.requester_phone}
                      onChange={(e) => handleInputChange("requester_phone", e.target.value)}
                      className="rounded-lg"
                      placeholder="912345678"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {currentStep === 2 && (
            <div className="space-y-4">
              <h3 className="font-semibold text-lg">Ubicación</h3>

              <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                <p className="text-sm text-blue-900 dark:text-blue-100">
                  <strong>Importante:</strong> La dirección tributaria se usa para facturación. La dirección del
                  inmueble es donde se realizan los servicios.
                </p>
              </div>

              <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <Switch
                    id="create_as_location"
                    checked={createAsLocation}
                    onCheckedChange={setCreateAsLocation}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <Label htmlFor="create_as_location" className="font-semibold cursor-pointer">
                      Este cliente es también una sede
                    </Label>
                    <p className="text-sm text-muted-foreground mt-1">
                      Al activar, se creará automáticamente una sede usando la dirección del inmueble (no la tributaria)
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="region">Región *</Label>
                  <Select
                    required
                    value={formData.region}
                    onValueChange={(value) => {
                      setSelectedRegion(value)
                      handleInputChange("region", value)
                      handleInputChange("city", "")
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
                    required
                    disabled={!selectedRegion}
                    value={formData.city}
                    onValueChange={(value) => handleInputChange("city", value)}
                  >
                    <SelectTrigger className="rounded-lg">
                      <SelectValue placeholder={selectedRegion ? "Seleccionar ciudad" : "Primero seleccione región"} />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl max-h-[300px]">
                      {selectedRegionData?.comunas?.map((comuna) => (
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
                  required
                  value={formData.tax_address}
                  onChange={(e) => handleInputChange("tax_address", e.target.value)}
                  className="rounded-lg"
                  placeholder="Av. Principal 123, Oficina 456"
                />
                <p className="text-xs text-muted-foreground">Para facturación y documentos tributarios</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="property_address">Dirección del Inmueble *</Label>
                <Input
                  id="property_address"
                  required
                  value={formData.property_address}
                  onChange={(e) => handleInputChange("property_address", e.target.value)}
                  className="rounded-lg"
                  placeholder="Calle Secundaria 789"
                />
                <p className="text-xs text-muted-foreground">Donde se realizarán los servicios de control de plagas</p>
              </div>

              {createAsLocation && (
                <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded-lg p-3">
                  <p className="text-sm text-green-800 dark:text-green-100">
                    ✓ Se creará "Sede Principal - {formData.fantasy_name || "Cliente"}" usando la dirección del inmueble
                  </p>
                </div>
              )}
            </div>
          )}

          {currentStep === 3 && (
            <div className="space-y-4">
              <h3 className="font-semibold text-lg">Configuración de Servicio</h3>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="service_frequency">Frecuencia de Servicio</Label>
                  <Select
                    value={formData.service_frequency}
                    onValueChange={(value) => handleInputChange("service_frequency", value)}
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
                  {createAsLocation && (
                    <p className="text-xs text-blue-500">Esta frecuencia se aplicará también a la sede principal</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="client_type">Tipo de Cliente *</Label>
                  <div className="flex gap-2">
                    <Select
                      value={formData.client_type}
                      onValueChange={(value) => handleInputChange("client_type", value)}
                    >
                      <SelectTrigger className="rounded-lg flex-1">
                        <SelectValue placeholder="Seleccionar tipo" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        {clientTypes.map((type) => (
                          <SelectItem key={type.id} value={type.id}>
                            {type.type_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setShowNewTypeDialog(true)
                      }}
                      className="rounded-lg"
                    >
                      <PlusIcon className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="border-t pt-4">
                <h4 className="font-medium mb-3">Información de Cobro (Opcional)</h4>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="billing_currency">Moneda</Label>
                    <Select
                      value={formData.billing_currency}
                      onValueChange={(value) => handleInputChange("billing_currency", value)}
                    >
                      <SelectTrigger className="rounded-lg">
                        <SelectValue placeholder="Moneda" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="CLP">CLP</SelectItem>
                        <SelectItem value="UF">UF</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="billing_amount">Monto</Label>
                    <Input
                      id="billing_amount"
                      type="number"
                      step="0.01"
                      value={formData.billing_amount}
                      onChange={(e) => handleInputChange("billing_amount", e.target.value)}
                      placeholder="0"
                      className="rounded-lg"
                    />
                  </div>

                  {formData.billing_currency === "UF" && ufUnavailable && (
                    <p role="status" className="text-sm text-muted-foreground">El valor UF del día no está disponible. El monto se conserva en UF.</p>
                  )}
                  {formData.billing_currency === "UF" && clpAmount && (
                    <div className="space-y-2">
                      <Label>Equivalente referencial en CLP</Label>
                      <div className="flex items-center h-10 px-3 border rounded-lg bg-muted">
                        <span className="text-sm font-medium">${Number(clpAmount).toLocaleString("es-CL")}</span>
                      </div>
                      {ufRate && (
                        <p className="text-xs text-muted-foreground">1 UF = ${ufRate.toLocaleString("es-CL")} · {ufDate}</p>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="payment_method">Método de Pago</Label>
                    <Select
                      value={formData.payment_method}
                      onValueChange={(value) => handleInputChange("payment_method", value)}
                    >
                      <SelectTrigger className="rounded-lg">
                        <SelectValue placeholder="Método" />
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
                <h4 className="font-medium mb-3">Sistema de Recordatorios</h4>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="reminder_enabled">Activar recordatorios antes del servicio</Label>
                      <p className="text-xs text-muted-foreground">El sistema te alertará para avisar al cliente</p>
                    </div>
                    <Switch
                      id="reminder_enabled"
                      checked={formData.reminder_enabled}
                      onCheckedChange={(checked) => handleInputChange("reminder_enabled", checked)}
                    />
                  </div>
                  {formData.reminder_enabled && (
                    <div className="space-y-2 pl-4">
                      <Label htmlFor="reminder_days_before">Días de anticipación *</Label>
                      <Input
                        id="reminder_days_before"
                        type="number"
                        min="1"
                        max="30"
                        value={formData.reminder_days_before}
                        onChange={(e) => handleInputChange("reminder_days_before", e.target.value)}
                        required={formData.reminder_enabled}
                        className="rounded-lg w-32"
                      />
                      <p className="text-xs text-muted-foreground">
                        Cuántos días antes del servicio deseas recibir la alerta
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {currentStep === 4 && (
            <div className="space-y-4">
              <h3 className="font-semibold text-lg">Servicios Contratados</h3>

              <p className="text-sm text-muted-foreground">
                Selecciona los servicios que se le realizarán a este cliente. Esta información servirá como plantilla al
                programar servicios en el calendario.
              </p>

              <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                <p className="text-sm text-blue-900 dark:text-blue-100">
                  <strong>Nota:</strong> Este paso es opcional. Puedes crear el cliente sin servicios y agregarlos más
                  tarde.
                </p>
              </div>

              <div className="space-y-3">
                {SERVICE_CATEGORIES.map((category) => (
                  <div
                    key={category.id}
                    className="flex items-start gap-3 p-4 border rounded-lg hover:bg-accent/50 transition-colors cursor-pointer"
                  >
                    <Checkbox
                      id={category.id}
                      checked={selectedServices.includes(category.id)}
                      onCheckedChange={(checked) => {
                        console.log("[v0] Checkbox changed for:", category.id, "checked:", checked)
                        toggleService(category.id)
                      }}
                      className="mt-1"
                    />
                    <label htmlFor={category.id} className="flex-1 cursor-pointer">
                      <div className="font-medium">{category.label}</div>
                      <div className="text-sm text-muted-foreground">{category.description}</div>
                    </label>
                  </div>
                ))}
              </div>

              {selectedServices.length === 0 && (
                <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                  <p className="text-sm text-blue-800 dark:text-blue-100">
                    ℹ️ Puedes crear el cliente sin servicios y agregarlos después desde la página de la sede
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-between pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                console.log("[v0] Back button clicked")
                if (currentStep === 1) {
                  setOpen(false)
                } else {
                  prevStep()
                }
              }}
              disabled={isLoading}
              className="rounded-lg"
            >
              {currentStep === 1 ? (
                "Cancelar"
              ) : (
                <>
                  <ChevronLeftIcon className="h-4 w-4 mr-2" />
                  Anterior
                </>
              )}
            </Button>

            {currentStep < 4 ? (
              <Button
                type="button"
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  console.log("[v0] Next button clicked")
                  nextStep()
                }}
                className="rounded-lg"
              >
                Siguiente
                <ChevronRightIcon className="h-4 w-4 ml-2" />
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={isLoading}
                className="rounded-lg"
                onClick={(e) => {
                  console.log("[v0] Submit button clicked")
                }}
              >
                {isLoading && <Loader2Icon className="h-4 w-4 mr-2 animate-spin" />}
                {createAsLocation ? "Crear Cliente y Sede" : "Crear Cliente"}
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
      {showNewTypeDialog && (
        <Dialog open={showNewTypeDialog} onOpenChange={setShowNewTypeDialog}>
          <DialogContent className="sm:max-w-md rounded-xl">
            <DialogHeader>
              <DialogTitle>Crear Nuevo Tipo de Cliente</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new_type_name">Nombre del Tipo *</Label>
                <Input
                  id="new_type_name"
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  placeholder="Ej: Farmacias, Restaurantes, Hoteles"
                  className="rounded-lg"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newTypeName.trim()) {
                      e.preventDefault()
                      handleCreateNewType()
                    }
                  }}
                />
                <p className="text-xs text-muted-foreground">Este tipo estará disponible para toda tu empresa</p>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    setShowNewTypeDialog(false)
                    setNewTypeName("")
                  }}
                >
                  Cancelar
                </Button>
                <Button type="button" onClick={handleCreateNewType} disabled={!newTypeName.trim()}>
                  Crear Tipo
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </Dialog>
  )
}

async function saveLocationServices(locationId: string, services: string[]) {
  try {
    const result = await updateLocationServices(locationId, services)
    return result
  } catch (error) {
    console.error("[v0] Error in saveLocationServices:", error)
    return { success: false, error: "Error al guardar servicios" }
  }
}
