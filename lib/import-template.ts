// Definiciones compartidas entre el generador de plantilla y el parser de
// importacion masiva (actions/import.ts). Un solo lugar para nombres de
// columnas y categorias de servicio evita que se desincronicen.

export const SERVICE_CATEGORIES = [
  { value: "desratizacion", label: "Desratización" },
  { value: "desinsectacion", label: "Desinsectación" },
  // Monitoreo por dispositivo fisico (ej. Equipo TUV) -- categoria propia,
  // distinta de "desinsectacion" (tratamiento de area/quimico). Antes
  // compartian el mismo valor y el sistema no tenia forma de distinguirlos.
  { value: "desinsectacion_tuv", label: "Monitoreo TUV" },
  { value: "control_aves", label: "Control de Aves" },
  { value: "higienizado", label: "Higienizado" },
  { value: "sanitizacion", label: "Sanitización" },
  { value: "exclusion_plagas", label: "Exclusión de Plagas" },
] as const

export const SERVICE_CATEGORY_VALUES = SERVICE_CATEGORIES.map((c) => c.value)

export function normalizeServiceCategory(input: string): string | null {
  const raw = input.trim().toLowerCase()
  const byValue = SERVICE_CATEGORIES.find((c) => c.value === raw)
  if (byValue) return byValue.value
  const byLabel = SERVICE_CATEGORIES.find((c) => c.label.toLowerCase() === raw)
  return byLabel ? byLabel.value : null
}

export const CLIENTS_SHEET = "Clientes"
export const LOCATIONS_SHEET = "Sedes"
export const DEVICES_SHEET = "Dispositivos"

export const CLIENTS_HEADERS = [
  "Nombre del Cliente*",
  "RUT",
  "Persona de Contacto",
  "Email de Contacto",
  "Teléfono de Contacto",
  "Dirección",
  "Ciudad",
  "Región",
] as const

export const LOCATIONS_HEADERS = [
  "Cliente (nombre exacto)*",
  "Nombre de la Sede*",
  "Dirección*",
  "Ciudad",
  "Región",
  "Persona de Contacto",
  "Teléfono de Contacto",
] as const

export const DEVICES_HEADERS = [
  "Cliente (nombre exacto)*",
  "Sede (nombre exacto)*",
  "Número de Dispositivo*",
  "Nombre del Dispositivo",
  "Categoría de Servicio*",
  "Tipo de Dispositivo*",
  "Ubicación/Detalle",
] as const

export const CLIENTS_EXAMPLE_ROW = [
  "Supermercados Ejemplo SpA",
  "76.123.456-7",
  "Juan Pérez",
  "juan.perez@ejemplo.cl",
  "+56 9 1234 5678",
  "Av. Siempre Viva 123",
  "Santiago",
  "Metropolitana",
]

export const LOCATIONS_EXAMPLE_ROW = [
  "Supermercados Ejemplo SpA",
  "Sucursal Centro",
  "Av. Siempre Viva 123",
  "Santiago",
  "Metropolitana",
  "María González",
  "+56 9 8765 4321",
]

export const DEVICES_EXAMPLE_ROW = [
  "Supermercados Ejemplo SpA",
  "Sucursal Centro",
  "EC-001",
  "Estación bodega 1",
  "Desratización",
  "Estación de Cebo",
  "Bodega, pared norte",
]

export const INSTRUCTIONS_LINES = [
  "Cómo usar esta plantilla",
  "",
  "1. Completa la hoja 'Clientes' con tus clientes actuales. Solo 'Nombre del Cliente' es obligatorio.",
  "2. Completa la hoja 'Sedes'. La columna 'Cliente (nombre exacto)' debe coincidir letra por letra con un nombre de la hoja Clientes.",
  "3. Completa la hoja 'Dispositivos' (opcional). 'Cliente' y 'Sede' deben coincidir exactamente con las hojas anteriores.",
  "4. La 'Categoría de Servicio' debe ser una de: Desratización, Desinsectación, Control de Aves, Higienizado, Sanitización, Exclusión de Plagas.",
  "5. Si el 'Tipo de Dispositivo' no existe todavía en tu cuenta, se creará automáticamente.",
  "6. No cambies los nombres de las hojas ni de las columnas.",
  "7. Elimina la fila de ejemplo antes de subir el archivo (o déjala, será ignorada si el nombre de cliente contiene 'Ejemplo').",
]
