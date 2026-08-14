"use client"

import { useState, type FormEvent } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Building2Icon, UserIcon, ScaleIcon, SettingsIcon, ChevronDownIcon, Loader2Icon, SaveIcon } from "lucide-react"
import { RutInput } from "@/components/ui/rut-input"
import { updateCompany } from "@/actions/company"
import { useToast } from "@/components/ui/use-toast"
import { REGIONS } from "./company-filters"
import type { Company } from "@/types/company"

interface EditCompanyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  company: Company | null
  onSuccess: () => void
}

export function EditCompanyDialog({ open, onOpenChange, company, onSuccess }: EditCompanyDialogProps) {
  const { toast } = useToast()
  const [isUpdating, setIsUpdating] = useState(false)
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
    // termina (aunque updateCompany devuelva un error), asi que cualquier
    // fallo de validacion borraba los cambios sin guardar del usuario. Se
    // usa onSubmit + preventDefault para evitar el reset automatico de React 19.
    e.preventDefault()
    if (!company) return
    const formData = new FormData(e.currentTarget)
    setIsUpdating(true)
    formData.append("id", company.id)

    try {
      const result = await updateCompany(formData)
      if (result.success) {
        onOpenChange(false)
        toast({ title: "Empresa actualizada", description: "Los cambios se guardaron correctamente." })
        onSuccess()
      } else {
        toast({ title: "Error", description: result.message || "No se pudieron guardar los cambios.", variant: "destructive" })
      }
    } catch {
      toast({ title: "Error", description: "No se pudo conectar con el servidor.", variant: "destructive" })
    } finally {
      setIsUpdating(false)
    }
  }

  if (!company) return null

  const sections = [
    { key: "basics", label: "Datos de la Empresa", icon: Building2Icon, color: "text-emerald-600" },
    { key: "contact", label: "Contacto y Ubicación", icon: UserIcon, color: "text-blue-600" },
    { key: "legal", label: "Información Legal", icon: ScaleIcon, color: "text-purple-600" },
    { key: "config", label: "Configuración", icon: SettingsIcon, color: "text-indigo-600" },
  ]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="pb-4 border-b border-border px-6 pt-6">
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <Building2Icon className="h-5 w-5" /> Editar Empresa
          </DialogTitle>
          <DialogDescription>Modifica los datos de {company.name}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {sections.map((section) => {
            const Icon = section.icon
            return (
              <Collapsible key={section.key} open={openSections[section.key]} onOpenChange={() => toggleSection(section.key)}>
                <CollapsibleTrigger className="w-full">
                  <div className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 rounded-md bg-muted"><Icon className={`h-4 w-4 ${section.color}`} /></div>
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
                          <Input name="name" defaultValue={company.name} className="h-9" required />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">RUT Empresa</Label>
                          <RutInput name="rut" defaultValue={company.rut || ""} className="h-9" />
                        </div>
                        <div className="space-y-1.5 md:col-span-2">
                          <Label className="text-xs font-medium">Razón Social</Label>
                          <Input name="razon_social" defaultValue={company.razon_social || ""} className="h-9" />
                        </div>
                      </div>
                    )}
                    {section.key === "contact" && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Contacto Principal</Label>
                          <Input name="contact_name" defaultValue={company.contact_name} className="h-9" />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Teléfono</Label>
                          <Input name="contact_phone" defaultValue={company.contact_phone} className="h-9" />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Email de Contacto</Label>
                          <Input name="contact_email" type="email" defaultValue={company.contact_email || ""} className="h-9" />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Región</Label>
                          <Select name="region" defaultValue={company.region}>
                            <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {REGIONS.map((r) => (<SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Ciudad</Label>
                          <Input name="city" defaultValue={company.city} className="h-9" />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Dirección</Label>
                          <Input name="address" defaultValue={company.address || ""} className="h-9" />
                        </div>
                      </div>
                    )}
                    {section.key === "legal" && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Representante Legal</Label>
                          <Input name="legal_representative" defaultValue={company.legal_representative || ""} className="h-9" />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">RUT Representante</Label>
                          <RutInput name="legal_representative_rut" defaultValue={company.legal_representative_rut || ""} className="h-9" />
                        </div>
                      </div>
                    )}
                    {section.key === "config" && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Tamaño</Label>
                          <Select name="company_size" defaultValue={company.company_size || ""}>
                            <SelectTrigger className="h-9"><SelectValue placeholder="Selecciona" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="micro">Micro (1-9)</SelectItem>
                              <SelectItem value="pequeña">Pequeña (10-49)</SelectItem>
                              <SelectItem value="mediana">Mediana (50-199)</SelectItem>
                              <SelectItem value="grande">Grande (200+)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Enfoque</Label>
                          <Select name="industry_focus" defaultValue={company.industry_focus || ""}>
                            <SelectTrigger className="h-9"><SelectValue placeholder="Selecciona" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="residencial">Residencial</SelectItem>
                              <SelectItem value="comercial">Comercial</SelectItem>
                              <SelectItem value="industrial">Industrial</SelectItem>
                              <SelectItem value="mixto">Mixto</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Email Facturación</Label>
                          <Input name="billing_email" type="email" defaultValue={company.billing_email || ""} className="h-9" />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Estado</Label>
                          <Select name="status" defaultValue={company.status}>
                            <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="active">Activa</SelectItem>
                              <SelectItem value="trial">En Prueba</SelectItem>
                              <SelectItem value="suspended">Suspendida</SelectItem>
                              <SelectItem value="inactive">Inactiva</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Sitio Web</Label>
                          <Input name="website" type="url" defaultValue={company.website || ""} className="h-9" />
                        </div>
                        <div className="space-y-1.5 md:col-span-2">
                          <Label className="text-xs font-medium">Notas</Label>
                          <Textarea name="notes" defaultValue={company.notes || ""} className="min-h-[60px] resize-none" rows={2} />
                        </div>
                      </div>
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            )
          })}
        </form>

        <div className="flex justify-end gap-2 px-6 py-4 border-t border-border">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isUpdating}>Cancelar</Button>
          <Button onClick={() => document.querySelector("form")?.requestSubmit()} disabled={isUpdating} className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white">
            {isUpdating ? <><Loader2Icon className="h-4 w-4 mr-2 animate-spin" /> Guardando...</> : <><SaveIcon className="h-4 w-4 mr-2" /> Guardar Cambios</>}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
