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
      console.log("[v0] Login form submitted")

      if (!validateForm()) {
        console.log("[v0] Form validation failed")
        return
      }

      setIsLoading(true)
      setErrors({})

      try {
        const supabase = createClient()
        console.log("[v0] Attempting login with email:", formData.email)

        // Intentar login
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
          email: formData.email,
          password: formData.password,
        })

        if (authError) {
          console.error("[v0] Auth error:", authError)
          setErrors({
            general:
              authError.message === "Invalid login credentials"
                ? "Credenciales incorrectas. Verifica tu email y contraseña."
                : "Error al iniciar sesión. Inténtalo nuevamente.",
          })
          return
        }

        if (!authData.user) {
          console.error("[v0] No user data returned")
          setErrors({ general: "Error inesperado al iniciar sesión." })
          return
        }

        console.log("[v0] Login successful, user ID:", authData.user.id)

        // Obtener perfil del usuario
        const { data: profileData, error: profileError } = await supabase
          .from("user_profiles")
          .select("role, full_name")
          .eq("id", authData.user.id)
          .single()

        if (profileError) {
          console.error("[v0] Profile error:", profileError)
          setErrors({ general: "Error al cargar el perfil del usuario." })
          return
        }

        if (!profileData) {
          console.error("[v0] No profile data found")
          setErrors({ general: "No se encontró información del perfil." })
          return
        }

        console.log("[v0] User role:", profileData.role)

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
            destination = "/tecnico"
            break
          default:
            console.error("[v0] Unknown role:", profileData.role)
            setErrors({ general: `Rol no reconocido: ${profileData.role}` })
            return
        }

        console.log("[v0] Redirecting to:", destination)

        // This forces a full page reload which guarantees Supabase session cookies are available on the server
        window.location.href = destination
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
