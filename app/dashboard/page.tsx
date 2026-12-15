import Link from "next/link"
import { ArrowUpRight, CalendarDays, ClipboardList, Users, Wallet } from "lucide-react"
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { createClient } from "@/lib/supabase/server"
import { DashboardMetrics } from "./components/dashboard-metrics"
import { DashboardAnalytics } from "./components/dashboard-analytics"
import { RecentActivity } from "./components/recent-activity"
import { UpcomingServices } from "./components/upcoming-services"
import { ActiveRoutes } from "./components/active-routes"

export const dynamic = "force-dynamic"

export default async function DashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return null
  }

  const { data: profile } = await supabase.from("user_profiles").select("company_id").eq("id", user.id).single()

  if (!profile?.company_id) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">No se encontró información de la empresa</p>
      </div>
    )
  }

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground lg:text-3xl">Panel de operación</h1>
          <p className="mt-1 text-sm text-muted-foreground sm:text-base">
            Revisa tus ingresos, gastos y próximas visitas.
          </p>
        </header>

        <nav aria-label="Accesos del panel" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { href: "/dashboard/clients", label: "Clientes y sedes", detail: "Busca un cliente y abre su ficha.", icon: Users },
            { href: "/dashboard/services", label: "Servicios y certificados", detail: "Consulta la agenda y el detalle de una visita.", icon: CalendarDays },
            { href: "/dashboard/income/portfolio#pagos", label: "Deuda y abonos", detail: "Consulta saldos y cómo se aplicó cada pago.", icon: Wallet },
            { href: "/dashboard/income/portfolio#costos-tecnicos", label: "Costos por técnico", detail: "Revisa costos directos y materiales registrados.", icon: ClipboardList },
          ].map(({ href, label, detail, icon: Icon }) => (
            <Link key={href} href={href} className="group flex min-w-0 gap-3 rounded-xl border bg-card p-3 hover:border-primary/40 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{label}</span>
                <span className="block text-xs leading-relaxed text-muted-foreground">{detail}</span>
              </span>
              <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </nav>

        <Suspense fallback={<DashboardPlaceholder label="Analítica" height={160} />}>
          <DashboardAnalytics companyId={profile.company_id} userId={user.id} />
        </Suspense>

        <Suspense fallback={<DashboardPlaceholder label="Indicadores" height={110} />}>
          <DashboardMetrics companyId={profile.company_id} />
        </Suspense>

        <Suspense fallback={<DashboardPlaceholder label="Rutas activas" height={80} />}>
          <ActiveRoutes companyId={profile.company_id} />
        </Suspense>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
          <Suspense fallback={<DashboardPlaceholder label="Próximos servicios" height={130} />}>
            <UpcomingServices companyId={profile.company_id} />
          </Suspense>
          <Suspense fallback={<DashboardPlaceholder label="Actividad reciente" height={130} />}>
            <RecentActivity companyId={profile.company_id} />
          </Suspense>
        </div>
      </div>
    </div>
  )
}


function DashboardPlaceholder({ label, height }: { label: string; height: number }) {
  return (
    <div role="status" className="space-y-2 rounded-xl border bg-card p-4">
      <p className="text-sm font-medium text-muted-foreground">{label} · cargando…</p>
      <Skeleton aria-hidden="true" className="motion-reduce:animate-none" style={{ height }} />
    </div>
  )
}
