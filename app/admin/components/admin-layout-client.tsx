"use client"

import type React from "react"

import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar"
import { AdminSidebar } from "./admin-sidebar"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useToast } from "@/components/ui/use-toast"
import { LogOut } from "lucide-react"

interface AdminLayoutClientProps {
  children: React.ReactNode
  user: any
  profile: any
}

export function AdminLayoutClient({ children, user, profile }: AdminLayoutClientProps) {
  const [isSigningOut, setIsSigningOut] = useState(false)
  const router = useRouter()
  const { toast } = useToast()

  const handleSignOut = async () => {
    setIsSigningOut(true)
    try {
      const supabase = await createClient()

      // Limpiar completamente la sesión
      const { error } = await supabase.auth.signOut()

      if (error) {
        console.error("Sign out error:", error)
        toast({
          title: "Error al cerrar sesión",
          description: "No se pudo cerrar la sesión correctamente.",
          variant: "destructive",
          duration: 3000,
        })
        setIsSigningOut(false)
        return
      }

      // Limpiar cualquier dato local
      localStorage.clear()
      sessionStorage.clear()

      toast({
        title: "Sesión cerrada",
        description: "Has cerrado sesión correctamente.",
        duration: 2000,
      })

      // Redirigir al login
      router.push("/login?message=Sesión cerrada correctamente")
    } catch (error) {
      console.error("Unexpected sign out error:", error)
      toast({
        title: "Error inesperado",
        description: "Ocurrió un error al cerrar sesión.",
        variant: "destructive",
        duration: 3000,
      })
      setIsSigningOut(false)
    }
  }

  return (
    <SidebarProvider>
      <AdminSidebar user={user} profile={profile} />
      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center justify-between border-b px-4">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold text-[#212121]">Panel de Administración Global</h1>
          </div>
          <Button
            onClick={handleSignOut}
            variant="ghost"
            size="sm"
            className="text-slate-600 hover:text-[#212121]"
            disabled={isSigningOut}
          >
            <LogOut className="h-4 w-4 mr-2" />
            {isSigningOut ? "Cerrando..." : "Cerrar Sesión"}
          </Button>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4 pt-0">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
