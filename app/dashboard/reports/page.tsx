import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FileTextIcon, TrendingUpIcon, DollarSignIcon, CalendarIcon, BarChart3Icon } from "lucide-react"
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
    return (
      <div className="w-full min-h-screen">
        <div className="w-full max-w-none p-3 sm:p-4 lg:p-6">
          <div className="text-center text-muted-foreground py-12">Sin empresa asignada</div>
        </div>
      </div>
    )
  }

  const [{ count: completedServices }, { count: totalIncomes }] = await Promise.all([
    supabase.from("scheduled_services").select("*", { count: "exact", head: true }).eq("company_id", profile.company_id).eq("status", "completed"),
    supabase.from("financial_incomes").select("*", { count: "exact", head: true }).eq("company_id", profile.company_id),
  ])

  const reportLinks = [
    {
      title: "Finanzas",
      description: "Ingresos, gastos y flujo de caja",
      href: "/dashboard/finance",
      icon: DollarSignIcon,
      gradient: "from-green-500 to-green-600",
      iconBg: "bg-green-500/10",
      iconColor: "text-green-600 dark:text-green-400",
    },
    {
      title: "Reportes Financieros",
      description: "Informes detallados por período",
      href: "/dashboard/finance/reports",
      icon: TrendingUpIcon,
      gradient: "from-blue-500 to-blue-600",
      iconBg: "bg-blue-500/10",
      iconColor: "text-blue-600 dark:text-blue-400",
    },
    {
      title: "Servicios",
      description: `${completedServices || 0} servicios completados`,
      href: "/dashboard/services",
      icon: CalendarIcon,
      gradient: "from-emerald-500 to-emerald-600",
      iconBg: "bg-emerald-500/10",
      iconColor: "text-emerald-600 dark:text-emerald-400",
    },
  ]

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="w-full">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 shadow-lg relative flex-shrink-0">
              <BarChart3Icon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">
                <span className="truncate">Reportes</span>
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                Acceso rápido a reportes y análisis financieros
              </p>
            </div>
          </div>
        </div>

        {/* Report Links */}
        <div className="grid gap-4 sm:grid-cols-3">
          {reportLinks.map((report) => (
            <Link key={report.href} href={report.href}>
              <Card className="bg-card border shadow-lg rounded-2xl hover:shadow-xl transition-all duration-200 cursor-pointer group">
                <CardContent className="p-5">
                  <div className="flex items-start gap-4">
                    <div className={`p-3 rounded-xl ${report.iconBg} group-hover:scale-105 transition-transform`}>
                      <report.icon className={`h-5 w-5 ${report.iconColor}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-foreground">{report.title}</h3>
                      <p className="text-sm text-muted-foreground mt-1">{report.description}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
