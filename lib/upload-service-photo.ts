import { createClient } from "@/lib/supabase/client"

const BUCKET = "service-photos"

export async function uploadServicePhoto(
  serviceExecutionId: string,
  file: File
): Promise<string | null> {
  const supabase = createClient()
  const ext = file.name.split(".").pop() || "jpg"
  const path = `${serviceExecutionId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false })

  if (error) {
    console.error("Photo upload failed:", error.message)
    return null
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return data?.publicUrl || null
}

export async function deleteServicePhoto(publicUrl: string): Promise<boolean> {
  const marker = `/object/public/${BUCKET}/`
  const idx = publicUrl.indexOf(marker)
  if (idx === -1) return false
  const path = publicUrl.slice(idx + marker.length)

  const supabase = createClient()
  const { error } = await supabase.storage.from(BUCKET).remove([path])
  if (error) {
    console.error("Photo delete failed:", error.message)
    return false
  }
  return true
}

export async function uploadServicePhotoFromDataURL(
  serviceExecutionId: string,
  dataUrl: string,
  fileName: string
): Promise<string | null> {
  const res = await fetch(dataUrl)
  const blob = await res.blob()
  const ext = fileName.split(".").pop() || "jpg"
  const file = new File([blob], `${Date.now()}.${ext}`, { type: blob.type })
  return uploadServicePhoto(serviceExecutionId, file)
}
