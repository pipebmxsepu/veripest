"use client"

import { useState, type FormEvent } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Building2Icon, UserIcon, ScaleIcon, SettingsIcon, ChevronDownIcon, Loader2Icon, CheckCircleIcon, AlertCircleIcon } from "lucide-react"
import { RutInput } from "@/components/ui/rut-input"
import { createCompany } from "@/actions/company"
import { useToast } from "@/components/ui/use-toast"
import { REGIONS } from "./company-filters"

interface CreateCompanyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function CreateCompanyDialog({ open, onOpenChange, onSuccess }: CreateCompanyDialogProps) {
  const { toast } = useToast()
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState("")
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    basics: true,
    contact: false,
    legal: false,
    config: false,
  })

  const toggleSection = (section: string) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }))
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    // <form action={fn}> resetea los campos no controlados apenas la accion
    // termina, incluso si handleSubmit solo seteo un error -- el usuario
    // perdia todo lo escrito con cualquier error de validacion. Se usa
    // onSubmit + preventDefault para evitar ese reset automatico de React 19.
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    setIsCreating(true)
    setError("")

    const name = formData.get("name") as string
    if (!name || name.trim().length < 2) {
      setError("El nombre debe tener al menos 2 caracteres.")
      setIsCreating(false)
      return
    }

    try {
      const result = await createCompany(formData)
      if (result.success) {
        onOpenChange(false)
        toast({ title: "Empresa creada", description: `${name} ha sido registrada exitosamente.` })
        onSuccess()
      } else {
        setError(result.message || "Ocurrió un error.")
      }
    } catch {
      setError("No se pudo conectar con el servidor.")
    } finally {
      setIsCreating(false)
    }
  }

  const sections = [
    { key: "basics", label: "Datos de la Empresa", icon: Building2Icon, color: "text-emerald-600" },
    { key: "contact", label: "Contacto y Ubicación", icon: UserIcon, color: "text-blue-600" },
    { key: "legal", label: "Información Legal", icon: ScaleIcon, color: "text-purple-600" },
    { key: "config", label: "Configuración Adicional", icon: SettingsIcon, color: "text-indigo-600" },
  ]

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) { setError(""); setOpenSections({ basics: true, contact: false, legal: false, config: false }) } }}>
      <DialogContent className="w-[95vw] max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="pb-4 border-b border-border px-6 pt-6">
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <Building2Icon className="h-5 w-5" /> Nueva Empresa
          </DialogTitle>
          <DialogDescription>Completa los datos para registrar una nueva empresa</DialogDescription>
        </DialogHeader>

        {error && (
          <div className="mx-6 mt-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center gap-2">
            <AlertCircleIcon className="h-4 w-4 text-destructive flex-shrink-0" />
            <p className="text-sm text-destructive">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {sections.map((section) => {
            const Icon = section.icon
            return (
              <Collapsible key={section.key} open={openSections[section.key]} onOpenChange={() => toggleSection(section.key)}>
                <CollapsibleTrigger className="w-full">
                  <div className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className={`p-1.5 rounded-md bg-muted`}>
                        <Icon className={`h-4 w-4 ${section.color}`} />
                      </div>
                      <span className="font-medium text-sm">{section.label}</span>
                    </div>
                    <ChevronDownIcon className={`h-4 w-4 text-muted-foreground transition-transform ${openSections[section.key] ? "rotate-180" : ""}`} />
                  </div>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="p-3 pt-1">
                    {section.key === "basics" && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Nombre Comercial *</Label>
                          <Input name="name" placeholder="Fumigaciones del Sur Ltda." className="h-9" required />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">RUT Empresa *</Label>
                          <RutInput name="rut" className="h-9" required />
                        </div>
                        <div className="space-y-1.5 md:col-span-2">
                          <Label className="text-xs font-medium">Razón Social *</Label>
                          <Input name="razon_social" placeholder="Fumigaciones del Sur Limitada" className="h-9" required />
                        </div>
                      </div>
                    )}
                    {section.key === "contact" && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Contacto Principal *</Label>
                          <Input name="contact_name" placeholder="Carlos Rodríguez" className="h-9" required />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Teléfono *</Label>
                          <Input name="contact_phone" placeholder="+56 9 8765 4321" className="h-9" required />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Email de Contacto *</Label>
                          <Input name="contact_email" type="email" placeholder="contacto@empresa.cl" className="h-9" required />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Región *</Label>
                          <Select name="region" required>
                            <SelectTrigger className="h-9"><SelectValue placeholder="Selecciona región" /></SelectTrigger>
                            <SelectContent>
                              {REGIONS.map((r) => (<SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Ciudad *</Label>
                          <Input name="city" placeholder="Temuco" className="h-9" required />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Dirección *</Label>
                          <Input name="address" placeholder="Av. Alemania N° 1234" className="h-9" required />
                        </div>
                      </div>
                    )}
                    {section.key === "legal" && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Representante Legal *</Label>
                          <Input name="legal_representative" placeholder="Ana María Contreras" className="h-9" required />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">RUT Representante *</Label>
                          <RutInput name="legal_representative_rut" className="h-9" required />
                        </div>
                      </div>
                    )}
                    {section.key === "config" && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Tamaño de Empresa</Label>
                          <Select name="company_size">
                            <SelectTrigger className="h-9"><SelectValue placeholder="Selecciona tamaño" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="micro">Micro (1-9)</SelectItem>
                              <SelectItem value="pequeña">Pequeña (10-49)</SelectItem>
                              <SelectItem value="mediana">Mediana (50-199)</SelectItem>
                              <SelectItem value="grande">Grande (200+)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Enfoque Principal</Label>
                          <Select name="industry_focus">
                            <SelectTrigger className="h-9"><SelectValue placeholder="Selecciona enfoque" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="residencial">Residencial</SelectItem>
                              <SelectItem value="comercial">Comercial</SelectItem>
                              <SelectItem value="industrial">Industrial</SelectItem>
                              <SelectItem value="mixto">Mixto</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Email de Facturación</Label>
                          <Input name="billing_email" type="email" placeholder="facturacion@empresa.cl" className="h-9" />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Sitio Web</Label>
                          <Input name="website" type="url" placeholder="https://www.empresa.cl" className="h-9" />
                        </div>
                        <div className="space-y-1.5 md:col-span-2">
                          <Label className="text-xs font-medium">Notas</Label>
                          <Textarea name="notes" placeholder="Observaciones internas..." className="min-h-[60px] resize-none" rows={2} />
                        </div>
                      </div>
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            )
          })}
          {/* createCompany() decide el status leyendo "plan_type", no "status" --
              este campo debe llamarse asi para que las empresas nuevas
              efectivamente entren en periodo de prueba. */}
          <input type="hidden" name="plan_type" value="trial" />
        </form>

        <div className="flex justify-end gap-2 px-6 py-4 border-t border-border">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isCreating}>Cancelar</Button>
          <Button onClick={() => document.querySelector("form")?.requestSubmit()} disabled={isCreating} className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white">
            {isCreating ? <><Loader2Icon className="h-4 w-4 mr-2 animate-spin" /> Creando...</> : <><CheckCircleIcon className="h-4 w-4 mr-2" /> Crear Empresa</>}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
