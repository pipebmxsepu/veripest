"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { CalendarIcon, MoreHorizontalIcon, EditIcon, TrashIcon, BuildingIcon } from "lucide-react"

interface Subscription {
  id: string
  company: { id: string; name: string; contact_email: string; status?: string }
  plan: { name: string }
  monthly_price: number
  yearly_price: number | null
  discount_percentage: number
  discount_reason: string | null
  status: string
  next_billing_date: string
  notes?: string
  isActive: boolean
}

interface SubscriptionCardProps {
  subscription: Subscription
  onEdit: (subscription: Subscription) => void
  onDelete: (subscription: Subscription) => void
}

const statusConfig: Record<string, { label: string; className: string }> = {
  active: { label: "Activa", className: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800" },
  paused: { label: "Pausada", className: "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200 border-yellow-200 dark:border-yellow-800" },
  cancelled: { label: "Cancelada", className: "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800" },
}

const companyStatusConfig: Record<string, { label: string; className: string }> = {
  active: { label: "Activa", className: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300" },
  trial: { label: "Prueba", className: "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300" },
  inactive: { label: "Inactiva", className: "bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300" },
}

export function SubscriptionCard({ subscription, onEdit, onDelete }: SubscriptionCardProps) {
  const subStatus = statusConfig[subscription.status] || statusConfig.active
  const companyStatus = subscription.company?.status ? companyStatusConfig[subscription.company.status] : null

  return (
    <Card className="bg-background border rounded-xl hover:shadow-lg transition-all duration-200">
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-foreground text-sm truncate">{subscription.company.name}</h3>
              {companyStatus && (
                <Badge className={`rounded-full text-[10px] px-1.5 py-0 ${companyStatus.className}`}>
                  {companyStatus.label}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground truncate mt-0.5">{subscription.company.contact_email}</p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0 rounded-full hover:bg-muted flex-shrink-0">
                <MoreHorizontalIcon className="h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl bg-background border shadow-xl z-50">
              <DropdownMenuItem onClick={() => onEdit(subscription)} className="rounded-lg cursor-pointer">
                <EditIcon className="h-3.5 w-3.5 mr-2 text-blue-600" />
                Editar suscripción
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onDelete(subscription)}
                className="rounded-lg cursor-pointer text-destructive focus:text-destructive"
              >
                <TrashIcon className="h-3.5 w-3.5 mr-2" />
                Eliminar suscripción
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <p className="text-muted-foreground mb-1">Plan</p>
            <Badge className="rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800 text-xs">
              {subscription.plan.name}
            </Badge>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">Precio/mes</p>
            <p className="font-mono font-bold text-foreground">${subscription.monthly_price.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">Estado</p>
            <Badge className={`rounded-full text-xs ${subStatus.className}`}>
              {subStatus.label}
            </Badge>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">Próxima Factura</p>
            <div className="flex items-center gap-1">
              <CalendarIcon className="h-3 w-3 text-muted-foreground" />
              <p className="font-medium text-foreground text-xs">
                {new Date(subscription.next_billing_date).toLocaleDateString("es-CL")}
              </p>
            </div>
          </div>
        </div>

        {subscription.discount_percentage > 0 && (
          <div className="mt-3 pt-3 border-t border-border">
            <div className="flex items-center gap-2">
              <Badge className="rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-800 text-xs">
                -{subscription.discount_percentage}%
              </Badge>
              {subscription.discount_reason && (
                <p className="text-xs text-muted-foreground truncate flex-1">{subscription.discount_reason}</p>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
