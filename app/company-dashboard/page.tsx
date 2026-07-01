"use client"

import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Building2, Users, Calendar, FileText, Settings, LogOut, Construction } from "lucide-react"

interface UserProfile {
  id: string
  full_name: string
  role: string
  company_id?: string
}

export default function CompanyDashboard() {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const supabase = await createClient()
        const {
          data: { user: authUser },
          error: authError,
        } = await supabase.auth.getUser()

        if (authError || !authUser) {
          router.replace("/login")
          return
        }

        const { data: profileData, error: profileError } = await supabase
          .from("user_profiles")
          .select("id, full_name, role, company_id")
          .eq("id", authUser.id)
          .single()

        if (profileError || !profileData) {
          console.error("Error fetching profile:", profileError)
          router.replace("/login")
          return
        }

        // Verificar que sea admin o manager de empresa
        if (!["admin", "manager"].includes(profileData.role)) {
          router.replace("/login")
          return
        }

        setUser(profileData)
      } catch (error) {
        console.error("Error:", error)
        router.replace("/login")
      } finally {
        setLoading(false)
      }
    }

    checkAuth()
  }, [router])

  const handleSignOut = async () => {
    try {
      const supabase = await createClient()
      await supabase.auth.signOut()
      router.replace("/login?message=Sesión cerrada correctamente")
    } catch (error) {
      console.error("Error signing out:", error)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-white to-slate-100 p-4">
        <Card className="w-full max-w-md bg-white/80 backdrop-blur-xl border-0 shadow-2xl rounded-2xl">
          <CardContent className="p-8 text-center">
            <div className="mx-auto mb-6 relative">
              <img src="/logo-loading.svg" alt="VeriPest" className="w-16 h-16 mx-auto animate-pulse" />
            </div>
            <h2 className="text-xl font-semibold text-[#2c3e50] mb-2">Cargando...</h2>
            <div className="w-4 h-4 border-2 border-[#2c3e50]/20 border-t-[#2c3e50] rounded-full animate-spin mx-auto"></div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!user) {
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-xl border-b border-slate-200/50 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <img src="/logo-icon.svg" alt="VeriPest" className="w-8 h-8" />
              <h1 className="text-xl font-semibold text-[#2c3e50]">VeriPest</h1>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-sm font-medium text-[#2c3e50]">{user.full_name}</p>
                <p className="text-xs text-slate-600 capitalize">{user.role}</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleSignOut}
                className="text-slate-600 hover:text-[#2c3e50]"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-[#2c3e50] mb-2">¡Bienvenido, {user.full_name}!</h2>
          <p className="text-slate-600">Panel de administración para tu empresa</p>
        </div>

        {/* En Desarrollo */}
        <Card className="mb-8 bg-amber-50/80 backdrop-blur-xl border-amber-200/50 shadow-lg rounded-2xl">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-4">
              <Construction className="h-6 w-6 text-amber-600" />
              <h3 className="text-lg font-semibold text-amber-800">Módulos en Desarrollo</h3>
            </div>
            <p className="text-amber-700 mb-4">
              Los módulos específicos para administradores de empresa están siendo desarrollados. Próximamente tendrás
              acceso a:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center gap-2 text-amber-700">
                <Calendar className="h-4 w-4" />
                <span>Gestión de servicios y calendario</span>
              </div>
              <div className="flex items-center gap-2 text-amber-700">
                <Users className="h-4 w-4" />
                <span>Administración de técnicos</span>
              </div>
              <div className="flex items-center gap-2 text-amber-700">
                <Building2 className="h-4 w-4" />
                <span>Gestión de clientes</span>
              </div>
              <div className="flex items-center gap-2 text-amber-700">
                <FileText className="h-4 w-4" />
                <span>Reportes y certificados</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Módulos Disponibles (Placeholder) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card className="bg-white/70 backdrop-blur-xl border-0 shadow-lg rounded-2xl opacity-50">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-slate-400">
                <Calendar className="h-5 w-5" />
                Servicios
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-400 mb-4">Gestiona los servicios de control de plagas</p>
              <Button disabled className="w-full">
                Próximamente
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-white/70 backdrop-blur-xl border-0 shadow-lg rounded-2xl opacity-50">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-slate-400">
                <Users className="h-5 w-5" />
                Técnicos
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-400 mb-4">Administra el equipo de técnicos</p>
              <Button disabled className="w-full">
                Próximamente
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-white/70 backdrop-blur-xl border-0 shadow-lg rounded-2xl opacity-50">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-slate-400">
                <Building2 className="h-5 w-5" />
                Clientes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-400 mb-4">Gestiona la base de clientes</p>
              <Button disabled className="w-full">
                Próximamente
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-white/70 backdrop-blur-xl border-0 shadow-lg rounded-2xl opacity-50">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-slate-400">
                <FileText className="h-5 w-5" />
                Reportes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-400 mb-4">Visualiza estadísticas y reportes</p>
              <Button disabled className="w-full">
                Próximamente
              </Button>
            </CardContent>
          </Card>

          <Card className="bg-white/70 backdrop-blur-xl border-0 shadow-lg rounded-2xl opacity-50">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-slate-400">
                <Settings className="h-5 w-5" />
                Configuración
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-400 mb-4">Ajustes de la empresa</p>
              <Button disabled className="w-full">
                Próximamente
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}
