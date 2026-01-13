"use client"

import type React from "react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { EyeIcon, EyeOffIcon, LoaderIcon, AlertCircleIcon } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

export default function LoginPage() {
  console.log("[v0] Login page mounted - INLINE VERSION")

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    console.log("[v0] Form submitted with email:", email)

    setError("")
    setIsLoading(true)

    try {
      console.log("[v0] Creating Supabase client...")
      const supabase = createClient()

      console.log("[v0] Attempting login...")
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (authError) {
        console.error("[v0] Login error:", authError)
        setError("Credenciales incorrectas")
        setIsLoading(false)
        return
      }

      console.log("[v0] Login successful, user ID:", authData.user?.id)

      // Obtener rol del usuario
      console.log("[v0] Fetching user role...")
      const { data: profile, error: profileError } = await supabase
        .from("user_profiles")
        .select("role")
        .eq("id", authData.user.id)
        .single()

      if (profileError || !profile) {
        console.error("[v0] Profile error:", profileError)
        setError("Error al obtener perfil de usuario")
        setIsLoading(false)
        return
      }

      console.log("[v0] User role:", profile.role)

      // Redirigir según rol
      if (profile.role === "technician") {
        console.log("[v0] Redirecting to /tecnico")
        window.location.href = "/tecnico"
      } else {
        console.log("[v0] Redirecting to /dashboard")
        window.location.href = "/dashboard"
      }
    } catch (err) {
      console.error("[v0] Unexpected error:", err)
      setError("Error inesperado al iniciar sesión")
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">VeriPest</h1>
          <p className="text-slate-600">Iniciar Sesión</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-800">
              <AlertCircleIcon className="h-5 w-5 flex-shrink-0 mt-0.5" />
              <p className="text-sm">{error}</p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">Correo Electrónico</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@veripest.cl"
              disabled={isLoading}
              required
              className="h-12"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Contraseña</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                disabled={isLoading}
                required
                className="h-12 pr-12"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-2 top-1/2 -translate-y-1/2"
                onClick={() => setShowPassword(!showPassword)}
                disabled={isLoading}
              >
                {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          <Button type="submit" className="w-full h-12 bg-blue-600 hover:bg-blue-700" disabled={isLoading}>
            {isLoading ? (
              <>
                <LoaderIcon className="mr-2 h-5 w-5 animate-spin" />
                Verificando...
              </>
            ) : (
              "Iniciar Sesión"
            )}
          </Button>
        </form>
      </div>
    </div>
  )
}
