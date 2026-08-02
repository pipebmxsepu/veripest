"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  CheckCircle2,
  XCircle,
  Clock,
  User,
  Package,
  Loader2,
  InboxIcon,
  CircleDot,
} from "lucide-react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { toast } from "sonner"
import { reviewStockRequest } from "@/actions/stock-requests"
import type { StockRequest } from "@/types/operational"

interface StockRequestsPanelProps {
  requests: StockRequest[]
}

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string }
> = {
  pending: { label: "Pendiente", color: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20" },
  approved: { label: "Aprobada", color: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20" },
  rejected: { label: "Rechazada", color: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20" },
}

interface ReviewDialogState {
  open: boolean
  request: StockRequest | null
  action: "approved" | "rejected" | null
}

export function StockRequestsPanel({ requests }: StockRequestsPanelProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [adminNotes, setAdminNotes] = useState("")
  const [reviewDialog, setReviewDialog] = useState<ReviewDialogState>({
    open: false,
    request: null,
    action: null,
  })

  const pending = requests.filter((r) => r.status === "pending")
  const processed = requests.filter((r) => r.status !== "pending")
  const approved = requests.filter((r) => r.status === "approved")
  const rejected = requests.filter((r) => r.status === "rejected")

  const openReview = (request: StockRequest, action: "approved" | "rejected") => {
    setAdminNotes("")
    setReviewDialog({ open: true, request, action })
  }

  const handleReview = () => {
    if (!reviewDialog.request || !reviewDialog.action) return

    startTransition(async () => {
      const result = await reviewStockRequest(
        reviewDialog.request!.id,
        reviewDialog.action!,
        adminNotes || undefined,
      )

      if (result.success) {
        toast.success(
          reviewDialog.action === "approved"
            ? "Solicitud aprobada. El stock fue transferido a la bodega del técnico."
            : "Solicitud rechazada.",
        )
        setReviewDialog({ open: false, request: null, action: null })
        setAdminNotes("")
        router.refresh()
      } else {
        toast.error(result.error || "Error al procesar la solicitud")
      }
    })
  }

  const RequestCard = ({ req }: { req: StockRequest }) => {
    const config = STATUS_CONFIG[req.status] || STATUS_CONFIG.pending
    const product = req.product as any
    const technician = req.technician as any

    return (
      <Card>
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex-shrink-0 mt-0.5">
                <Package className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">{product?.name || "Producto"}</p>
                <p className="text-sm text-muted-foreground">
                  {req.quantity_requested} {product?.storage_unit || ""}
                </p>
                {product?.main_warehouse_stock !== undefined && req.status === "pending" && (
                  <p className="text-xs text-muted-foreground">
                    Disponible en bodega: {product.main_warehouse_stock} {product.storage_unit}
                  </p>
                )}
              </div>
            </div>
            <Badge className={`${config.color} flex-shrink-0`} variant="outline">
              {config.label}
            </Badge>
          </div>

          <div className="flex items-center gap-2 mb-2">
            <User className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
            <span className="text-sm text-muted-foreground truncate">
              {technician?.full_name || "Técnico"}
            </span>
          </div>

          {req.reason && (
            <p className="text-xs text-muted-foreground bg-muted rounded px-2 py-1.5 mb-2">
              Motivo: {req.reason}
            </p>
          )}

          {req.admin_notes && (
            <p className="text-xs text-muted-foreground bg-muted rounded px-2 py-1.5 mb-2">
              Nota admin: {req.admin_notes}
            </p>
          )}

          {/* Timeline */}
          <div className="flex items-center gap-1.5 mt-2 mb-1">
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <CircleDot className="h-2.5 w-2.5 text-blue-500 dark:text-blue-400" />
              <span>Solicitado {format(new Date(req.created_at), "dd MMM, HH:mm", { locale: es })}</span>
            </div>
            {req.status !== "pending" && req.reviewed_at && (
              <>
                <div className="h-px flex-1 bg-border" />
                <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                  {req.status === "approved" ? (
                    <CheckCircle2 className="h-2.5 w-2.5 text-emerald-500 dark:text-emerald-400" />
                   ) : (
                     <XCircle className="h-2.5 w-2.5 text-red-500 dark:text-red-400" />
                  )}
                  <span>{req.status === "approved" ? "Aprobado" : "Rechazado"} {format(new Date(req.reviewed_at), "dd MMM, HH:mm", { locale: es })}</span>
                </div>
              </>
            )}
            {req.status === "pending" && (
              <>
                <div className="h-px flex-1 bg-border border-dashed" />
                <div className="flex items-center gap-1 text-[10px] text-amber-500">
                  <Clock className="h-2.5 w-2.5" />
                  <span>Pendiente</span>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center justify-between mt-3">
            <span className="text-xs text-muted-foreground">
              {format(new Date(req.created_at), "dd MMM yyyy, HH:mm", { locale: es })}
            </span>

            {req.status === "pending" && (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 hover:text-red-600"
                  onClick={() => openReview(req, "rejected")}
                >
                  <XCircle className="h-3.5 w-3.5 mr-1" />
                  Rechazar
                </Button>
                <Button
                  size="sm"
                  className="h-8 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
                  onClick={() => openReview(req, "approved")}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                  Aprobar
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      {/* Summary */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-xl font-bold text-amber-600 dark:text-amber-400">{pending.length}</p>
            <p className="text-[10px] text-muted-foreground">Pendientes</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{approved.length}</p>
            <p className="text-[10px] text-muted-foreground">Aprobadas</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-xl font-bold text-red-600 dark:text-red-400">{rejected.length}</p>
            <p className="text-[10px] text-muted-foreground">Rechazadas</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="grid w-full max-w-xs grid-cols-2 mb-4">
          <TabsTrigger value="pending" className="relative">
            Pendientes
            {pending.length > 0 && (
              <span className="ml-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white">
                {pending.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="history">Historial</TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="space-y-3">
          {pending.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <InboxIcon className="h-12 w-12 text-muted-foreground mb-3" />
                <p className="font-semibold text-muted-foreground">Sin solicitudes pendientes</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Las solicitudes de los técnicos aparecerán aquí.
                </p>
              </CardContent>
            </Card>
          ) : (
            pending.map((req) => <RequestCard key={req.id} req={req} />)
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-3">
          {processed.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Clock className="h-12 w-12 text-muted-foreground mb-3" />
                <p className="font-semibold text-muted-foreground">Sin historial</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Las solicitudes procesadas aparecerán aquí.
                </p>
              </CardContent>
            </Card>
          ) : (
            processed.map((req) => <RequestCard key={req.id} req={req} />)
          )}
        </TabsContent>
      </Tabs>

      {/* Dialog de confirmación aprobar/rechazar */}
      <Dialog
        open={reviewDialog.open}
        onOpenChange={(v) => setReviewDialog({ open: v, request: null, action: null })}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {reviewDialog.action === "approved" ? "Aprobar solicitud" : "Rechazar solicitud"}
            </DialogTitle>
            <DialogDescription>
              {reviewDialog.action === "approved"
                ? "Se transferirá el stock solicitado a la bodega del técnico automáticamente."
                : "El técnico recibirá tu nota explicando el rechazo."}
            </DialogDescription>
          </DialogHeader>

          {reviewDialog.request && (
            <div className="space-y-4">
              <div className="bg-muted rounded-lg p-3 text-sm space-y-1">
                <p>
                  <span className="text-muted-foreground">Técnico: </span>
                  <span className="font-medium">
                    {(reviewDialog.request.technician as any)?.full_name}
                  </span>
                </p>
                <p>
                  <span className="text-muted-foreground">Producto: </span>
                  <span className="font-medium">
                    {(reviewDialog.request.product as any)?.name}
                  </span>
                </p>
                <p>
                  <span className="text-muted-foreground">Cantidad: </span>
                  <span className="font-medium">
                    {reviewDialog.request.quantity_requested}{" "}
                    {(reviewDialog.request.product as any)?.storage_unit}
                  </span>
                </p>
                {reviewDialog.request.reason && (
                  <p>
                    <span className="text-muted-foreground">Motivo del técnico: </span>
                    {reviewDialog.request.reason}
                  </p>
                )}
              </div>

              <div>
                <Label>
                  Nota para el técnico{" "}
                  {reviewDialog.action === "rejected" ? "(requerida)" : "(opcional)"}
                </Label>
                <Textarea
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder={
                    reviewDialog.action === "approved"
                      ? "Ej: Transferencia realizada, recógelo en oficina..."
                      : "Ej: No hay stock disponible, espera hasta el viernes..."
                  }
                  rows={3}
                  className="mt-1"
                />
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setReviewDialog({ open: false, request: null, action: null })}
                  disabled={isPending}
                >
                  Cancelar
                </Button>
                <Button
                  className={`flex-1 ${
                    reviewDialog.action === "approved"
                      ? "bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
                      : "bg-red-600 hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-700"
                  }`}
                  onClick={handleReview}
                  disabled={
                    isPending ||
                    (reviewDialog.action === "rejected" && !adminNotes.trim())
                  }
                >
                  {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {reviewDialog.action === "approved" ? "Confirmar aprobación" : "Confirmar rechazo"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
