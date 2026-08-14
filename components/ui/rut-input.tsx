"use client"

import { Input } from "@/components/ui/input"
import type * as React from "react"
import { cn } from "@/lib/utils"
import { type InputHTMLAttributes, forwardRef, useState, useEffect } from "react"
import { validateRut, formatRut, cleanRut } from "@/lib/rut-validator"

export interface RutInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  onChange?: (value: string) => void
  onValidChange?: (isValid: boolean) => void
}

const RutInput = forwardRef<HTMLInputElement, RutInputProps>(
  ({ className, onChange, onValidChange, value: propValue, defaultValue, ...props }, ref) => {
    // Los dialogos de edicion pasan defaultValue (patron de formulario no
    // controlado), pero solo se leia "value" -- el campo RUT siempre
    // aparecia vacio al editar, con riesgo de borrar el RUT guardado al
    // enviar el formulario. Se usa defaultValue como valor inicial cuando
    // no viene "value" (controlado).
    const [displayValue, setDisplayValue] = useState<string>(() =>
      defaultValue ? formatRut(String(defaultValue)) : "",
    )
    const [isValid, setIsValid] = useState<boolean | null>(() => {
      const initial = defaultValue ? String(defaultValue) : ""
      return initial.includes("-") ? validateRut(initial) : null
    })
    const [touched, setTouched] = useState(false)

    useEffect(() => {
      if (propValue) {
        const strValue = String(propValue)
        setDisplayValue(formatRut(strValue))

        if (strValue.includes("-")) {
          const valid = validateRut(strValue)
          setIsValid(valid)
          onValidChange?.(valid)
        }
      }
    }, [propValue, onValidChange])

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value

      const filtered = value.replace(/[^0-9kK-]/g, "")

      let processedValue = filtered
      if (filtered.length > 1 && !filtered.includes("-")) {
        // If user has typed more than 8 characters without hyphen, add it automatically
        if (filtered.length >= 8) {
          processedValue = filtered.slice(0, -1) + "-" + filtered.slice(-1)
        }
      }

      const cleaned = cleanRut(processedValue)
      const formatted = formatRut(processedValue)

      setDisplayValue(formatted)

      if (cleaned.includes("-")) {
        const valid = validateRut(cleaned)
        setIsValid(valid)
        onValidChange?.(valid)
        onChange?.(cleaned)
      } else {
        setIsValid(null)
        onValidChange?.(false)
        onChange?.(cleaned)
      }
    }

    const handleBlur = () => {
      setTouched(true)
    }

    return (
      <div className="relative">
        <Input
          type="text"
          maxLength={12}
          value={displayValue}
          onChange={handleChange}
          onBlur={handleBlur}
          className={cn(
            "text-sm",
            touched && isValid === false && "border-red-500 focus-visible:ring-red-500",
            touched && isValid === true && "border-green-500 focus-visible:ring-green-500",
            className,
          )}
          placeholder="12345678-9"
          {...props}
          ref={ref}
        />
        {touched && isValid === false && <p className="text-xs text-red-500 mt-1">RUT inválido. Formato: 12345678-9</p>}
        {touched && isValid === true && <p className="text-xs text-green-600 mt-1">RUT válido</p>}
      </div>
    )
  },
)
RutInput.displayName = "RutInput"

export { RutInput }
