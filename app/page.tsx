"use client"

import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"

export default function HomePage() {
  const [loading, setLoading] = useState(false) // Cambiado a false inicialmente
  const router = useRouter()

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const supabase = createClient()

        // Verificar si hay una sesión activa
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession()

        // Si no hay sesión, ir directo al login SIN mostrar pantalla de carga
        if (sessionError || !session || !session.user) {
          router.replace("/login")
          return
        }

        // Solo si HAY sesión, mostrar "verificando" y obtener el perfil
        setLoading(true)

        const { data: profileData, error: profileError } = await supabase
          .from("user_profiles")
          .select("role")
          .eq("id", session.user.id)
          .single()

        if (profileError || !profileData) {
          console.error("Error fetching profile:", profileError)
          await supabase.auth.signOut()
          router.replace("/login")
          return
        }

        // Redirección directa según el rol
        switch (profileData.role) {
          case "global_admin":
            router.replace("/admin/companies")
            break
          case "admin":
          case "manager":
            router.replace("/company-dashboard")
            break
          case "technician":
            router.replace("/tecnico") // Updated technician redirect from /technician/calendar to /tecnico
            break
          default:
            console.error("Unknown role:", profileData.role)
            await supabase.auth.signOut()
            router.replace("/login")
        }
      } catch (error) {
        console.error("Error checking auth:", error)
        router.replace("/login")
      } finally {
        setLoading(false)
      }
    }

    checkAuth()
  }, [router])

  // Solo mostrar pantalla de carga si realmente está verificando una sesión existente
  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-white to-slate-100 p-4">
        <Card className="w-full max-w-md bg-white/80 backdrop-blur-xl border-0 shadow-2xl rounded-2xl">
          <CardContent className="p-8 text-center">
            <div className="mx-auto mb-6 relative">
              <img src="/logo-loading.svg" alt="VeriPest" className="w-16 h-16 mx-auto animate-pulse" />
            </div>
            <h2 className="text-xl font-semibold text-[#2c3e50] mb-2">VeriPest</h2>
            <p className="text-slate-600 mb-4">Sistema de Gestión para Control de Plagas</p>
            <div className="flex items-center justify-center gap-2 text-sm text-slate-500">
              <div className="w-4 h-4 border-2 border-[#2c3e50]/20 border-t-[#2c3e50] rounded-full animate-spin"></div>
              <span>Redirigiendo...</span>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Mientras redirige al login, no mostrar nada (será instantáneo)
  return null
}
