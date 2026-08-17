"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import type { ClientIncome } from "@/types/financial"

interface ClientRankingProps {
  clients: ClientIncome[]
}

export function ClientRanking({ clients }: ClientRankingProps) {
  if (clients.length === 0) {
    return (
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base sm:text-lg">Top Clientes</CardTitle>
          <CardDescription className="text-xs sm:text-sm">Clientes por ingresos generados</CardDescription>
        </CardHeader>
        <CardContent className="flex h-[200px] items-center justify-center p-4 sm:h-[300px]">
          <p className="text-sm text-muted-foreground">No hay datos de clientes</p>
        </CardContent>
      </Card>
    )
  }

  const topClients = clients.slice(0, 10)

  return (
    <Card>
      <CardHeader className="p-4 sm:p-6">
        <CardTitle className="text-base sm:text-lg">Top Clientes</CardTitle>
        <CardDescription className="text-xs sm:text-sm">Clientes por ingresos generados en el período</CardDescription>
      </CardHeader>
      <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
        <div className="space-y-2 sm:space-y-4">
          {topClients.map((client, index) => {
            const initials = client.clientName
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()

            return (
              <div key={client.clientId} className="flex items-center gap-2 rounded-lg border p-2 sm:gap-4 sm:p-3">
                <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold sm:h-8 sm:w-8 sm:text-sm">
                  {index + 1}
                </div>
                <Avatar className="hidden h-8 w-8 sm:flex sm:h-10 sm:w-10">
                  <AvatarFallback className="bg-primary/10 text-xs text-primary sm:text-sm">{initials}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium sm:text-base">{client.clientName}</p>
                  <p className="text-xs text-muted-foreground">{client.servicesCount} servicios</p>
                </div>
                <div className="flex-shrink-0 text-right">
                  <p className="font-mono text-sm font-bold sm:text-base">
                    ${client.totalIncome.toLocaleString("es-CL")}
                  </p>
                  <div className="mt-1 hidden sm:block">
                    {client.totalIncome === 0 ? (
                      <Badge variant="outline" className="text-xs">Sin facturar</Badge>
                    ) : client.pendingIncome > 0 ? (
                      <Badge variant="secondary" className="text-xs">
                        ${client.pendingIncome.toLocaleString("es-CL")} pendiente
                      </Badge>
                    ) : (
                      <Badge className="bg-green-600 text-xs">100% cobrado</Badge>
                    )}
                  </div>
                  <div className="mt-1 sm:hidden">
                    {client.totalIncome === 0 ? (
                      <span className="text-[10px] text-muted-foreground">Sin facturar</span>
                    ) : client.pendingIncome > 0 ? (
                      <span className="text-[10px] text-amber-600">Pendiente</span>
                    ) : (
                      <span className="text-[10px] text-green-600">Cobrado</span>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
