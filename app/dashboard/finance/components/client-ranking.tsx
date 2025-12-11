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
        <CardHeader>
          <CardTitle className="text-base md:text-lg">Top Clientes</CardTitle>
          <CardDescription className="text-xs md:text-sm">Clientes por ingresos generados</CardDescription>
        </CardHeader>
        <CardContent className="flex h-[200px] items-center justify-center md:h-[300px]">
          <p className="text-sm text-muted-foreground">No hay datos de clientes</p>
        </CardContent>
      </Card>
    )
  }

  const topClients = clients.slice(0, 10)

  return (
    <Card>
      <CardHeader className="pb-2 md:pb-4">
        <CardTitle className="text-base md:text-lg">Top Clientes</CardTitle>
        <CardDescription className="text-xs md:text-sm">Clientes por ingresos generados en el período</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2 md:space-y-4">
          {topClients.map((client, index) => {
            const initials = client.clientName
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()

            return (
              <div key={client.clientId} className="flex items-center gap-2 rounded-lg border p-2 md:gap-4 md:p-3">
                <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold md:h-8 md:w-8 md:text-sm">
                  {index + 1}
                </div>
                <Avatar className="hidden h-8 w-8 sm:flex md:h-10 md:w-10">
                  <AvatarFallback className="bg-primary/10 text-xs text-primary md:text-sm">{initials}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{client.clientName}</p>
                  <p className="text-xs text-muted-foreground">{client.servicesCount} servicios</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <p className="font-mono text-sm font-bold md:text-base">
                    ${client.totalIncome.toLocaleString("es-CL")}
                  </p>
                  {client.pendingIncome > 0 ? (
                    <Badge variant="secondary" className="text-[10px] md:text-xs">
                      <span className="hidden sm:inline">${client.pendingIncome.toLocaleString("es-CL")} </span>pend.
                    </Badge>
                  ) : (
                    <Badge className="bg-green-600 text-[10px] md:text-xs">100%</Badge>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
