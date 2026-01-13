"use client"

import type React from "react"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function SimpleLoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  console.log("[v0] Simple login page mounted")

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    console.log("[v0] Form submitted with:", email)

    setLoading(true)
    setError("")

    try {
      const supabase = createClient()
      console.log("[v0] Supabase client created")

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      console.log("[v0] Auth response:", { authData, authError })

      if (authError) {
        setError(authError.message)
        setLoading(false)
        return
      }

      if (!authData.user) {
        setError("No se pudo iniciar sesión")
        setLoading(false)
        return
      }

      console.log("[v0] Login successful, user:", authData.user.id)

      // Obtener rol
      const { data: profile } = await supabase.from("user_profiles").select("role").eq("id", authData.user.id).single()

      console.log("[v0] Profile:", profile)

      const redirectTo = profile?.role === "technician" ? "/tecnico" : "/dashboard"
      console.log("[v0] Redirecting to:", redirectTo)

      window.location.href = redirectTo
    } catch (err) {
      console.error("[v0] Error:", err)
      setError("Error inesperado")
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
        <h1 className="text-2xl font-bold mb-6">Iniciar Sesión (Simple)</h1>

        <form onSubmit={handleLogin} className="space-y-4">
          {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">{error}</div>}

          <div>
            <label className="block text-sm font-medium mb-2">Email</label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={loading} />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Password</label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Cargando..." : "Iniciar Sesión"}
          </Button>
        </form>
      </div>
    </div>
  )
}
