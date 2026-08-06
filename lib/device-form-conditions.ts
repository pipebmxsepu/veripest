// Evaluacion de los campos condicionales de los formularios de inspeccion.
//
// Existia duplicada en dos lugares: el formulario del tecnico y el del portal
// administrativo, donde el usuario revisa y corrige lo que registro el tecnico.
// Las dos copias se desincronizaron: la del administrativo no reconocia los
// operadores not:, not_in: ni in:, y al no reconocerlos caia al comparador de
// igualdad. Evaluaba literalmente depValue === "not:Extraviada", que nunca es
// verdadero, asi que esos campos no se renderizaban nunca.
//
// El efecto practico: en Captura Viva, Captura Viva con Lamina y Trampa de
// Golpe habia 3 campos invisibles en el portal administrativo, mas los que
// dependian de ellos. Un supervisor revisando el servicio no podia ver ni
// corregir si el tecnico habia repuesto el cebo.
//
// Al ser el mismo codigo, no pueden volver a separarse.

export type ConditionalField = {
  conditional_on?: string | null
  conditional_value?: string | null
}

/**
 * Operadores soportados en conditional_value:
 *
 *   any            el campo del que depende ya fue respondido
 *   gt:N           mayor que N (numerico)
 *   not:VALOR      distinto de VALOR
 *   in:A,B         el valor es uno de la lista
 *   not_in:A,B     el valor no esta en la lista
 *   includes:V     el multiselect contiene V
 *   true / false   booleano
 *   (cualquier otro texto)  igualdad exacta
 */
export function evaluateCondition(
  depField: string,
  condValue: string,
  formData: Record<string, unknown>,
): boolean {
  const depValue = formData[depField]

  if (condValue === "any") return depValue !== undefined && depValue !== null

  if (condValue.startsWith("gt:")) {
    return Number(depValue ?? 0) > Number(condValue.slice(3))
  }

  if (condValue.startsWith("not:")) {
    return String(depValue ?? "") !== condValue.slice(4)
  }

  if (condValue.startsWith("includes:")) {
    const needle = condValue.slice(9)
    if (Array.isArray(depValue)) return depValue.includes(needle)
    return String(depValue ?? "") === needle
  }

  if (condValue.startsWith("not_in:")) {
    return !condValue.slice(7).split(",").includes(String(depValue ?? ""))
  }

  if (condValue.startsWith("in:")) {
    return condValue.slice(3).split(",").includes(String(depValue ?? ""))
  }

  if (condValue === "true") return depValue === true
  if (condValue === "false") return depValue === false

  return String(depValue ?? "") === condValue
}

/**
 * Un campo sin conditional_on siempre se muestra.
 *
 * conditional_on admite condiciones compuestas separadas por && o ||, con los
 * valores correspondientes separados igual en conditional_value. Ejemplo:
 *   conditional_on:    "estado&&unidad_operativa"
 *   conditional_value: "Captura&&true"
 */
export function isFieldVisible(field: ConditionalField, formData: Record<string, unknown>): boolean {
  if (!field.conditional_on) return true

  const evalPart = (parts: string[], values: string[], i: number) =>
    evaluateCondition(parts[i].trim(), (values[i] || "any").trim(), formData)

  if (field.conditional_on.includes("&&")) {
    const parts = field.conditional_on.split("&&")
    const values = field.conditional_value?.split("&&") || []
    return parts.every((_, i) => evalPart(parts, values, i))
  }

  if (field.conditional_on.includes("||")) {
    const parts = field.conditional_on.split("||")
    const values = field.conditional_value?.split("||") || []
    return parts.some((_, i) => evalPart(parts, values, i))
  }

  return evaluateCondition(field.conditional_on, field.conditional_value || "any", formData)
}
