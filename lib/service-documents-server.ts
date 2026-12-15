import "server-only"

import { createClient } from "@/lib/supabase/server"
import { MAX_SERVICE_PDF_BYTES, SERVICE_DOCUMENT_BUCKET } from "@/lib/service-document-file"

export async function getServiceDocumentContext(executionId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile } = await supabase.from("user_profiles")
    .select("company_id,role,is_active").eq("id", user.id).maybeSingle()
  if (!profile?.is_active || profile.role !== "company_admin" || !profile.company_id) return null

  const { data: execution } = await supabase.from("service_executions")
    .select("id,scheduled_service_id,certificate_generated,certificate_number,certificate_url,certificate_valid_until,certificate_object_path,scheduled_services!inner(company_id,status,scheduled_date)")
    .eq("id", executionId).eq("scheduled_services.company_id", profile.company_id).maybeSingle()
  if (!execution) return null
  const related = execution.scheduled_services
  const service = Array.isArray(related) ? related[0] : related
  if (!service) return null

  const { data: income } = await supabase.from("financial_incomes")
    .select("id,invoice_number,invoice_url,invoice_object_path,document_type")
    .eq("work_order_id", execution.scheduled_service_id).eq("company_id", profile.company_id)
    .order("created_at", { ascending: false }).limit(1).maybeSingle()

  return { supabase, user, companyId: profile.company_id as string, execution, service, income }
}

export function ownsServiceDocumentPath(path: string, companyId: string, executionId: string) {
  return path.startsWith(`${companyId}/${executionId}/`)
    && /^[0-9a-f-]{36}\.pdf$/.test(path.slice(companyId.length + executionId.length + 2))
}

export async function readServicePdf(
  supabase: Awaited<ReturnType<typeof createClient>>,
  path: string | null | undefined,
  oldUrl?: string | null,
) {
  let blob: Blob
  if (path) {
    const { data, error } = await supabase.storage.from(SERVICE_DOCUMENT_BUCKET).download(path)
    if (error || !data) throw new Error("No se pudo leer el PDF guardado.")
    blob = data
  } else {
    const project = process.env.NEXT_PUBLIC_SUPABASE_URL
    if (!oldUrl || !project) throw new Error("Falta el PDF correspondiente.")
    const url = new URL(oldUrl)
    if (url.origin !== new URL(project).origin ||
      !/^\/storage\/v1\/object\/public\/(certificates|invoices|veripest-demo-documents)\/.+/.test(url.pathname)) {
      throw new Error("El documento debe estar almacenado en VeriPest.")
    }
    const response = await fetch(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12000) })
    if (!response.ok || !response.body) throw new Error("No se pudo descargar el PDF original.")
    const reader = response.body.getReader()
    const parts: ArrayBuffer[] = []
    let total = 0
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        total += value.byteLength
        if (total > MAX_SERVICE_PDF_BYTES) throw new Error("El PDF supera el límite de 10 MB.")
        parts.push(Uint8Array.from(value).buffer)
      }
    } finally {
      await reader.cancel()
    }
    blob = new Blob(parts, { type: "application/pdf" })
  }
  if (blob.size > MAX_SERVICE_PDF_BYTES) throw new Error("El PDF supera el límite de 10 MB.")
  if (await blob.slice(0, 5).text() !== "%PDF-") throw new Error("El archivo guardado debe ser un PDF válido.")
  return blob
}
