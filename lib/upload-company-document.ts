import { createClient } from "@/lib/supabase/client"

const BUCKET = "company-documents"

// Documentos legales de la empresa (resolucion sanitaria, etc.) -- mismo
// patron que lib/upload-company-logo.ts pero acepta cualquier tipo de
// archivo (PDF o imagen escaneada), no solo imagenes.
export async function uploadCompanyDocument(companyId: string, kind: string, file: File): Promise<string | null> {
  const supabase = createClient()
  const ext = file.name.split(".").pop() || "pdf"
  const path = `${companyId}/${kind}-${Date.now()}.${ext}`

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false })

  if (error) {
    console.error("Document upload failed:", error.message)
    return null
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return data?.publicUrl || null
}
