"use client"

import { useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"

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
      if (!validateForm()) {
        return
      }

      setIsLoading(true)
      setErrors({})

      try {
        const supabase = createClient()

        // Intentar login
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
          email: formData.email,
          password: formData.password,
        })

        if (authError) {
          console.error("Auth error:", authError)
          setErrors({
            general:
              authError.message === "Invalid login credentials"
                ? "Credenciales incorrectas. Verifica tu email y contraseña."
                : "Error al iniciar sesión. Inténtalo nuevamente.",
          })
          return
        }

        if (!authData.user) {
          setErrors({ general: "Error inesperado al iniciar sesión." })
          return
        }

        // Obtener perfil del usuario
        const { data: profileData, error: profileError } = await supabase
          .from("user_profiles")
          .select("role, full_name")
          .eq("id", authData.user.id)
          .single()

        if (profileError) {
          console.error("Profile error:", profileError)
          setErrors({ general: "Error al cargar el perfil del usuario." })
          return
        }

        if (!profileData) {
          setErrors({ general: "No se encontró información del perfil." })
          return
        }

        // Determinar destino según el rol
        let destination = "/dashboard"

        switch (profileData.role) {
          case "global_admin":
            destination = "/admin/companies"
            break
          case "company_admin":
            destination = "/dashboard"
            break
          case "technician":
            destination = "/technician/calendar"
            break
          default:
            setErrors({ general: `Rol no reconocido: ${profileData.role}` })
            return
        }

        // Llamar callback con destino
        onSuccess(destination)
      } catch (error) {
        console.error("Unexpected error:", error)
        setErrors({ general: "Error inesperado. Inténtalo nuevamente." })
      } finally {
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
