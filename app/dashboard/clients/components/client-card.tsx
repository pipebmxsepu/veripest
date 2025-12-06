"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  MoreHorizontalIcon,
  EditIcon,
  TrashIcon,
  MapPinIcon,
  MailIcon,
  PhoneIcon,
  PowerIcon,
  EyeIcon,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { toggleClientStatus, deleteClient } from "@/actions/clients"
import { useState } from "react"
import { toast } from "sonner"
import type { Client } from "@/actions/clients"
import { EditClientDialog } from "./edit-client-dialog"

interface ClientCardProps {
  client: Client
}

export function ClientCard({ client }: ClientCardProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const handleToggleStatus = async () => {
    setIsLoading(true)
    const result = await toggleClientStatus(client.id, !client.is_active)
    setIsLoading(false)

    if (result.success) {
      toast.success(`Cliente ${!client.is_active ? "activado" : "desactivado"} exitosamente`)
    } else {
      toast.error(result.error || "Error al cambiar estado")
    }
  }

  const handleDelete = async () => {
    if (!confirm("¿Estás seguro de eliminar este cliente? Esta acción no se puede deshacer.")) return

    setIsLoading(true)
    const result = await deleteClient(client.id)
    setIsLoading(false)

    if (result.success) {
      toast.success("Cliente eliminado exitosamente")
    } else {
      toast.error(result.error || "Error al eliminar cliente")
    }
  }

  const handleCardClick = () => {
    router.push(`/dashboard/clients/${client.id}`)
  }

  const clientTypeLabels = {
    residential: "Residencial",
    commercial: "Comercial",
    industrial: "Industrial",
    public: "Público",
  }

  return (
    <Card
      className="bg-background border rounded-xl hover:shadow-lg transition-all duration-200 cursor-pointer"
      onClick={handleCardClick}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-foreground text-sm truncate">{client.client_name}</h3>
            {client.client_rut && <p className="text-xs text-muted-foreground">RUT: {client.client_rut}</p>}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="h-8 w-8 p-0 rounded-full hover:bg-muted flex-shrink-0"
                disabled={isLoading}
                onClick={(e) => e.stopPropagation()}
              >
                <MoreHorizontalIcon className="h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl bg-background border shadow-xl z-50">
              <DropdownMenuLabel className="font-semibold text-foreground text-sm">Acciones</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => router.push(`/dashboard/clients/${client.id}`)}
                className="rounded-lg cursor-pointer text-foreground hover:bg-muted"
              >
                <EyeIcon className="h-3.5 w-3.5 mr-2" />
                Ver detalles
              </DropdownMenuItem>
              <EditClientDialog client={client}>
                <DropdownMenuItem
                  onSelect={(e) => e.preventDefault()}
                  onClick={(e) => e.stopPropagation()}
                  className="rounded-lg cursor-pointer text-foreground hover:bg-muted"
                >
                  <EditIcon className="h-3.5 w-3.5 mr-2" />
                  Editar cliente
                </DropdownMenuItem>
              </EditClientDialog>
              <DropdownMenuItem
                onClick={handleToggleStatus}
                className="rounded-lg cursor-pointer text-foreground hover:bg-muted"
              >
                <PowerIcon className="h-3.5 w-3.5 mr-2" />
                {client.is_active ? "Desactivar" : "Activar"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleDelete}
                className="rounded-lg cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
              >
                <TrashIcon className="h-3.5 w-3.5 mr-2" />
                Eliminar cliente
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex items-center gap-2">
            <Badge
              className={`rounded-full text-xs ${
                client.client_type === "commercial"
                  ? "bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800"
                  : client.client_type === "industrial"
                    ? "bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-200 border-purple-200 dark:border-purple-800"
                    : client.client_type === "public"
                      ? "bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800"
                      : "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800"
              }`}
            >
              {clientTypeLabels[client.client_type]}
            </Badge>
            <Badge
              className={`rounded-full text-xs ${
                client.is_active
                  ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800"
                  : "bg-muted text-muted-foreground border-border"
              }`}
            >
              {client.is_active ? "Activo" : "Inactivo"}
            </Badge>
          </div>

          {client.contact_email && (
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <MailIcon className="h-3 w-3 flex-shrink-0" />
              <p className="truncate">{client.contact_email}</p>
            </div>
          )}

          {client.contact_phone && (
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <PhoneIcon className="h-3 w-3 flex-shrink-0" />
              <p>{client.contact_phone}</p>
            </div>
          )}

          {client.city && (
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <MapPinIcon className="h-3 w-3 flex-shrink-0" />
              <p className="truncate">{client.city}</p>
            </div>
          )}

          {client.monthly_contract_value > 0 && (
            <div className="mt-3 pt-3 border-t border-border">
              <p className="text-muted-foreground mb-1">Valor Mensual</p>
              <p className="font-mono font-bold text-foreground">${client.monthly_contract_value.toLocaleString()}</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
