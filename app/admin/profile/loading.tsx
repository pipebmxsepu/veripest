import { Loader2 } from "lucide-react"

export default function ProfileLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-[#2c3e50]" />
        <p className="text-sm text-muted-foreground">Cargando perfil...</p>
        <p className="text-xs text-muted-foreground">Obteniendo información del usuario</p>
      </div>
    </div>
  )
}
