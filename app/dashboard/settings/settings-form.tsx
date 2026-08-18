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
import { uploadCompanyLogo } from "@/lib/upload-company-logo"
import { uploadCompanyDocument } from "@/lib/upload-company-document"
import { SaveIcon, Loader2Icon, BuildingIcon, PhoneIcon, MailIcon, MapPinIcon, FileTextIcon, UserIcon, ShieldCheckIcon, ImageIcon, PaperclipIcon, ExternalLinkIcon } from "lucide-react"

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
  logo_url: string | null
  sanitary_resolution_number: string | null
  sanitary_resolution_authority: string | null
  sanitary_resolution_date: string | null
  sanitary_resolution_document_url: string | null
  technical_manager_name: string | null
  technical_manager_rut: string | null
  technical_manager_title: string | null
  technical_manager_signature_url: string | null
}

export function SettingsForm({ company }: { company: CompanyData }) {
  const [saving, setSaving] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [logoUrl, setLogoUrl] = useState(company.logo_url || "")
  const [uploadingResolutionDoc, setUploadingResolutionDoc] = useState(false)
  const [resolutionDocUrl, setResolutionDocUrl] = useState(company.sanitary_resolution_document_url || "")
  const [uploadingTechManagerSignature, setUploadingTechManagerSignature] = useState(false)
  const [techManagerSignatureUrl, setTechManagerSignatureUrl] = useState(company.technical_manager_signature_url || "")
  const { toast } = useToast()
  const router = useRouter()

  async function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingLogo(true)
    const url = await uploadCompanyLogo(company.id, file)
    setUploadingLogo(false)
    if (url) {
      setLogoUrl(url)
      toast({ title: "Logo cargado", description: "Se guardará al hacer clic en Guardar cambios" })
    } else {
      toast({ title: "Error", description: "No se pudo subir el logo", variant: "destructive" })
    }
  }

  // Sube el documento real de la resolucion sanitaria (PDF o foto escaneada)
  // -- distinto de los campos de texto de arriba (numero/fecha/autoridad),
  // esto es el archivo en si, para poder mostrarlo si una autoridad lo pide.
  async function handleResolutionDocChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingResolutionDoc(true)
    const url = await uploadCompanyDocument(company.id, "resolucion-sanitaria", file)
    setUploadingResolutionDoc(false)
    if (url) {
      setResolutionDocUrl(url)
      toast({ title: "Documento cargado", description: "Se guardará al hacer clic en Guardar cambios" })
    } else {
      toast({ title: "Error", description: "No se pudo subir el documento", variant: "destructive" })
    }
  }

  // Firma del responsable tecnico -- va en el certificado junto a su nombre
  // y RUT, hoy solo se mostraban esos dos datos sin ninguna firma real.
  async function handleTechManagerSignatureChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingTechManagerSignature(true)
    const url = await uploadCompanyDocument(company.id, "firma-responsable-tecnico", file)
    setUploadingTechManagerSignature(false)
    if (url) {
      setTechManagerSignatureUrl(url)
      toast({ title: "Firma cargada", description: "Se guardará al hacer clic en Guardar cambios" })
    } else {
      toast({ title: "Error", description: "No se pudo subir la firma", variant: "destructive" })
    }
  }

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
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="logo_upload">Logo de la empresa</Label>
            <input type="hidden" name="logo_url" value={logoUrl} />
            <div className="flex items-center gap-3">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt="Logo actual" className="h-14 w-14 object-contain border rounded-md bg-white" />
              ) : (
                <div className="h-14 w-14 flex items-center justify-center border rounded-md bg-muted text-muted-foreground">
                  <ImageIcon className="h-5 w-5" />
                </div>
              )}
              <div>
                <Input id="logo_upload" type="file" accept="image/*" onChange={handleLogoChange} disabled={uploadingLogo} className="max-w-xs" />
                <p className="text-xs text-muted-foreground mt-1">
                  {uploadingLogo ? "Subiendo..." : "Aparece en el encabezado de los certificados PDF"}
                </p>
              </div>
            </div>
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

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheckIcon className="h-5 w-5" />
            Certificación sanitaria
          </CardTitle>
          <CardDescription>
            Resolución sanitaria y responsable técnico que respaldan cada certificado emitido
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="sanitary_resolution_number">N° de resolución sanitaria</Label>
            <Input id="sanitary_resolution_number" name="sanitary_resolution_number"
              defaultValue={company.sanitary_resolution_number || ""} placeholder="Ej: 2506398256" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sanitary_resolution_date">Fecha de la resolución</Label>
            <Input id="sanitary_resolution_date" name="sanitary_resolution_date" type="date"
              defaultValue={company.sanitary_resolution_date || ""} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="sanitary_resolution_authority">Autoridad emisora</Label>
            <Input id="sanitary_resolution_authority" name="sanitary_resolution_authority"
              defaultValue={company.sanitary_resolution_authority || ""}
              placeholder="Ej: S. S. Región del Libertador Gral. Bernardo O'Higgins" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="technical_manager_name">Responsable técnico</Label>
            <Input id="technical_manager_name" name="technical_manager_name"
              defaultValue={company.technical_manager_name || ""} placeholder="Nombre completo" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="technical_manager_rut">RUT responsable técnico</Label>
            <Input id="technical_manager_rut" name="technical_manager_rut"
              defaultValue={company.technical_manager_rut || ""} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="technical_manager_title">Título profesional</Label>
            <Input id="technical_manager_title" name="technical_manager_title"
              defaultValue={company.technical_manager_title || ""} placeholder="Ej: Ingeniero Agrónomo" />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="tech_manager_signature_upload">Firma del responsable técnico</Label>
            <input type="hidden" name="technical_manager_signature_url" value={techManagerSignatureUrl} />
            <div className="flex items-center gap-3">
              {techManagerSignatureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={techManagerSignatureUrl} alt="Firma actual" className="h-14 w-28 object-contain border rounded-md bg-white" />
              ) : (
                <div className="h-14 w-28 flex items-center justify-center border rounded-md bg-muted text-muted-foreground text-xs">
                  Sin firma
                </div>
              )}
              <div>
                <Input
                  id="tech_manager_signature_upload"
                  type="file"
                  accept="image/*"
                  onChange={handleTechManagerSignatureChange}
                  disabled={uploadingTechManagerSignature}
                  className="max-w-xs"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {uploadingTechManagerSignature ? "Subiendo..." : "Aparece junto a su firma en cada certificado"}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="resolution_doc_upload">Documento de la resolución sanitaria</Label>
            <input type="hidden" name="sanitary_resolution_document_url" value={resolutionDocUrl} />
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {resolutionDocUrl && (
                <a
                  href={resolutionDocUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-md border bg-muted/40 px-3 py-2 text-sm font-medium hover:bg-muted"
                >
                  <PaperclipIcon className="h-4 w-4" />
                  Ver documento actual
                  <ExternalLinkIcon className="h-3.5 w-3.5" />
                </a>
              )}
              <Input
                id="resolution_doc_upload"
                type="file"
                accept="application/pdf,image/*"
                onChange={handleResolutionDocChange}
                disabled={uploadingResolutionDoc}
                className="max-w-xs"
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {uploadingResolutionDoc
                ? "Subiendo..."
                : "Guarda el PDF o foto de la resolución para trazabilidad — queda disponible para mostrarla cuando la pidan"}
            </p>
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
