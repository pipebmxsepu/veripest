"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/use-toast"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"
import { CalendarIcon, ClockIcon, MapPinIcon, UserIcon, LogOutIcon } from "lucide-react"

export default function TechnicianCalendarPage() {
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const { toast } = useToast()
  const router = useRouter()

  useEffect(() => {
    const checkUser = async () => {
      try {
        const supabase = createClient()

        const {
          data: { user: currentUser },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError || !currentUser) {
          toast({
            title: "Sesión no válida",
            description: "Por favor inicia sesión para acceder al calendario.",
            variant: "warning",
          })
          router.push("/login")
          return
        }

        setUser(currentUser)

        // Toast de bienvenida para técnicos
        toast({
          title: "¡Bienvenido al calendario!",
          description: "Aquí podrás ver tus servicios asignados.",
          variant: "success",
        })
      } catch (error) {
        console.error("Error checking user:", error)
        toast({
          title: "Error de conexión",
          description: "No se pudo verificar tu sesión.",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    checkUser()
  }, [router, toast])

  const handleSignOut = async () => {
    setIsSigningOut(true)

    try {
      const supabase = createClient()
      const { error } = await supabase.auth.signOut()

      if (error) {
        toast({
          title: "Error al cerrar sesión",
          description: "No se pudo cerrar la sesión correctamente.",
          variant: "destructive",
        })
        return
      }

      toast({
        title: "Sesión cerrada",
        description: "Has cerrado sesión exitosamente.",
        variant: "success",
      })

      setTimeout(() => router.push("/login"), 1000)
    } catch (error) {
      toast({
        title: "Error inesperado",
        description: "Ocurrió un error al cerrar sesión.",
        variant: "destructive",
      })
    } finally {
      setIsSigningOut(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-white to-slate-100 p-4">
        <Card className="w-full max-w-md bg-white/80 backdrop-blur-xl border-0 shadow-2xl rounded-2xl">
          <CardContent className="p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#212121] mx-auto mb-4"></div>
            <p className="text-slate-600">Cargando calendario...</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 w-full backdrop-blur-xl bg-white/80 border-b border-slate-200/50">
        <div className="flex h-16 items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[#212121]">
              <CalendarIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="font-semibold text-[#212121]">VeriPest Técnico</h1>
              <p className="text-sm text-slate-600">{user?.email}</p>
            </div>
          </div>

          <Button
            variant="ghost"
            onClick={handleSignOut}
            disabled={isSigningOut}
            className="rounded-xl hover:bg-slate-100 text-[#212121] flex items-center gap-2"
          >
            {isSigningOut ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#212121]"></div>
                <span className="hidden sm:inline">Cerrando...</span>
              </>
            ) : (
              <>
                <LogOutIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Cerrar Sesión</span>
              </>
            )}
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <div className="container mx-auto py-8 px-4 md:px-6">
        <div className="grid gap-6">
          {/* Welcome Card */}
          <Card className="bg-white/70 backdrop-blur-xl border-0 shadow-lg rounded-2xl">
            <CardHeader>
              <CardTitle className="text-2xl font-bold text-[#212121] flex items-center">
                <CalendarIcon className="mr-3 h-6 w-6" />
                Calendario del Técnico
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-slate-600 mb-4">
                Bienvenido a tu calendario de servicios. Aquí podrás ver todos los servicios asignados para hoy y los
                próximos días.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <Card className="bg-blue-50 border-blue-200">
                  <CardContent className="p-4 text-center">
                    <ClockIcon className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                    <h3 className="font-semibold text-blue-900">Servicios Hoy</h3>
                    <p className="text-2xl font-bold text-blue-600">0</p>
                  </CardContent>
                </Card>

                <Card className="bg-green-50 border-green-200">
                  <CardContent className="p-4 text-center">
                    <MapPinIcon className="h-8 w-8 text-green-600 mx-auto mb-2" />
                    <h3 className="font-semibold text-green-900">Próximos</h3>
                    <p className="text-2xl font-bold text-green-600">0</p>
                  </CardContent>
                </Card>

                <Card className="bg-orange-50 border-orange-200">
                  <CardContent className="p-4 text-center">
                    <UserIcon className="h-8 w-8 text-orange-600 mx-auto mb-2" />
                    <h3 className="font-semibold text-orange-900">Completados</h3>
                    <p className="text-2xl font-bold text-orange-600">0</p>
                  </CardContent>
                </Card>
              </div>

              <div className="bg-gradient-to-r from-[#212121]/5 to-slate-100/50 rounded-xl p-6">
                <h3 className="text-lg font-semibold text-[#212121] mb-2">🚧 En Desarrollo</h3>
                <p className="text-slate-600">Esta funcionalidad está siendo desarrollada. Pronto podrás:</p>
                <ul className="list-disc list-inside text-slate-600 mt-2 space-y-1">
                  <li>Ver tus servicios programados</li>
                  <li>Marcar servicios como completados</li>
                  <li>Agregar notas y fotos</li>
                  <li>Navegar a las ubicaciones</li>
                  <li>Comunicarte con los clientes</li>
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* Placeholder for future calendar component */}
          <Card className="bg-white/70 backdrop-blur-xl border-0 shadow-lg rounded-2xl">
            <CardHeader>
              <CardTitle className="text-xl font-semibold text-[#212121]">Servicios de Hoy</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12">
                <CalendarIcon className="h-16 w-16 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500 text-lg">No hay servicios programados para hoy</p>
                <p className="text-slate-400 text-sm mt-2">
                  Los servicios asignados aparecerán aquí cuando estén disponibles.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
