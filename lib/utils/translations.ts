export function translateServiceFrequency(frequency: string | null): string {
  if (!frequency) return "No definida"

  const translations: Record<string, string> = {
    monthly: "Mensual",
    bimonthly: "Bimensual",
    quarterly: "Trimestral",
    four_monthly: "Cuatrimestral",
    semiannual: "Semestral",
    annual: "Anual",
    on_demand: "Por demanda",
    not_defined: "No definida",
  }

  return translations[frequency] || frequency
}

export function translateClientType(type: string | null): string {
  if (!type) return "No especificado"

  const translations: Record<string, string> = {
    residential: "Residencial",
    commercial: "Comercial",
    industrial: "Industrial",
    public: "Público",
  }

  return translations[type] || type
}
