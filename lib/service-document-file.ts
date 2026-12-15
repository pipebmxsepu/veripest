export const SERVICE_DOCUMENT_BUCKET = "service-documents"
export const MAX_SERVICE_PDF_BYTES = 10 * 1024 * 1024

export function serviceDocumentLink(executionId: string, kind: "invoice" | "certificate") {
  return `/api/service-documents/${executionId}/${kind}`
}

export function isServiceDocumentLink(url: unknown): url is string {
  return typeof url === "string" && (/^https:\/\//i.test(url) || /^\/api\/service-documents\/[0-9a-f-]{36}\/(invoice|certificate)$/.test(url))
}
