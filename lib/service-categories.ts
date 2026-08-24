export const SERVICE_CATEGORY_LABELS: Record<string, string> = {
  desratizacion: "Desratización",
  desratización: "Desratización",
  desinsectacion: "Desinsectación",
  desinsectación: "Desinsectación",
  desinsectacion_quimica: "Desinsectación Química",
  desinsectacion_tuv: "Monitoreo TUV",
  higienizacion: "Higienización",
  higienizado: "Higienización",
  sanitizacion: "Sanitización",
  sanitización: "Sanitización",
  aves: "Control de Aves",
  exclusion: "Exclusión",
  exclusión: "Exclusión",
}

export function formatServiceCategories(categories: string[] | undefined | null): string {
  if (!categories || categories.length === 0) return ""
  return categories
    .map((c) => SERVICE_CATEGORY_LABELS[c.toLowerCase()] || c.charAt(0).toUpperCase() + c.slice(1))
    .join(", ")
}

export function formatServiceCategory(category: string | undefined | null): string {
  if (!category) return "Servicio"
  return SERVICE_CATEGORY_LABELS[category.toLowerCase()] || category.charAt(0).toUpperCase() + category.slice(1)
}
