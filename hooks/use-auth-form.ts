"use client"

import { useState, useCallback } from "react"
import { loginAction } from "@/actions/auth"

interface FormData {
  email: string
  password: string
}

interface FormErrors {
  email?: string
  password?: string
  general?: string
}

export function useAuthForm() {
  const [formData, setFormData] = useState<FormData>({
    email: "",
    password: "",
  })
  const [errors, setErrors] = useState<FormErrors>({})
  const [isLoading, setIsLoading] = useState(false)

  const updateField = useCallback(
    (field: keyof FormData, value: string) => {
      setFormData((prev) => ({ ...prev, [field]: value }))
      // Clear field error when user starts typing
      if (errors[field]) {
        setErrors((prev) => ({ ...prev, [field]: undefined }))
      }
    },
    [errors],
  )

  const validateField = useCallback(
    (field: keyof FormData) => {
      const value = formData[field]
      let error: string | undefined

      switch (field) {
        case "email":
          if (!value) {
            error = "El correo electrónico es requerido"
          } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
            error = "Ingresa un correo electrónico válido"
          }
          break
        case "password":
          if (!value) {
            error = "La contraseña es requerida"
          } else if (value.length < 6) {
            error = "La contraseña debe tener al menos 6 caracteres"
          }
          break
      }

      setErrors((prev) => ({ ...prev, [field]: error }))
      return !error
    },
    [formData],
  )

  const validateForm = useCallback(() => {
    const emailValid = validateField("email")
    const passwordValid = validateField("password")
    return emailValid && passwordValid
  }, [validateField])

  const handleSubmit = useCallback(
    async (onSuccess: (destination: string) => void) => {
      console.log("[v0] Login form submitted")

      if (!validateForm()) {
        console.log("[v0] Form validation failed")
        return
      }

      setIsLoading(true)
      setErrors({})

      try {
        console.log("[v0] Calling server action for login")
        const result = await loginAction(formData.email, formData.password)

        // If we get here, there was an error (successful logins redirect before returning)
        if (result?.error) {
          console.log("[v0] Server action returned error:", result.error)
          setErrors({
            general:
              result.error === "Invalid login credentials"
                ? "Credenciales incorrectas. Verifica tu email y contraseña."
                : result.error,
          })
          setIsLoading(false)
        }
      } catch (error) {
        console.error("[v0] Unexpected error:", error)
        setErrors({ general: "Error inesperado. Inténtalo nuevamente." })
        setIsLoading(false)
      }
    },
    [formData, validateForm],
  )

  return {
    formData,
    errors,
    isLoading,
    updateField,
    validateField,
    handleSubmit,
  }
}
