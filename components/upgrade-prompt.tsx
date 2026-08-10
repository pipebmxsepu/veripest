import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Lock, ArrowUpRight } from "lucide-react"

// Paywall suave: se usa cuando una seccion existe y es visible, pero la
// accion/data real esta bloqueada por el plan de la empresa. El modulo o tab
// que la contiene NUNCA debe ocultarse -- solo esto reemplaza el contenido.
export function UpgradePrompt({ feature, plans = ["Operación", "Corporativo"] }: { feature: string; plans?: string[] }) {
  return (
    <div className="rounded-2xl border border-border p-12 text-center">
      <div className="mx-auto h-12 w-12 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center mb-4">
        <Lock className="h-6 w-6 text-white" />
      </div>
      <h3 className="text-lg font-semibold mb-2">{feature} no disponible</h3>
      <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">
        Esta función está disponible en los planes{" "}
        {plans.map((p, i) => (
          <span key={p}>
            <strong>{p}</strong>
            {i < plans.length - 2 ? ", " : i === plans.length - 2 ? " y " : ""}
          </span>
        ))}
        . Actualiza tu plan para acceder.
      </p>
      <Link href="/dashboard/settings">
        <Button className="rounded-xl">
          <ArrowUpRight className="h-4 w-4 mr-2" />
          Ver Planes
        </Button>
      </Link>
    </div>
  )
}
