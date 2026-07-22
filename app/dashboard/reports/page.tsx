import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FileTextIcon, TrendingUpIcon, DollarSignIcon, CalendarIcon } from "lucide-react"
import Link from "next/link"

export default async function DashboardReportsPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("company_id")
    .eq("id", user.id)
    .single()

  if (!profile?.company_id) {
    return <div className="p-8 text-center text-muted-foreground">Sin empresa asignada</div>
  }

  const [{ count: completedServices }, { count: totalIncomes }] = await Promise.all([
    supabase.from("scheduled_services").select("*", { count: "exact", head: true }).eq("company_id", profile.company_id).eq("status", "completed"),
    supabase.from("financial_incomes").select("*", { count: "exact", head: true }).eq("company_id", profile.company_id),
  ])

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Reportes</h1>
        <p className="text-muted-foreground">Acceso rápido a reportes y análisis financieros</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/dashboard/finance">
          <Card className="hover:bg-accent/50 transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Finanzas</CardTitle>
              <DollarSignIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">Ingresos, gastos y flujo de caja</p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/dashboard/finance/reports">
          <Card className="hover:bg-accent/50 transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Reportes financieros</CardTitle>
              <TrendingUpIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">Informes detallados por período</p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/dashboard/services">
          <Card className="hover:bg-accent/50 transition-colors cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Servicios</CardTitle>
              <CalendarIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">{completedServices || 0} completados</p>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  )
}
