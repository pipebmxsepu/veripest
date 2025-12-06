import { Card, CardContent } from "@/components/ui/card"
import { UsersIcon, UserCheckIcon, UserXIcon, ShieldCheckIcon } from "lucide-react"
import type { UserStats } from "@/types/users"

interface UserMetricsProps {
  stats: UserStats
}

export function UserMetrics({ stats }: UserMetricsProps) {
  const metrics = [
    {
      title: "Total Usuarios",
      value: stats.total,
      icon: UsersIcon,
      gradient: "from-emerald-50 to-emerald-100 dark:from-emerald-950/50 dark:to-emerald-900/50",
      border: "border-emerald-200 dark:border-emerald-800",
      textColor: "text-emerald-700 dark:text-emerald-200",
      valueColor: "text-emerald-900 dark:text-emerald-100",
      iconBg: "bg-emerald-500/20",
      iconColor: "text-emerald-600 dark:text-emerald-300",
    },
    {
      title: "Usuarios Activos",
      value: stats.active,
      icon: UserCheckIcon,
      gradient: "from-green-50 to-green-100 dark:from-green-950/50 dark:to-green-900/50",
      border: "border-green-200 dark:border-green-800",
      textColor: "text-green-700 dark:text-green-200",
      valueColor: "text-green-900 dark:text-green-100",
      iconBg: "bg-green-500/20",
      iconColor: "text-green-600 dark:text-green-300",
    },
    {
      title: "Usuarios Inactivos",
      value: stats.inactive,
      icon: UserXIcon,
      gradient: "from-red-50 to-red-100 dark:from-red-950/50 dark:to-red-900/50",
      border: "border-red-200 dark:border-red-800",
      textColor: "text-red-700 dark:text-red-200",
      valueColor: "text-red-900 dark:text-red-100",
      iconBg: "bg-red-500/20",
      iconColor: "text-red-600 dark:text-red-300",
    },
    {
      title: "Global Admins",
      value: stats.by_role.global_admin,
      icon: ShieldCheckIcon,
      gradient: "from-purple-50 to-purple-100 dark:from-purple-950/50 dark:to-purple-900/50",
      border: "border-purple-200 dark:border-purple-800",
      textColor: "text-purple-700 dark:text-purple-200",
      valueColor: "text-purple-900 dark:text-purple-100",
      iconBg: "bg-purple-500/20",
      iconColor: "text-purple-600 dark:text-purple-300",
    },
  ]

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 lg:gap-6">
      {metrics.map((metric, index) => {
        const Icon = metric.icon
        return (
          <Card
            key={index}
            className={`bg-gradient-to-br ${metric.gradient} border ${metric.border} shadow-lg rounded-2xl`}
          >
            <CardContent className="p-2.5 sm:p-3 lg:p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className={`text-[10px] sm:text-xs lg:text-sm font-medium ${metric.textColor} leading-tight`}>
                    {metric.title}
                  </p>
                  <p
                    className={`text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold ${metric.valueColor} leading-tight`}
                  >
                    {metric.value.toLocaleString()}
                  </p>
                </div>
                <div className={`p-1.5 sm:p-2 lg:p-3 rounded-xl ${metric.iconBg} flex-shrink-0`}>
                  <Icon className={`h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 ${metric.iconColor}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
