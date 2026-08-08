import { createClient } from "@/lib/supabase/client"

const BUCKET = "company-logos"

export async function uploadCompanyLogo(companyId: string, file: File): Promise<string | null> {
  const supabase = createClient()
  const ext = file.name.split(".").pop() || "png"
  const path = `${companyId}/logo-${Date.now()}.${ext}`

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false })

  if (error) {
    console.error("Logo upload failed:", error.message)
    return null
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return data?.publicUrl || null
}
