export interface CertificateData {
  // Company info
  companyName: string
  companyRUT: string
  companyAddress: string
  companyPhone: string
  companyEmail: string
  companyLogo?: string

  // Resolucion sanitaria y responsable tecnico -- exigidos por la
  // competencia en cada certificado, antes no existian en el modelo de
  // datos en absoluto.
  sanitaryResolution?: {
    number: string
    authority: string
    date: string | null
  }
  technicalManager?: {
    name: string
    rut: string
    title: string
    signature?: string
  }
  legalRepresentative?: {
    name: string
    rut: string
  }

  // Certificate info
  isDraft?: boolean
  folioNumber: string
  serviceDate: string
  expirationDate: string

  // Client/Property info
  clientName: string
  clientRUT: string
  requestedByName: string
  requesterRUT?: string
  requesterAddress?: string
  propertyAddress: string
  propertyOwner: string
  propertyOwnerAddress: string
  propertyType: string

  // Diagnostico previo -- especies a controlar y grado de infestacion,
  // se ingresan por servicio (EditServiceModal). Antes no se capturaban.
  pestSpecies?: string
  infestationGrade?: string

  // Service info
  serviceType: string
  treatmentType: string
  serviceCategoryNames: string[]
  areasTreated: string[]
  treatmentDate: string

  // Treatment details, agrupados por tratamiento (Desratización,
  // Higienización, etc.) cuando el producto tiene categoria conocida.
  productApplications: ProductApplication[]
  productApplicationsByTreatment: { treatmentName: string; products: ProductApplication[] }[]

  // Observations
  observations: string
  recommendations: string

  // Tiempo de reingreso por tratamiento de área (Desinsectación química /
  // Higienizado / Sanitizado). Informacion de seguridad para el cliente --
  // antes se guardaba pero nunca llegaba al certificado.
  reentryTimes: { treatmentName: string; minutes: number }[]

  // Verificacion GPS de que el tecnico estuvo fisicamente en el lugar.
  // Se captura en scheduled_services.start_latitude/longitude pero antes
  // nunca se mostraba en el documento que recibe el cliente.
  gpsVerification?: {
    latitude: number
    longitude: number
    accuracyMeters: number | null
    timestamp: string | null
  }
  gpsVerificationEnd?: {
    latitude: number
    longitude: number
    timestamp: string | null
  }

  // Signatures
  technicianName: string
  technicianTitle: string
  technicianRUT?: string
  technicianSignature?: string
  // Nombre de la persona que firmo por el cliente (execution.client_name_signed)
  // -- distinto de clientName, que es la razon social/nombre de fantasia
  // del cliente. La firma de "Recibe" debe mostrar quien firmo, no el
  // nombre de la empresa.
  clientSignerName: string
  clientSignerRUT?: string
  clientPosition: string
  clientSignature?: string

  // QR verification
  qrCodeUrl: string
}

interface ProductApplication {
  productName: string
  brand: string
  ispRegistry: string
  presentation: string
  dose: string
  activeIngredient: string
  concentration: string
  quantity: string
  applicationArea: string
  applicationMethod: string
  targetPest: string
}

export interface DetailedCertificateData extends CertificateData {
  // Solo dispositivos fisicos (estaciones de cebo, trampas, Equipo TUV).
  // Antes los tratamientos de area (Desinsectacion quimica / Higienizado /
  // Sanitizado) tambien vivian aca, con la mayoria de las columnas en
  // blanco porque no tienen dispositivo -- ahora tienen su propia tabla
  // (areaTreatments) con columnas que si les aplican.
  deviceInspections: DeviceInspectionRow[]
  areaTreatments: AreaTreatmentRow[]

  // Especies capturadas en esta visita, agregadas por especie -- para el
  // gráfico de torta del Certificado Detallado.
  speciesCaptured: { species: string; count: number }[]

  // Comparacion con la visita completada anterior en la misma sede (si
  // existe). null cuando es la primera visita o la anterior no tuvo
  // dispositivos inspeccionados -- el certificado omite la comparacion en
  // ese caso, no muestra un "0% vs 0%" enganoso.
  activityHistory?: { date: string; detected: number; inspected: number }[]

  previousVisit: {
    date: string
    stationsPresentPct: number
    activityPct: number
    operationalPct: number
  } | null
}

export interface DeviceInspectionRow {
  date: string
  area: string
  perimeter: string
  deviceCode: string
  technician: string
  stationType: string
  stationPresent: boolean | null
  activityPresent: boolean | null
  consumptionPercentage: number | null
  conservationState: string
  baitRepositioned: boolean
  baitRepositionedCount: number
  baitGramsReplaced: number
  cableReplaced: boolean
  cableReplacedCount: number
  maintenanceType: string
  stationOperational: boolean | null
  notes: string
  // Fotos de la unidad (data URLs o URLs), extraidas de los campos
  // dinamicos tipo "photo" del formulario del tecnico. Puede venir vacio
  // -- solo algunos tipos de dispositivo tienen un campo de foto
  // configurado hoy.
  photos: string[]
}

// Tratamientos de area (Desinsectacion quimica / Higienizado / Sanitizado):
// no tienen un dispositivo fisico, asi que en vez de forzarlos en la
// tabla de estaciones (con columnas como "N° Cebo Repuesto" que no les
// aplican) tienen su propio set de columnas, comun a las 3 categorias.
export interface AreaTreatmentRow {
  date: string
  treatmentName: string // ej. "Control de Chinches" (service_types.name)
  methodology: string
  reentryMinutes: number
  controlledAgent: string // plaga controlada / agentes controlados
  safetyMeasure: string // señalizacion / evacuacion del area, texto libre
  notes: string
}
