export interface CertificateData {
  // Company info
  companyName: string
  companyRUT: string
  companyAddress: string
  companyPhone: string
  companyEmail: string
  companyLogo?: string

  // Certificate info
  folioNumber: string
  serviceDate: string
  expirationDate: string

  // Client/Property info
  clientName: string
  propertyAddress: string
  propertyOwner: string
  propertyOwnerAddress: string
  propertyType: string

  // Service info
  serviceType: string
  treatmentType: string
  areasTreated: string[]
  treatmentDate: string

  // Treatment details
  productApplications: ProductApplication[]

  // Observations
  observations: string
  recommendations: string

  // Signatures
  technicianName: string
  technicianTitle: string
  technicianSignature?: string
  clientName: string
  clientPosition: string
  clientSignature?: string

  // QR verification
  qrCodeUrl: string
}

interface ProductApplication {
  productName: string
  activeIngredient: string
  concentration: string
  quantity: string
  applicationMethod: string
  targetPest: string
}

export interface DetailedCertificateData extends CertificateData {
  deviceInspections: DeviceInspectionRow[]
}

export interface DeviceInspectionRow {
  date: string
  area: string
  perimeter: string
  deviceCode: string
  technician: string
  stationType: string
  stationPresent: boolean
  activityPresent: boolean
  consumptionPercentage: number
  conservationState: string
  baitRepositioned: boolean
  baitRepositionedCount: number
  cableReplaced: boolean
  cableReplacedCount: number
  maintenanceType: string
  stationOperational: boolean
  notes: string
}
