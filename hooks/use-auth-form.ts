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

  const handleSubmit = useCallback(
    async (onSuccess: (destination: string) => void) => {
      console.log("[v0] === LOGIN FLOW START ===")
      console.log("[v0] Login form submitted")
      console.log("[v0] Form data:", { email: formData.email, hasPassword: !!formData.password })

      if (!validateForm()) {
        console.log("[v0] Form validation failed", errors)
        return
      }

      console.log("[v0] Form validation passed")
      setIsLoading(true)
      setErrors({})

      try {
        console.log("[v0] Creating Supabase client...")
        const supabase = await createClient()
        console.log("[v0] Supabase client created successfully")

        console.log("[v0] Attempting login with browser client...")
        const { data, error } = await supabase.auth.signInWithPassword({
          email: formData.email,
          password: formData.password,
        })

        console.log("[v0] Login response received")

        if (error) {
          console.log("[v0] Login error:", error.message)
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
          console.log("[v0] No user returned after login")
          setErrors({ general: "Error al iniciar sesión" })
          setIsLoading(false)
          return
        }

        console.log("[v0] Login successful, user ID:", data.user.id)

        console.log("[v0] Fetching user profile...")
        const { data: profile, error: profileError } = await supabase
          .from("user_profiles")
          .select("role")
          .eq("id", data.user.id)
          .single()

        if (profileError || !profile) {
          console.log("[v0] Error fetching profile:", profileError?.message)
          setErrors({ general: "Error al obtener información del usuario" })
          setIsLoading(false)
          return
        }

        console.log("[v0] User role:", profile.role)

        const destination = ROLE_REDIRECTS[profile.role as keyof typeof ROLE_REDIRECTS] || "/dashboard"
        console.log("[v0] Redirecting to:", destination)

        console.log("[v0] Waiting for cookie sync...")
        await new Promise((resolve) => setTimeout(resolve, 500))
        console.log("[v0] Cookie sync complete, executing redirect now")

        window.location.href = destination
      } catch (error) {
        console.error("[v0] Unexpected error:", error)
        setErrors({ general: "Error inesperado. Inténtalo nuevamente." })
        setIsLoading(false)
      }
    },
    [formData, validateForm, errors],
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
