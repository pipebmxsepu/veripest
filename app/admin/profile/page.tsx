"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/components/ui/use-toast"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import { User, Mail, Calendar, Shield, Save, Lock, Loader2 } from "lucide-react"

interface UserProfile {
  id: string
  email: string
  full_name: string | null
  phone: string | null
  role: string
  created_at: string
  updated_at: string | null
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [formData, setFormData] = useState({
    full_name: "",
    phone: "",
  })
  const [passwordData, setPasswordData] = useState({
    newPassword: "",
    confirmPassword: "",
  })

  const { toast } = useToast()
  const supabase = createClient()

  useEffect(() => {
    loadProfile()
  }, [])

  const loadProfile = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        toast({
          title: "Error",
          description: "No se pudo cargar el perfil del usuario",
          variant: "destructive",
        })
        return
      }

      // Obtener datos del perfil desde user_profiles -- la columna que
      // identifica la fila es "id" (= auth.users.id), no "user_id" (esa
      // columna no existe en user_profiles). Con el nombre equivocado esta
      // consulta siempre fallaba y el perfil quedaba en blanco.
      const { data: profileData, error } = await supabase
        .from("user_profiles")
        .select("*")
        .eq("id", user.id)
        .single()

      if (error) {
        console.error("Error loading profile:", error)
        // Si no existe el perfil, crear uno básico
        const newProfile: UserProfile = {
          id: user.id,
          email: user.email || "",
          full_name: user.user_metadata?.full_name || null,
          phone: user.user_metadata?.phone || null,
          role: "global_admin",
          created_at: user.created_at,
          updated_at: null,
        }
        setProfile(newProfile)
        setFormData({
          full_name: newProfile.full_name || "",
          phone: newProfile.phone || "",
        })
      } else {
        const userProfile: UserProfile = {
          id: user.id,
          email: user.email || "",
          full_name: profileData.full_name,
          phone: profileData.phone,
          role: profileData.role || "global_admin",
          created_at: user.created_at,
          updated_at: profileData.updated_at,
        }
        setProfile(userProfile)
        setFormData({
          full_name: userProfile.full_name || "",
          phone: userProfile.phone || "",
        })
      }
    } catch (error) {
      console.error("Error:", error)
      toast({
        title: "Error",
        description: "Error al cargar el perfil",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleSaveProfile = async () => {
    if (!profile) return

    try {
      setSaving(true)

      // Actualizar en user_profiles -- mismo problema que la carga: la
      // columna es "id", no "user_id". Sin el id correcto el upsert
      // fallaba (columna inexistente) y ademas, aun corrigiendo el nombre,
      // faltaba pasar el id para que actualizara la fila existente en vez
      // de intentar crear una nueva.
      const { error } = await supabase.from("user_profiles").upsert({
        id: profile.id,
        full_name: formData.full_name || null,
        phone: formData.phone || null,
        role: profile.role,
        updated_at: new Date().toISOString(),
      })

      if (error) throw error

      // Actualizar estado local
      setProfile({
        ...profile,
        full_name: formData.full_name || null,
        phone: formData.phone || null,
        updated_at: new Date().toISOString(),
      })

      toast({
        title: "Perfil actualizado",
        description: "Los cambios se han guardado correctamente",
      })
    } catch (error) {
      console.error("Error saving profile:", error)
      toast({
        title: "Error",
        description: "Error al guardar los cambios",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async () => {
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast({
        title: "Error",
        description: "Las contraseñas no coinciden",
        variant: "destructive",
      })
      return
    }

    if (passwordData.newPassword.length < 6) {
      toast({
        title: "Error",
        description: "La contraseña debe tener al menos 6 caracteres",
        variant: "destructive",
      })
      return
    }

    try {
      setChangingPassword(true)

      const { error } = await supabase.auth.updateUser({
        password: passwordData.newPassword,
      })

      if (error) throw error

      setPasswordData({ newPassword: "", confirmPassword: "" })

      toast({
        title: "Contraseña actualizada",
        description: "Tu contraseña se ha cambiado correctamente",
      })
    } catch (error) {
      console.error("Error changing password:", error)
      toast({
        title: "Error",
        description: "Error al cambiar la contraseña",
        variant: "destructive",
      })
    } finally {
      setChangingPassword(false)
    }
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "Nunca actualizado"
    try {
      const date = new Date(dateString)
      if (isNaN(date.getTime())) return "Fecha inválida"
      return date.toLocaleDateString("es-CL", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    } catch {
      return "Fecha inválida"
    }
  }

  const getRoleLabel = (role: string) => {
    switch (role) {
      case "global_admin":
        return "Administrador Global"
      case "company_admin":
        return "Administrador de Empresa"
      case "technician":
        return "Técnico"
      default:
        return "Usuario"
    }
  }

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case "global_admin":
        return "default"
      case "company_admin":
        return "secondary"
      case "technician":
        return "outline"
      default:
        return "outline"
    }
  }

  const getInitials = (name: string | null, email: string) => {
    if (name && name.trim()) {
      return name
        .trim()
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    }
    return email.slice(0, 2).toUpperCase()
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Cargando perfil...</p>
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <h2 className="text-lg font-semibold text-foreground">Error al cargar el perfil</h2>
          <p className="text-sm text-muted-foreground">No se pudo obtener la información del usuario</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header con gradiente */}
      <div className="relative bg-gradient-to-r from-foreground via-muted to-card text-white">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-600/10 via-purple-600/10 to-teal-600/10" />
        <div className="relative px-6 py-12">
          <div className="flex items-center gap-6">
            <Avatar className="h-24 w-24 border-4 border-white/20">
              <AvatarImage src="/placeholder-user.jpg" alt={profile.full_name || "Usuario"} />
              <AvatarFallback className="text-2xl font-bold bg-gradient-to-br from-blue-500 to-purple-600 text-white">
                {getInitials(profile.full_name, profile.email)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <h1 className="text-3xl font-bold mb-2">{profile.full_name || "Usuario sin nombre"}</h1>
              <p className="text-lg text-white/80 mb-3">{profile.email}</p>
              <Badge variant={getRoleBadgeVariant(profile.role)} className="text-sm">
                {getRoleLabel(profile.role)}
              </Badge>
            </div>
          </div>
        </div>
      </div>

      {/* Contenido principal */}
      <div className="px-6 py-8">
        <div className="max-w-4xl mx-auto grid gap-6 md:grid-cols-2">
          {/* Información Personal */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-foreground">
                <User className="h-5 w-5" />
                Información Personal
              </CardTitle>
              <CardDescription>Actualiza tu información personal y datos de contacto</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="full_name">Nombre Completo</Label>
                <Input
                  id="full_name"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  placeholder="Ingresa tu nombre completo"
                  className="bg-card border-border"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  value={profile.email}
                  disabled
                  className="bg-slate-50 dark:bg-slate-800/50 border-border"
                />
                <p className="text-xs text-muted-foreground">El email no se puede cambiar</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Teléfono</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="Ingresa tu teléfono"
                  className="bg-card border-border"
                />
              </div>

              <Separator />

              <Button
                onClick={handleSaveProfile}
                disabled={saving}
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Guardando...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    Guardar Cambios
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Cambiar Contraseña */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-foreground">
                <Lock className="h-5 w-5" />
                Cambiar Contraseña
              </CardTitle>
              <CardDescription>Actualiza tu contraseña para mantener tu cuenta segura</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new_password">Nueva Contraseña</Label>
                <Input
                  id="new_password"
                  type="password"
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                  placeholder="••••••••"
                  className="bg-card border-border"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirm_password">Confirmar Contraseña</Label>
                <Input
                  id="confirm_password"
                  type="password"
                  value={passwordData.confirmPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                  placeholder="Repite la nueva contraseña"
                  className="bg-card border-border"
                />
              </div>

              <Separator />

              <Button
                onClick={handleChangePassword}
                disabled={changingPassword || !passwordData.newPassword || !passwordData.confirmPassword}
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {changingPassword ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Cambiando...
                  </>
                ) : (
                  <>
                    <Lock className="mr-2 h-4 w-4" />
                    Cambiar Contraseña
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Información de la cuenta */}
        <div className="max-w-4xl mx-auto mt-8">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-foreground">
                <Shield className="h-5 w-5" />
                Información de la Cuenta
              </CardTitle>
              <CardDescription>Detalles de tu cuenta y actividad</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="flex items-center gap-3">
                  <Mail className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium text-foreground">ID de Usuario</p>
                    <p className="text-xs text-muted-foreground font-mono">{profile.id.slice(0, 8)}...</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Calendar className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Fecha de Registro</p>
                    <p className="text-xs text-muted-foreground">{formatDate(profile.created_at)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Calendar className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Última Actualización</p>
                    <p className="text-xs text-muted-foreground">{formatDate(profile.updated_at)}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
