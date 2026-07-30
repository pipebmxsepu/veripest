"use client"

import { Badge } from "@/components/ui/badge"
import { CheckCircleIcon, ClockIcon, AlertCircleIcon } from "lucide-react"

const statusConfig = {
  active: {
    className: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800",
    icon: CheckCircleIcon,
    label: "Activa",
  },
  trial: {
    className: "bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-800",
    icon: ClockIcon,
    label: "En Prueba",
  },
  inactive: {
    className: "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800",
    icon: AlertCircleIcon,
    label: "Inactiva",
  },
  suspended: {
    className: "bg-gray-100 dark:bg-gray-900/30 text-gray-800 dark:text-gray-200 border-gray-200 dark:border-gray-800",
    icon: AlertCircleIcon,
    label: "Suspendida",
  },
}

export function CompanyStatusBadge({ status, className = "" }: { status: string; className?: string }) {
  const config = statusConfig[status as keyof typeof statusConfig]
  if (!config) return <Badge variant="outline">{status}</Badge>

  const Icon = config.icon
  return (
    <Badge className={`rounded-full text-xs ${config.className} ${className}`}>
      <Icon className="h-3 w-3 mr-1" />
      {config.label}
    </Badge>
  )
}
