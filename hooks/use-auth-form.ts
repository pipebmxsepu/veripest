"use client"

import { useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { ROLE_REDIRECTS } from "@/lib/auth-constants"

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

  const handleSubmit = useCallback(async () => {
    if (!validateForm()) return

    setIsLoading(true)
    setErrors({})

    try {
      const supabase = await createClient()

      const { data, error } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      })

      if (error) {
        setErrors({
          general:
            error.message === "Invalid login credentials"
              ? "Credenciales incorrectas. Verifica tu email y contraseña."
              : error.message,
        })
        setIsLoading(false)
        return
      }

      if (!data.user) {
        setErrors({ general: "Error al iniciar sesión" })
        setIsLoading(false)
        return
      }

      const { data: profile, error: profileError } = await supabase
        .from("user_profiles")
        .select("role")
        .eq("id", data.user.id)
        .single()

      if (profileError || !profile) {
        setErrors({ general: "Error al obtener información del usuario" })
        setIsLoading(false)
        return
      }

      const destination = ROLE_REDIRECTS[profile.role as keyof typeof ROLE_REDIRECTS] || "/dashboard"
      window.location.href = destination
    } catch (error) {
      console.error("Error inesperado al iniciar sesión:", error)
      setErrors({ general: "Error inesperado. Inténtalo nuevamente." })
      setIsLoading(false)
    }
  }, [formData, validateForm])

  return {
    formData,
    errors,
    isLoading,
    updateField,
    validateField,
    handleSubmit,
  }
}
