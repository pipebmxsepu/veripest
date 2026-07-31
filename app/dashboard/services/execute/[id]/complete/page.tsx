import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CheckCircle2, FileText, Home } from "lucide-react"

export const dynamic = "force-dynamic"

interface CompletePageProps {
  params: Promise<{ id: string }>
}

export default async function CompletePage({ params }: CompletePageProps) {
  const { id } = await params

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardContent className="pt-6 text-center space-y-6">
          <div className="flex justify-center">
            <div className="h-20 w-20 rounded-full bg-emerald-500/10 flex items-center justify-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-500" />
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold">Servicio Completado</h1>
            <p className="text-muted-foreground">
              El servicio ha sido registrado exitosamente. Puedes generar el certificado o volver al listado de
              servicios.
            </p>
          </div>

          <div className="space-y-3 pt-4">
            <Button asChild className="w-full" size="lg">
              <Link href={`/dashboard/services/execute/${id}/certificate`}>
                <FileText className="h-4 w-4 mr-2" />
                Generar Certificado
              </Link>
            </Button>

            <Button asChild variant="outline" className="w-full bg-transparent" size="lg">
              <Link href="/dashboard/services">
                <Home className="h-4 w-4 mr-2" />
                Volver a Servicios
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
