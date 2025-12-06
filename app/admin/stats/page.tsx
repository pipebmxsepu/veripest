import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export default function GlobalStatsPage() {
  return (
    <div className="container mx-auto py-8 px-4 md:px-6">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-3xl">Estadísticas Globales</CardTitle>
        </CardHeader>
        <CardContent>
          <p>Aquí se mostrarán las estadísticas de uso de todas las empresas.</p>
          <p className="mt-2 text-sm text-gray-500">¡Pronto construiremos esta funcionalidad!</p>
        </CardContent>
      </Card>
    </div>
  )
}
