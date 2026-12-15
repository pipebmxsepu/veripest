import { getServiceDocumentContext, readServicePdf } from "@/lib/service-documents-server"

export async function GET(_request: Request, { params }: { params: Promise<{ executionId: string; kind: string }> }) {
  const { executionId, kind } = await params
  if (kind !== "invoice" && kind !== "certificate") return new Response(null, { status: 404 })
  const context = await getServiceDocumentContext(executionId)
  if (!context) return new Response(null, { status: 404 })
  const { supabase, execution, income } = context
  try {
    const document = kind === "certificate"
      ? await readServicePdf(supabase, execution.certificate_object_path, execution.certificate_url)
      : await readServicePdf(supabase, income?.invoice_object_path, income?.invoice_url)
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
