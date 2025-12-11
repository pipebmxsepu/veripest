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
          <CardTitle>Top Clientes</CardTitle>
          <CardDescription>Clientes por ingresos generados</CardDescription>
        </CardHeader>
        <CardContent className="flex h-[300px] items-center justify-center">
          <p className="text-muted-foreground">No hay datos de clientes</p>
        </CardContent>
      </Card>
    )
  }

  const topClients = clients.slice(0, 10)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Top Clientes</CardTitle>
        <CardDescription>Clientes por ingresos generados en el período</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {topClients.map((client, index) => {
            const initials = client.clientName
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()

            const paymentRate = client.totalIncome > 0 ? (client.paidIncome / client.totalIncome) * 100 : 0

            return (
              <div key={client.clientId} className="flex items-center justify-between gap-4 rounded-lg border p-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm font-bold">
                    {index + 1}
                  </div>
                  <Avatar className="h-10 w-10">
                    <AvatarFallback className="bg-primary/10 text-primary">{initials}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium">{client.clientName}</p>
                    <p className="text-sm text-muted-foreground">{client.servicesCount} servicios</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono font-bold">${client.totalIncome.toLocaleString("es-CL")}</p>
                  <div className="flex items-center justify-end gap-2">
                    {client.pendingIncome > 0 ? (
                      <Badge variant="secondary" className="text-xs">
                        ${client.pendingIncome.toLocaleString("es-CL")} pendiente
                      </Badge>
                    ) : (
                      <Badge className="bg-green-600 text-xs">100% cobrado</Badge>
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
