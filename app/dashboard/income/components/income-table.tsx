"use client"

import { useState } from "react"
import { formatDistance } from "date-fns"
import { es } from "date-fns/locale"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Mail, Pencil, Eye, Search } from "lucide-react"
import { RegisterPaymentDialog } from "./register-payment-dialog"
import { SendReminderDialog } from "./send-reminder-dialog"

interface IncomeTableProps {
  initialData: any[]
}

export function IncomeTable({ initialData }: IncomeTableProps) {
  const [data, setData] = useState(initialData)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [selectedExecution, setSelectedExecution] = useState<any>(null)
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false)
  const [isReminderDialogOpen, setIsReminderDialogOpen] = useState(false)

  const filteredData = data.filter((item) => {
    const matchesSearch =
      item.scheduled_services?.clients?.business_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.scheduled_services?.client_locations?.location_name?.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesStatus = statusFilter === "all" || item.payment_status === statusFilter

    return matchesSearch && matchesStatus
  })

  const getDaysOverdue = (completedAt: string, paymentStatus: string) => {
    if (paymentStatus !== "pending" && paymentStatus !== "overdue") return null
    const completedDate = new Date(completedAt)
    const now = new Date()
    const diffTime = now.getTime() - completedDate.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    return diffDays > 30 ? diffDays - 30 : 0
  }

  const getStatusBadge = (status: string, daysOverdue: number | null) => {
    if (status === "paid") {
      return <Badge className="bg-green-600">Pagado</Badge>
    }
    if (daysOverdue && daysOverdue > 0) {
      return <Badge variant="destructive">Vencido ({daysOverdue} días)</Badge>
    }
    return <Badge variant="secondary">Pendiente</Badge>
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por cliente o sede..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Filtrar por estado" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="paid">Pagados</SelectItem>
            <SelectItem value="pending">Pendientes</SelectItem>
            <SelectItem value="overdue">Vencidos</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cliente</TableHead>
              <TableHead>Sede</TableHead>
              <TableHead>Fecha Servicio</TableHead>
              <TableHead>Monto</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Días</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">
                  No se encontraron registros
                </TableCell>
              </TableRow>
            ) : (
              filteredData.map((execution) => {
                const daysOverdue = getDaysOverdue(execution.completed_at, execution.payment_status)
                const serviceAmount = Number(execution.scheduled_services?.total_service_cost || 0)

                return (
                  <TableRow key={execution.id}>
                    <TableCell className="font-medium">
                      {execution.scheduled_services?.clients?.business_name || "-"}
                    </TableCell>
                    <TableCell>{execution.scheduled_services?.client_locations?.location_name || "-"}</TableCell>
                    <TableCell>
                      {execution.completed_at
                        ? formatDistance(new Date(execution.completed_at), new Date(), {
                            addSuffix: true,
                            locale: es,
                          })
                        : "-"}
                    </TableCell>
                    <TableCell className="font-mono">${serviceAmount.toLocaleString("es-CL")}</TableCell>
                    <TableCell>{getStatusBadge(execution.payment_status, daysOverdue)}</TableCell>
                    <TableCell>
                      {execution.completed_at
                        ? Math.ceil(
                            (new Date().getTime() - new Date(execution.completed_at).getTime()) / (1000 * 60 * 60 * 24),
                          ) + " días"
                        : "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {execution.payment_status !== "paid" && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedExecution(execution)
                                setIsPaymentDialogOpen(true)
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedExecution(execution)
                                setIsReminderDialogOpen(true)
                              }}
                            >
                              <Mail className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                        <Button size="sm" variant="ghost">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {selectedExecution && (
        <>
          <RegisterPaymentDialog
            open={isPaymentDialogOpen}
            onOpenChange={setIsPaymentDialogOpen}
            execution={selectedExecution}
            onSuccess={() => {
              setIsPaymentDialogOpen(false)
              // Refresh data
              window.location.reload()
            }}
          />
          <SendReminderDialog
            open={isReminderDialogOpen}
            onOpenChange={setIsReminderDialogOpen}
            execution={selectedExecution}
            onSuccess={() => {
              setIsReminderDialogOpen(false)
            }}
          />
        </>
      )}
    </div>
  )
}
