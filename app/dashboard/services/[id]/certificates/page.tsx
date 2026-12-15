import { redirect } from "next/navigation"

export default async function CertificatesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  redirect(`/dashboard/services/${encodeURIComponent(id)}?tab=certificado`)
}
