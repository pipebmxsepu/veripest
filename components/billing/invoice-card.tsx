"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  FileTextIcon,
  MoreVerticalIcon,
  CheckIcon,
  UndoIcon,
  TrashIcon,
  DownloadIcon,
  CalendarIcon,
  DollarSignIcon,
  EditIcon,
  UploadIcon,
  AlertTriangleIcon,
} from "lucide-react"
import type { Invoice } from "@/types/billing"

interface InvoiceCardProps {
  invoice: Invoice
  onMarkAsPaid: (invoice: Invoice) => void
  onRevertPayment: (invoice: Invoice) => void
  onEdit: (invoice: Invoice) => void
  onDelete: (invoice: Invoice) => void
  onUploadPDF?: (invoice: Invoice) => void
}

export function InvoiceCard({
  invoice,
  onMarkAsPaid,
  onRevertPayment,
  onEdit,
  onDelete,
  onUploadPDF,
}: InvoiceCardProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case "paid":
        return "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200 border-green-200 dark:border-green-800"
      case "pending":
        return "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200 border-yellow-200 dark:border-yellow-800"
      case "overdue":
        return "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800"
      case "cancelled":
        return "bg-gray-100 dark:bg-gray-900/30 text-gray-800 dark:text-gray-200 border-gray-200 dark:border-gray-800"
      default:
        return "bg-muted text-muted-foreground border-border"
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case "paid":
        return "Pagada"
      case "pending":
        return "Pendiente"
      case "overdue":
        return "Vencida"
      case "cancelled":
        return "Cancelada"
      default:
        return status
    }
  }

  const isOverdue = () => {
    if (invoice.status === "paid" || invoice.status === "cancelled") return false
    const dueDate = new Date(invoice.due_date)
    const today = new Date()
    return dueDate < today
  }

  const getDaysUntilDue = () => {
    const dueDate = new Date(invoice.due_date)
    const today = new Date()
    const diffTime = dueDate.getTime() - today.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    return diffDays
  }

  return (
    <Card className="bg-background border rounded-xl hover:shadow-lg transition-all duration-200 relative">
      {isOverdue() && (
        <div className="absolute -top-1 -right-1 p-1 bg-red-500 rounded-full">
          <AlertTriangleIcon className="h-3 w-3 text-white" />
        </div>
      )}

      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-500/10">
              <FileTextIcon className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <CardTitle className="text-lg font-bold text-foreground">
                {invoice.invoice_number || `Factura #${invoice.id.slice(0, 8)}`}
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-1">{invoice.company?.name || "Empresa no encontrada"}</p>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0 rounded-full hover:bg-muted">
                <MoreVerticalIcon className="h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl bg-background border shadow-xl z-50">
              <DropdownMenuItem onClick={() => onEdit(invoice)} className="rounded-lg">
                <EditIcon className="mr-2 h-4 w-4 text-blue-600" />
                Editar factura
              </DropdownMenuItem>

              {invoice.status === "pending" && (
                <DropdownMenuItem onClick={() => onMarkAsPaid(invoice)} className="rounded-lg">
                  <CheckIcon className="mr-2 h-4 w-4 text-green-600" />
                  Marcar como pagada
                </DropdownMenuItem>
              )}

              {invoice.status === "paid" && (
                <DropdownMenuItem onClick={() => onRevertPayment(invoice)} className="rounded-lg">
                  <UndoIcon className="mr-2 h-4 w-4 text-orange-600" />
                  Revertir pago
                </DropdownMenuItem>
              )}

              {invoice.sii_pdf_url ? (
                <DropdownMenuItem asChild className="rounded-lg">
                  <a href={invoice.sii_pdf_url} target="_blank" rel="noopener noreferrer">
                    <DownloadIcon className="mr-2 h-4 w-4 text-blue-600" />
                    Descargar PDF
                  </a>
                </DropdownMenuItem>
              ) : (
                onUploadPDF && (
                  <DropdownMenuItem onClick={() => onUploadPDF(invoice)} className="rounded-lg">
                    <UploadIcon className="mr-2 h-4 w-4 text-blue-600" />
                    Subir PDF
                  </DropdownMenuItem>
                )
              )}

              <DropdownMenuItem
                onClick={() => onDelete(invoice)}
                className="rounded-lg text-destructive focus:text-destructive"
              >
                <TrashIcon className="mr-2 h-4 w-4" />
                Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <Badge className={`rounded-full ${getStatusColor(invoice.status)}`}>{getStatusText(invoice.status)}</Badge>
          <div className="flex items-center gap-1 text-lg font-bold text-emerald-600">
            <DollarSignIcon className="h-4 w-4" />${invoice.total_amount.toLocaleString()}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">Fecha emisión</p>
            <div className="flex items-center gap-1 font-medium">
              <CalendarIcon className="h-3 w-3 text-muted-foreground" />
              {new Date(invoice.issue_date).toLocaleDateString()}
            </div>
          </div>
          <div>
            <p className="text-muted-foreground">Fecha vencimiento</p>
            <div className="flex items-center gap-1 font-medium">
              <CalendarIcon className="h-3 w-3 text-muted-foreground" />
              {new Date(invoice.due_date).toLocaleDateString()}
              {invoice.status !== "paid" && invoice.status !== "cancelled" && (
                <span className={`text-xs ml-1 ${isOverdue() ? "text-red-600" : "text-muted-foreground"}`}>
                  ({getDaysUntilDue() > 0 ? `${getDaysUntilDue()} días` : `${Math.abs(getDaysUntilDue())} días vencida`}
                  )
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Información del período facturado */}
        <div className="p-3 bg-muted/50 rounded-xl">
          <p className="text-xs text-muted-foreground mb-1">Período facturado</p>
          <p className="text-sm font-medium">
            {new Date(invoice.period_start).toLocaleDateString()} - {new Date(invoice.period_end).toLocaleDateString()}
          </p>
        </div>

        {/* Desglose de montos */}
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Monto neto:</span>
            <span className="font-medium">${invoice.amount.toLocaleString()}</span>
          </div>
          {invoice.total_amount - invoice.amount > 0 && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">IVA:</span>
              <span className="font-medium">${(invoice.total_amount - invoice.amount).toLocaleString()}</span>
            </div>
          )}
          <div className="flex justify-between border-t pt-2">
            <span className="font-medium">Total:</span>
            <span className="font-bold text-emerald-600">${invoice.total_amount.toLocaleString()}</span>
          </div>
        </div>

        {/* Estado del PDF */}
        <div className="flex items-center gap-2 p-2 bg-muted/30 rounded-lg">
          <FileTextIcon className="h-4 w-4 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">
            {invoice.sii_pdf_url ? "PDF adjunto" : "Sin PDF adjunto"}
          </span>
          {invoice.sii_pdf_url && (
            <Button variant="ghost" size="sm" asChild className="ml-auto h-6 px-2 text-xs rounded-md">
              <a href={invoice.sii_pdf_url} target="_blank" rel="noopener noreferrer">
                Ver
              </a>
            </Button>
          )}
        </div>

        {invoice.notes && (
          <div className="p-3 bg-muted/50 rounded-xl">
            <p className="text-xs text-muted-foreground mb-1">Notas</p>
            <p className="text-xs">{invoice.notes}</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
