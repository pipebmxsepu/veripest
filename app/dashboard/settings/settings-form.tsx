"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/use-toast"
import { updateCompanySettings } from "@/actions/company-settings"
import { SaveIcon, Loader2Icon, BuildingIcon, PhoneIcon, MailIcon, MapPinIcon, FileTextIcon, UserIcon } from "lucide-react"

interface CompanyData {
  id: string
  name: string
  rut: string
  razon_social: string
  contact_name: string
  contact_phone: string
  contact_email: string
  region: string
  city: string
  address: string
  legal_representative: string
  legal_representative_rut: string
  website: string | null
}

export function SettingsForm({ company }: { company: CompanyData }) {
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()
  const router = useRouter()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)

    const formData = new FormData(e.currentTarget)
    const result = await updateCompanySettings(formData)

    if (result.success) {
      toast({ title: "Guardado", description: "Configuración actualizada correctamente" })
      router.refresh()
    } else {
      toast({ title: "Error", description: result.error || "No se pudo guardar", variant: "destructive" })
    }

    setSaving(false)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BuildingIcon className="h-5 w-5" />
            Información de la empresa
          </CardTitle>
          <CardDescription>
            Estos datos aparecerán en los certificados PDF y comunicaciones
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="name">Nombre de la empresa</Label>
            <Input id="name" name="name" defaultValue={company.name} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rut">RUT empresa</Label>
            <Input id="rut" name="rut" defaultValue={company.rut} required />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="razon_social">Razón social</Label>
            <Input id="razon_social" name="razon_social" defaultValue={company.razon_social} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PhoneIcon className="h-5 w-5" />
            Contacto
          </CardTitle>
          <CardDescription>Información de contacto que verán tus clientes</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="contact_name">Nombre contacto</Label>
            <Input id="contact_name" name="contact_name" defaultValue={company.contact_name} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="contact_phone">Teléfono</Label>
            <Input id="contact_phone" name="contact_phone" defaultValue={company.contact_phone} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="contact_email">Email de contacto</Label>
            <Input id="contact_email" name="contact_email" type="email" defaultValue={company.contact_email} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPinIcon className="h-5 w-5" />
            Dirección
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="region">Región</Label>
            <Input id="region" name="region" defaultValue={company.region} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="city">Ciudad</Label>
            <Input id="city" name="city" defaultValue={company.city} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="address">Dirección</Label>
            <Input id="address" name="address" defaultValue={company.address} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileTextIcon className="h-5 w-5" />
            Información legal
          </CardTitle>
          <CardDescription>Para documentos oficiales y certificados</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="legal_representative">Representante legal</Label>
            <Input id="legal_representative" name="legal_representative" defaultValue={company.legal_representative} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="legal_representative_rut">RUT representante</Label>
            <Input id="legal_representative_rut" name="legal_representative_rut" defaultValue={company.legal_representative_rut} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="website">Sitio web</Label>
            <Input id="website" name="website" defaultValue={company.website || ""} placeholder="https://" />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={saving} className="min-w-[160px]">
          {saving ? (
            <>
              <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
              Guardando...
            </>
          ) : (
            <>
              <SaveIcon className="mr-2 h-4 w-4" />
              Guardar cambios
            </>
          )}
        </Button>
      </div>
    </form>
  )
}
