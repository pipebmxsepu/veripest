import { Suspense } from "react"
import { notFound } from "next/navigation"
import { getCertificateData } from "@/actions/certificates"
import CertificatesView from "./components/certificates-view"

export const dynamic = "force-dynamic"

export default async function CertificatesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <Suspense fallback={<div className="p-8">Cargando certificados...</div>}>
      <CertificatesContent serviceId={id} />
    </Suspense>
  )
}

async function CertificatesContent({ serviceId }: { serviceId: string }) {
  // Get execution ID from service
  const { data: execution } = await getCertificateData(serviceId)

  if (!execution) {
    notFound()
  }

  return <CertificatesView serviceId={serviceId} />
}
