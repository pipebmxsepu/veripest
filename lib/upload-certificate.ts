import { createClient } from "@/lib/supabase/client"

const BUCKET = "certificates"

export async function uploadCertificatePDF(
  executionId: string,
  blob: Blob,
  fileName: string
): Promise<string | null> {
  const supabase = createClient()
  const path = `${executionId}/${fileName}`

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: "application/pdf", upsert: true })

  if (error) {
    console.error("Certificate upload failed:", error.message)
    return null
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return data?.publicUrl || null
}
