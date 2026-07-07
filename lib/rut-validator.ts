function cleanRut(rut: string): string {
  // Remove dots, spaces, and normalize hyphens
  return rut.replace(/\./g, "").replace(/\s/g, "").replace(/‐/g, "-").toUpperCase()
}

function validateRut(rut: string): boolean {
  // Clean the RUT first
  const cleanedRut = cleanRut(rut)

  // Check format: numbers followed by hyphen and check digit
  if (!/^[0-9]+-[0-9kK]$/.test(cleanedRut)) {
    return false
  }

  const parts = cleanedRut.split("-")
  const number = parts[0]
  const dv = parts[1].toUpperCase()

  const calculatedDv = rutCalculate(number)
  return dv === calculatedDv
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
  if (!rut) return ""

  const cleaned = cleanRut(rut)

  let number: string
  let dv: string

  if (cleaned.includes("-")) {
    const parts = cleaned.split("-")
    number = parts[0]
    dv = parts[1]
  } else {
    // No hyphen: assume the last character is the check digit
    const raw = cleaned.replace(/[^0-9kK]/g, "")
    if (raw.length < 2) return rut
    number = raw.slice(0, -1)
    dv = raw.slice(-1)
  }

  // Format the number part with dots
  const formatted = number.replace(/\B(?=(\d{3})+(?!\d))/g, ".")

  return `${formatted}-${dv}`
}

export { validateRut, formatRut, cleanRut }
