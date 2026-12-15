const emailAddress = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i

export function parseEmailRecipients(value: string): { addresses: string[]; error?: string } {
  if (typeof value !== "string" || value.length > 4000) {
    return { addresses: [], error: "Ingresa un máximo de 10 correos válidos." }
  }
  const addresses = [...new Set(value.split(/[,;\r\n]+/).map(item => item.trim().toLowerCase()).filter(Boolean))]
  if (addresses.length === 0) return { addresses, error: "Ingresa al menos un correo de destino." }
  if (addresses.length > 10) return { addresses: [], error: "Ingresa un máximo de 10 correos de destino." }
  if (addresses.some(address => address.length > 254 || !emailAddress.test(address))) {
    return { addresses: [], error: "Revisa los correos de destino. Sepáralos con comas o punto y coma." }
  }
  return { addresses }
}

export type ServiceDocumentKind = "certificate" | "invoice" | "both"

export function groupServiceDocumentRecipients(certificate: string[], invoice: string[]) {
  const invoiceAddresses = new Set(invoice)
  const certificateAddresses = new Set(certificate)
  return [
    ...certificate.map(to => ({ to, kind: (invoiceAddresses.has(to) ? "both" : "certificate") as ServiceDocumentKind })),
    ...invoice.filter(to => !certificateAddresses.has(to)).map(to => ({ to, kind: "invoice" as const })),
  ]
}
