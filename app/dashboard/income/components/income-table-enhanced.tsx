"use client"

import { useState, useTransition } from "react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Mail, Pencil, Eye, Search, Download, Loader2, Calendar, Filter, ExternalLink } from "lucide-react"
import { RegisterPaymentDialog } from "./register-payment-dialog"
import { SendReminderDialog } from "./send-reminder-dialog"
import type { IncomeRecord, DateRange } from "@/types/financial"
import { getIncomeRecords, exportIncomeToCSV } from "@/actions/financial"
import { useToast } from "@/hooks/use-toast"
import Link from "next/link"

interface IncomeTableEnhancedProps {
  initialData: IncomeRecord[]
}

export function IncomeTableEnhanced({ initialData }: IncomeTableEnhancedProps) {
  const [data, setData] = useState(initialData)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [dateRange, setDateRange] = useState<DateRange>("month")
  const [selectedRecord, setSelectedRecord] = useState<IncomeRecord | null>(null)
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false)
  const [isReminderDialogOpen, setIsReminderDialogOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [isExporting, setIsExporting] = useState(false)
  const { toast } = useToast()

  const filteredData = data.filter((item) => {
    const matchesSearch =
      item.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.locationName.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesStatus = statusFilter === "all" || item.paymentStatus === statusFilter

    return matchesSearch && matchesStatus
  })

  const handleDateRangeChange = (range: DateRange) => {
    setDateRange(range)
    startTransition(async () => {
      const result = await getIncomeRecords({ range })
      if (result.success && result.data) {
        setData(result.data)
      }
    })
  }

  const handleExport = async () => {
    setIsExporting(true)
    try {
      const result = await exportIncomeToCSV({ range: dateRange })
      if (result.success && result.data) {
        const blob = new Blob([result.data], { type: "text/csv;charset=utf-8;" })
        const url = URL.createObjectURL(blob)
        const link = document.createElement("a")
        link.href = url
        link.download = `ingresos-${dateRange}-${new Date().toISOString().split("T")[0]}.csv`
        link.click()
        URL.revokeObjectURL(url)
        toast({
          title: "Exportación exitosa",
          description: "El archivo CSV se ha descargado",
        })
      } else {
        throw new Error(result.error)
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Error al exportar",
        variant: "destructive",
      })
    } finally {
      setIsExporting(false)
    }
  }

  const getStatusBadge = (status: string, daysOverdue: number) => {
    switch (status) {
      case "paid":
        return <Badge className="bg-green-600">Pagado</Badge>
      case "overdue":
        return <Badge variant="destructive">Vencido ({daysOverdue}d)</Badge>
      case "partial":
        return <Badge className="bg-blue-600">Parcial</Badge>
      default:
        return <Badge variant="secondary">Pendiente</Badge>
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Registro de Ingresos</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row">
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
              <SelectTrigger className="w-full sm:w-[150px]">
                <Filter className="mr-2 h-4 w-4" />
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="paid">Pagados</SelectItem>
                <SelectItem value="pending">Pendientes</SelectItem>
                <SelectItem value="overdue">Vencidos</SelectItem>
              </SelectContent>
            </Select>

            <Select value={dateRange} onValueChange={(v) => handleDateRangeChange(v as DateRange)}>
              <SelectTrigger className="w-full sm:w-[150px]">
                <Calendar className="mr-2 h-4 w-4" />
                <SelectValue placeholder="Período" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="week">Última semana</SelectItem>
                <SelectItem value="month">Este mes</SelectItem>
                <SelectItem value="quarter">Este trimestre</SelectItem>
                <SelectItem value="year">Este año</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExport} disabled={isExporting}>
              {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
              Exportar
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/finance">
                <ExternalLink className="mr-2 h-4 w-4" />
                Dashboard
              </Link>
            </Button>
          </div>
        </div>

        {isPending && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        )}

        {!isPending && (
          <>
            {/* Desktop Table */}
            <div className="hidden rounded-md border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Sede</TableHead>
                    <TableHead>Fecha Servicio</TableHead>
                    <TableHead className="text-right">Monto</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Fecha Pago</TableHead>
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
                    filteredData.map((record) => (
                      <TableRow key={record.id}>
                        <TableCell className="font-medium">{record.clientName}</TableCell>
                        <TableCell>{record.locationName}</TableCell>
                        <TableCell>{format(new Date(record.serviceDate), "dd MMM yyyy", { locale: es })}</TableCell>
                        <TableCell className="text-right font-mono">${record.amount.toLocaleString("es-CL")}</TableCell>
                        <TableCell>{getStatusBadge(record.paymentStatus, record.daysOverdue)}</TableCell>
                        <TableCell>
                          {record.paymentDate
                            ? format(new Date(record.paymentDate), "dd MMM yyyy", { locale: es })
                            : "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {record.paymentStatus !== "paid" && (
                              <>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => {
                                    setSelectedRecord(record)
                                    setIsPaymentDialogOpen(true)
                                  }}
                                  title="Registrar pago"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => {
                                    setSelectedRecord(record)
                                    setIsReminderDialogOpen(true)
                                  }}
                                  title="Enviar recordatorio"
                                >
                                  <Mail className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                            <Button size="icon" variant="ghost" title="Ver detalle">
                              <Eye className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-3 md:hidden">
              {filteredData.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">No se encontraron registros</div>
              ) : (
                filteredData.map((record) => (
                  <Card key={record.id}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <p className="font-medium">{record.clientName}</p>
                          <p className="text-sm text-muted-foreground">{record.locationName}</p>
                        </div>
                        {getStatusBadge(record.paymentStatus, record.daysOverdue)}
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <div>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(record.serviceDate), "dd MMM yyyy", { locale: es })}
                          </p>
                          <p className="font-mono font-bold">${record.amount.toLocaleString("es-CL")}</p>
                        </div>
                        <div className="flex gap-1">
                          {record.paymentStatus !== "paid" && (
                            <>
                              <Button
                                size="icon"
                                variant="outline"
                                onClick={() => {
                                  setSelectedRecord(record)
                                  setIsPaymentDialogOpen(true)
                                }}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="outline"
                                onClick={() => {
                                  setSelectedRecord(record)
                                  setIsReminderDialogOpen(true)
                                }}
                              >
                                <Mail className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </>
        )}

        {/* Dialogs */}
        {selectedRecord && (
          <>
            <RegisterPaymentDialog
              open={isPaymentDialogOpen}
              onOpenChange={setIsPaymentDialogOpen}
              execution={{
                id: selectedRecord.id,
                scheduled_services: {
                  total_service_cost: selectedRecord.amount,
                  clients: { business_name: selectedRecord.clientName },
                },
              }}
              onSuccess={() => {
                setIsPaymentDialogOpen(false)
                window.location.reload()
              }}
            />
            <SendReminderDialog
              open={isReminderDialogOpen}
              onOpenChange={setIsReminderDialogOpen}
              execution={{
                id: selectedRecord.id,
                scheduled_services: {
                  clients: { contact_email: "", business_name: selectedRecord.clientName },
                },
              }}
              onSuccess={() => {
                setIsReminderDialogOpen(false)
              }}
            />
          </>
        )}
      </CardContent>
    </Card>
  )
}
