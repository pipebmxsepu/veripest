export type Company = {
  id: string
  // Información básica de la empresa
  name: string
  rut: string
  razon_social: string

  // Información de contacto
  contact_name: string
  contact_phone: string
  contact_email: string

  // Ubicación
  region: string
  city: string
  address: string

  // Información legal
  legal_representative: string
  legal_representative_rut: string

  // Información comercial y administrativa
  company_size: "micro" | "pequeña" | "mediana" | "grande" | null
  industry_focus: "residencial" | "comercial" | "industrial" | "mixto" | null
  service_areas: string[] | null // Array de comunas/zonas donde operan

  // Plan y facturación
  plan_id: string | null
  billing_email: string | null // Puede ser diferente al email de contacto

  // Estado y metadatos
  status: "active" | "suspended" | "inactive" | "trial"
  trial_ends_at: string | null
  created_at: string
  updated_at: string

  // Información adicional
  website: string | null
  notes: string | null // Para observaciones internas del admin global
}
