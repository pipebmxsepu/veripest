function cleanRut(rut: string): string {
  // Remove dots, spaces, and normalize hyphens
  return rut.replace(/\./g, "").replace(/\s/g, "").replace(/‐/g, "-").toUpperCase()
}

function validateRut(rut: string): boolean {
  // Clean the RUT first
  const cleanedRut = cleanRut(rut)

  console.log("[v0] Validating RUT:", { original: rut, cleaned: cleanedRut })

  // Check format: numbers followed by hyphen and check digit
  if (!/^[0-9]+-[0-9kK]$/.test(cleanedRut)) {
    console.log("[v0] RUT format invalid")
    return false
  }

  const parts = cleanedRut.split("-")
  const number = parts[0]
  const dv = parts[1].toUpperCase()

  const calculatedDv = rutCalculate(number)
  const isValid = dv === calculatedDv

  console.log("[v0] RUT validation result:", { number, dv, calculatedDv, isValid })

  return isValid
}

function rutCalculate(rut: string): string {
  const number = Number.parseInt(rut, 10)

  // Reverse the number and calculate
  let sum = 0
  let multiplier = 2

  for (let i = rut.length - 1; i >= 0; i--) {
    sum += Number.parseInt(rut[i]) * multiplier
    multiplier = multiplier === 7 ? 2 : multiplier + 1
  }

  const remainder = sum % 11
  const result = 11 - remainder

  return result === 11 ? "0" : result === 10 ? "K" : result.toString()
}

function formatRut(rut: string): string {
  const cleaned = cleanRut(rut)

  // If it doesn't have a hyphen, we can't format it properly
  if (!cleaned.includes("-")) {
    return rut
  }

  const parts = cleaned.split("-")
  const number = parts[0]
  const dv = parts[1]

  // Format the number part with dots
  const formatted = number.replace(/\B(?=(\d{3})+(?!\d))/g, ".")

  return `${formatted}-${dv}`
}

export { validateRut, formatRut, cleanRut }
