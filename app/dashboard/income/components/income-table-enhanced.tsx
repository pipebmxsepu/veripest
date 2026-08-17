"use client"

import { useState, useTransition } from "react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet"
import { Separator } from "@/components/ui/separator"
import {
  Eye, Search, Download, Loader2, Calendar, Filter, ExternalLink, CircleDollarSign, FileText,
} from "lucide-react"
import type { IncomeRecord, DateRange } from "@/types/financial"
import { getIncomeRecords, exportIncomeToCSV, markIncomeAsPaid } from "@/actions/financial"
import { useToast } from "@/hooks/use-toast"
import Link from "next/link"

interface IncomeTableEnhancedProps {
  initialData: IncomeRecord[]
}

// new Date("YYYY-MM-DD") parsea como medianoche UTC; format() la muestra en
// hora local del navegador, asi que en un timezone detras de UTC (Chile) la
// fecha se corria un dia hacia atras (serviceDate, dueDate y paymentDate son
// columnas "date", sin hora). Se construye con componentes locales.
function parseLocalDate(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number)
  return new Date(y, m - 1, d)
}

const STATUS_CONFIG: Record<IncomeRecord["paymentStatus"], { label: string; className: string }> = {
  unbilled: { label: "Sin facturar", className: "bg-slate-100 text-slate-700 border-slate-200" },
  pending: { label: "Pendiente", className: "bg-amber-100 text-amber-800 border-amber-200" },
  paid: { label: "Pagado", className: "bg-green-100 text-green-800 border-green-200" },
  overdue: { label: "Vencido", className: "bg-red-100 text-red-800 border-red-200" },
  partial: { label: "Parcial", className: "bg-blue-100 text-blue-800 border-blue-200" },
}

function StatusBadge({ record }: { record: IncomeRecord }) {
  const cfg = STATUS_CONFIG[record.paymentStatus]
  return (
    <Badge variant="outline" className={cfg.className}>
      {cfg.label}
      {record.paymentStatus === "overdue" && record.daysOverdue > 0 && ` (${record.daysOverdue}d)`}
    </Badge>
  )
}

export function IncomeTableEnhanced({ initialData }: IncomeTableEnhancedProps) {
  const [data, setData] = useState(initialData)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [dateRange, setDateRange] = useState<DateRange>("month")
  const [selectedRecord, setSelectedRecord] = useState<IncomeRecord | null>(null)
  const [showCollectDialog, setShowCollectDialog] = useState(false)
  const [showDetail, setShowDetail] = useState(false)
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
        toast({ title: "Exportación exitosa", description: "El archivo CSV se ha descargado" })
      } else {
        throw new Error(result.error)
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Error al exportar", variant: "destructive" })
    } finally {
      setIsExporting(false)
    }
  }

  function openCollect(record: IncomeRecord) {
    setSelectedRecord(record)
    setShowCollectDialog(true)
  }

  function openDetail(record: IncomeRecord) {
    setSelectedRecord(record)
    setShowDetail(true)
  }

  async function refreshCurrentRange() {
    const result = await getIncomeRecords({ range: dateRange })
    if (result.success && result.data) setData(result.data)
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
              <SelectTrigger className="w-full sm:w-[170px]">
                <Filter className="mr-2 h-4 w-4" />
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="unbilled">Sin facturar</SelectItem>
                <SelectItem value="pending">Pendientes</SelectItem>
                <SelectItem value="partial">Abono parcial</SelectItem>
                <SelectItem value="paid">Pagados</SelectItem>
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
                    <TableHead>Técnico</TableHead>
                    <TableHead>Fecha Servicio</TableHead>
                    <TableHead className="text-right">Monto</TableHead>
                    <TableHead>Estado</TableHead>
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
                      <TableRow key={record.id ?? record.serviceId}>
                        <TableCell className="font-medium">{record.clientName}</TableCell>
                        <TableCell>{record.locationName}</TableCell>
                        <TableCell className="text-muted-foreground">{record.technicianName}</TableCell>
                        <TableCell>{format(parseLocalDate(record.serviceDate), "dd MMM yyyy", { locale: es })}</TableCell>
                        <TableCell className="text-right font-mono">${record.amount.toLocaleString("es-CL")}</TableCell>
                        <TableCell><StatusBadge record={record} /></TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {record.paymentStatus === "unbilled" && (
                              <Button size="icon" variant="ghost" title="Ir a facturar" asChild>
                                <Link href={`/dashboard/services/${record.serviceId}`}>
                                  <FileText className="h-4 w-4" />
                                </Link>
                              </Button>
                            )}
                            {(record.paymentStatus === "pending" || record.paymentStatus === "overdue" || record.paymentStatus === "partial") && (
                              <Button size="icon" variant="ghost" title="Cobrar" onClick={() => openCollect(record)}>
                                <CircleDollarSign className="h-4 w-4" />
                              </Button>
                            )}
                            <Button size="icon" variant="ghost" title="Ver detalle" onClick={() => openDetail(record)}>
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
                  <Card key={record.id ?? record.serviceId}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <p className="font-medium">{record.clientName}</p>
                          <p className="text-sm text-muted-foreground">{record.locationName}</p>
                        </div>
                        <StatusBadge record={record} />
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <div>
                          <p className="text-xs text-muted-foreground">
                            {format(parseLocalDate(record.serviceDate), "dd MMM yyyy", { locale: es })}
                          </p>
                          <p className="font-mono font-bold">${record.amount.toLocaleString("es-CL")}</p>
                        </div>
                        <div className="flex gap-1">
                          {record.paymentStatus === "unbilled" && (
                            <Button size="icon" variant="outline" asChild>
                              <Link href={`/dashboard/services/${record.serviceId}`}>
                                <FileText className="h-4 w-4" />
                              </Link>
                            </Button>
                          )}
                          {(record.paymentStatus === "pending" || record.paymentStatus === "overdue" || record.paymentStatus === "partial") && (
                            <Button size="icon" variant="outline" onClick={() => openCollect(record)}>
                              <CircleDollarSign className="h-4 w-4" />
                            </Button>
                          )}
                          <Button size="icon" variant="outline" onClick={() => openDetail(record)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </>
        )}

        {selectedRecord && (
          <CollectPaymentDialog
            open={showCollectDialog}
            onOpenChange={setShowCollectDialog}
            record={selectedRecord}
            onSuccess={() => {
              setShowCollectDialog(false)
              refreshCurrentRange()
            }}
          />
        )}

        {selectedRecord && (
          <IncomeDetailSheet open={showDetail} onOpenChange={setShowDetail} record={selectedRecord} />
        )}
      </CardContent>
    </Card>
  )
}

// ─── Cobrar: marca la boleta/factura como pagada sin pasar por el panel
// completo del servicio -- para cuando ya se registro la boleta y solo
// falta confirmar que el cliente pago (llego la transferencia, etc.).
// Exportado: tambien lo usa CollectionAlerts (panel de alertas de mora).
export function CollectPaymentDialog({
  open,
  onOpenChange,
  record,
  onSuccess,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  record: IncomeRecord
  onSuccess: () => void
}) {
  const due = record.amountDue ?? record.amount
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0])
  const [paymentMethod, setPaymentMethod] = useState("")
  const [reference, setReference] = useState("")
  const [paymentAmount, setPaymentAmount] = useState(due.toString())
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  const isPartial = Number(paymentAmount) > 0 && Number(paymentAmount) < due

  async function handleConfirm() {
    if (!record.id) return
    if (!paymentAmount || isNaN(Number(paymentAmount)) || Number(paymentAmount) <= 0) {
      toast({ title: "Monto inválido", description: "Ingresa el monto a cobrar", variant: "destructive" })
      return
    }
    setSaving(true)
    const res = await markIncomeAsPaid(record.id, {
      payment_date: paymentDate,
      payment_method: paymentMethod || undefined,
      payment_reference: reference || undefined,
      payment_amount: Number(paymentAmount),
    })
    setSaving(false)
    if (res.success) {
      toast({ title: isPartial ? "Abono registrado" : "Pago registrado", description: `${record.clientName} — $${Number(paymentAmount).toLocaleString("es-CL")}` })
      onSuccess()
    } else {
      toast({ title: "Error", description: res.error || "No se pudo registrar el pago", variant: "destructive" })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Registrar cobro</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="rounded-lg bg-muted/40 px-3 py-2 text-sm">
            <p className="font-medium">{record.clientName}</p>
            <p className="text-muted-foreground">{record.locationName} · Saldo ${due.toLocaleString("es-CL")}</p>
            {record.invoiceNumber && <p className="text-xs text-muted-foreground mt-1">Folio {record.invoiceNumber}</p>}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Monto a cobrar</Label>
            <Input type="number" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} />
            {isPartial && (
              <p className="text-xs text-blue-700">
                Quedará como abono parcial. Saldo restante: ${(due - Number(paymentAmount)).toLocaleString("es-CL")}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Fecha de pago</Label>
            <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Método de pago (opcional)</Label>
            <Input value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} placeholder="Transferencia, efectivo..." />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Referencia (opcional)</Label>
            <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="N° de operación..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          <Button onClick={handleConfirm} disabled={saving} className="bg-[#2c3e50] hover:bg-[#1e293b] text-white">
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Confirmar cobro
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ─── Ver detalle: toda la informacion del servicio, pero en formato
// financiero (cliente, tecnico, montos, folio, estado de pago) -- con un
// link directo al detalle operativo completo del servicio.
function IncomeDetailSheet({
  open,
  onOpenChange,
  record,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  record: IncomeRecord
}) {
  const cfg = STATUS_CONFIG[record.paymentStatus]
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Detalle del Ingreso</SheetTitle>
        </SheetHeader>
        <div className="space-y-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-base">{record.clientName}</p>
              <p className="text-sm text-muted-foreground">{record.locationName}</p>
            </div>
            <Badge variant="outline" className={cfg.className}>{cfg.label}</Badge>
          </div>

          <Separator />

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Técnico</p>
              <p className="font-medium">{record.technicianName}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Fecha del servicio</p>
              <p className="font-medium">{format(parseLocalDate(record.serviceDate), "dd MMM yyyy", { locale: es })}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Monto</p>
              <p className="font-medium font-mono">${record.amount.toLocaleString("es-CL")}</p>
            </div>
            {record.paymentStatus === "partial" && (
              <div>
                <p className="text-xs text-muted-foreground">Saldo pendiente</p>
                <p className="font-medium font-mono text-blue-700">${record.amountDue.toLocaleString("es-CL")}</p>
              </div>
            )}
            {record.documentType && (
              <div>
                <p className="text-xs text-muted-foreground">Documento</p>
                <p className="font-medium capitalize">{record.documentType}</p>
              </div>
            )}
            {record.invoiceNumber && (
              <div>
                <p className="text-xs text-muted-foreground">N° Folio</p>
                <p className="font-medium font-mono">{record.invoiceNumber}</p>
              </div>
            )}
            {record.dueDate && (
              <div>
                <p className="text-xs text-muted-foreground">Vencimiento</p>
                <p className="font-medium">{format(parseLocalDate(record.dueDate), "dd MMM yyyy", { locale: es })}</p>
              </div>
            )}
            {record.paymentDate && (
              <div>
                <p className="text-xs text-muted-foreground">Fecha de pago</p>
                <p className="font-medium">{format(parseLocalDate(record.paymentDate), "dd MMM yyyy", { locale: es })}</p>
              </div>
            )}
            {record.paymentMethod && (
              <div>
                <p className="text-xs text-muted-foreground">Método de pago</p>
                <p className="font-medium">{record.paymentMethod}</p>
              </div>
            )}
            {record.reminderCount > 0 && record.lastReminderAt && (
              <div>
                <p className="text-xs text-muted-foreground">Recordatorios enviados</p>
                <p className="font-medium">{record.reminderCount} · último {format(new Date(record.lastReminderAt), "dd MMM yyyy", { locale: es })}</p>
              </div>
            )}
          </div>

          {record.invoiceUrl && (
            <>
              <Separator />
              <Button variant="outline" size="sm" className="w-full" asChild>
                <a href={record.invoiceUrl} target="_blank" rel="noopener noreferrer">
                  <FileText className="h-4 w-4 mr-2" /> Ver documento
                </a>
              </Button>
            </>
          )}
        </div>
        <SheetFooter>
          <Button className="w-full bg-[#2c3e50] hover:bg-[#1e293b] text-white" asChild>
            <Link href={`/dashboard/services/${record.serviceId}`}>
              <ExternalLink className="h-4 w-4 mr-2" /> Ver servicio completo
            </Link>
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
