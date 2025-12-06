"use client"

import { Card, CardContent } from "@/components/ui/card"
import { UsersIcon, CheckCircleIcon, XCircleIcon, MapPinIcon, DollarSignIcon } from "lucide-react"
import type { ClientStats } from "@/actions/clients"

interface ClientMetricsProps {
  stats: ClientStats
}

export function ClientMetrics({ stats }: ClientMetricsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
      <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900 border-blue-200 dark:border-blue-800 rounded-xl">
        <CardContent className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-blue-700 dark:text-blue-300 mb-1">Total Clientes</p>
              <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">{stats.total_clients}</p>
            </div>
            <div className="p-2 bg-white/50 dark:bg-black/20 rounded-full">
              <UsersIcon className="h-5 w-5 text-blue-700 dark:text-blue-300" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950 dark:to-emerald-900 border-emerald-200 dark:border-emerald-800 rounded-xl">
        <CardContent className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300 mb-1">Clientes Activos</p>
              <p className="text-2xl font-bold text-emerald-900 dark:text-emerald-100">{stats.active_clients}</p>
            </div>
            <div className="p-2 bg-white/50 dark:bg-black/20 rounded-full">
              <CheckCircleIcon className="h-5 w-5 text-emerald-700 dark:text-emerald-300" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-gradient-to-br from-red-50 to-red-100 dark:from-red-950 dark:to-red-900 border-red-200 dark:border-red-800 rounded-xl">
        <CardContent className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-red-700 dark:text-red-300 mb-1">Clientes Inactivos</p>
              <p className="text-2xl font-bold text-red-900 dark:text-red-100">{stats.inactive_clients}</p>
            </div>
            <div className="p-2 bg-white/50 dark:bg-black/20 rounded-full">
              <XCircleIcon className="h-5 w-5 text-red-700 dark:text-red-300" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950 dark:to-purple-900 border-purple-200 dark:border-purple-800 rounded-xl">
        <CardContent className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-purple-700 dark:text-purple-300 mb-1">Total Sedes</p>
              <p className="text-2xl font-bold text-purple-900 dark:text-purple-100">{stats.total_locations}</p>
            </div>
            <div className="p-2 bg-white/50 dark:bg-black/20 rounded-full">
              <MapPinIcon className="h-5 w-5 text-purple-700 dark:text-purple-300" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-950 dark:to-amber-900 border-amber-200 dark:border-amber-800 rounded-xl">
        <CardContent className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-amber-700 dark:text-amber-300 mb-1">Valor Mensual</p>
              <p className="text-2xl font-bold text-amber-900 dark:text-amber-100">
                ${stats.total_monthly_value.toLocaleString()}
              </p>
            </div>
            <div className="p-2 bg-white/50 dark:bg-black/20 rounded-full">
              <DollarSignIcon className="h-5 w-5 text-amber-700 dark:text-amber-300" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
