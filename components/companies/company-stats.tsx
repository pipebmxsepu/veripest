"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Building2Icon, TrendingUpIcon, ClockIcon, TrendingDownIcon } from "lucide-react"

interface CompanyStatsProps {
  total: number
  active: number
  trial: number
  inactive: number
}

const stats = [
  {
    key: "total" as const,
    label: "Total Empresas",
    sublabel: "Registradas",
    icon: Building2Icon,
    colors: "from-emerald-50 to-emerald-100 dark:from-emerald-950/50 dark:to-emerald-900/50 border-emerald-200 dark:border-emerald-800",
    iconBg: "bg-emerald-500/20",
    iconColor: "text-emerald-600 dark:text-emerald-300",
    textColor: "text-emerald-900 dark:text-emerald-100",
    labelColor: "text-emerald-700 dark:text-emerald-200",
    subColor: "text-emerald-600 dark:text-emerald-300",
  },
  {
    key: "active" as const,
    label: "Activas",
    sublabel: "Operando",
    icon: TrendingUpIcon,
    colors: "from-green-50 to-green-100 dark:from-green-950/50 dark:to-green-900/50 border-green-200 dark:border-green-800",
    iconBg: "bg-green-500/20",
    iconColor: "text-green-600 dark:text-green-300",
    textColor: "text-green-900 dark:text-green-100",
    labelColor: "text-green-700 dark:text-green-200",
    subColor: "text-green-600 dark:text-green-300",
  },
  {
    key: "trial" as const,
    label: "En Prueba",
    sublabel: "Período activo",
    icon: ClockIcon,
    colors: "from-orange-50 to-orange-100 dark:from-orange-950/50 dark:to-orange-900/50 border-orange-200 dark:border-orange-800",
    iconBg: "bg-orange-500/20",
    iconColor: "text-orange-600 dark:text-orange-300",
    textColor: "text-orange-900 dark:text-orange-100",
    labelColor: "text-orange-700 dark:text-orange-200",
    subColor: "text-orange-600 dark:text-orange-300",
  },
  {
    key: "inactive" as const,
    label: "Inactivas",
    sublabel: "Suspendidas",
    icon: TrendingDownIcon,
    colors: "from-red-50 to-red-100 dark:from-red-950/50 dark:to-red-900/50 border-red-200 dark:border-red-800",
    iconBg: "bg-red-500/20",
    iconColor: "text-red-600 dark:text-red-300",
    textColor: "text-red-900 dark:text-red-100",
    labelColor: "text-red-700 dark:text-red-200",
    subColor: "text-red-600 dark:text-red-300",
  },
]

export function CompanyStats({ total, active, trial, inactive }: CompanyStatsProps) {
  const values = { total, active, trial, inactive }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 lg:gap-4">
      {stats.map((stat) => {
        const Icon = stat.icon
        return (
          <Card key={stat.key} className={`bg-gradient-to-br ${stat.colors} shadow-sm rounded-xl`}>
            <CardContent className="p-3 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className={`text-[10px] sm:text-xs font-medium ${stat.labelColor} leading-tight`}>{stat.label}</p>
                  <p className={`text-lg sm:text-2xl font-bold ${stat.textColor} leading-tight`}>{values[stat.key]}</p>
                  <p className={`text-[9px] sm:text-[10px] ${stat.subColor} leading-tight`}>{stat.sublabel}</p>
                </div>
                <div className={`p-1.5 sm:p-2 rounded-lg ${stat.iconBg} flex-shrink-0`}>
                  <Icon className={`h-4 w-4 sm:h-5 sm:w-5 ${stat.iconColor}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
