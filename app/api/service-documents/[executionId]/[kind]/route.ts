import { SERVICE_DOCUMENT_BUCKET } from "@/lib/service-document-file"
import { getServiceDocumentContext, ownsServiceDocumentPath, readServicePdf } from "@/lib/service-documents-server"

const DOWNLOAD_URL_TTL_SECONDS = 60

export async function GET(_request: Request, { params }: { params: Promise<{ executionId: string; kind: string }> }) {
  const { executionId, kind } = await params
  if (kind !== "invoice" && kind !== "certificate") return new Response(null, { status: 404 })
  const context = await getServiceDocumentContext(executionId)
  if (!context) return new Response(null, { status: 404 })
  const { supabase, execution, income } = context
  const path = kind === "certificate" ? execution.certificate_object_path : income?.invoice_object_path

  try {
    if (path) {
      if (!ownsServiceDocumentPath(path, context.companyId, executionId)) return new Response(null, { status: 404 })

      const { data, error } = await supabase.storage.from(SERVICE_DOCUMENT_BUCKET)
        .createSignedUrl(path, DOWNLOAD_URL_TTL_SECONDS)
      if (error || !data?.signedUrl) return new Response(null, { status: 404 })

      return new Response(null, {
        status: 303,
        headers: {
          Location: data.signedUrl,
          "Cache-Control": "private, no-store",
          "Referrer-Policy": "no-referrer",
        },
      })
    }

    const oldUrl = kind === "certificate" ? execution.certificate_url : income?.invoice_url
    const document = await readServicePdf(supabase, null, oldUrl)
    return new Response(document, { headers: {
      "Content-Type": "application/pdf",
      "Cache-Control": "private, no-store",
      "Content-Disposition": `inline; filename="${kind === "certificate" ? "Certificado" : "Factura"}.pdf"`,
      "X-Content-Type-Options": "nosniff",
    } })
  } catch {
    return new Response(null, { status: 404 })
  }
}
