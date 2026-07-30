"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import {
  FileCheck,
  CheckCircle,
  XCircle,
  Clock,
  MessageSquare,
} from "lucide-react"
import { toast } from "sonner"
import { getCompanyPermissionRequests, reviewPermissionRequest } from "@/actions/permissions"
import type { PermissionRequest } from "@/types/attendance"

interface PermissionRequestsProps {
  companyId: string
}

export function PermissionRequests({ companyId }: PermissionRequestsProps) {
  const [requests, setRequests] = useState<PermissionRequest[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedRequest, setSelectedRequest] = useState<PermissionRequest | null>(null)
  const [adminNotes, setAdminNotes] = useState("")
  const [isProcessing, setIsProcessing] = useState(false)

  const fetchRequests = useCallback(async () => {
    setIsLoading(true)
    const result = await getCompanyPermissionRequests()
    if (result.success && result.data) {
      setRequests(result.data)
    }
    setIsLoading(false)
  }, [])

  useEffect(() => {
    fetchRequests()
  }, [fetchRequests])

  const handleReview = async (action: "approved" | "rejected") => {
    if (!selectedRequest) return

    setIsProcessing(true)
    const result = await reviewPermissionRequest(selectedRequest.id, action, adminNotes || undefined)
    setIsProcessing(false)

    if (result.success) {
      toast.success(result.message)
      setSelectedRequest(null)
      setAdminNotes("")
      fetchRequests()
    } else {
      toast.error(result.error || "Error al procesar")
    }
  }

  const pending = requests.filter((r) => r.status === "pending")
  const approved = requests.filter((r) => r.status === "approved")
  const rejected = requests.filter((r) => r.status === "rejected")

  const typeLabels: Record<string, string> = {
    half_day: "Medio día",
    full_day: "Día completo",
    vacation: "Vacaciones",
  }

  const statusConfig: Record<string, { color: string; icon: React.ElementType }> = {
    pending: { color: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200", icon: Clock },
    approved: { color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200", icon: CheckCircle },
    rejected: { color: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-200", icon: XCircle },
  }

  const RequestCard = ({ request }: { request: PermissionRequest }) => {
    const config = statusConfig[request.status]
    const Icon = config.icon

    return (
      <Card className="hover:shadow-md transition-shadow">
        <CardContent className="p-4">
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <p className="text-sm font-semibold">
                  {(request as any).technician?.full_name || "Técnico"}
                </p>
                <Badge className={`rounded-full text-[10px] ${config.color}`}>
                  <Icon className="h-3 w-3 mr-1" />
                  {request.status === "pending" ? "Pendiente" : request.status === "approved" ? "Aprobado" : "Rechazado"}
                </Badge>
              </div>

              <p className="text-xs text-muted-foreground mb-2">
                {typeLabels[request.permission_type]}
                {request.permission_date && ` — ${request.permission_date}`}
                {request.start_date && request.end_date && ` — ${request.start_date} al ${request.end_date}`}
                {request.total_days > 0 && ` (${request.total_days} días)`}
              </p>

              <p className="text-xs text-muted-foreground">
                <MessageSquare className="h-3 w-3 inline mr-1" />
                {request.reason}
              </p>

              {request.admin_notes && (
                <p className="text-xs text-muted-foreground mt-1 italic">
                  Nota admin: {request.admin_notes}
                </p>
              )}
            </div>

            {request.status === "pending" && (
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl ml-2"
                onClick={() => setSelectedRequest(request)}
              >
                Revisar
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-3 h-auto p-1">
          <TabsTrigger value="pending" className="text-xs">
            Pendientes ({pending.length})
          </TabsTrigger>
          <TabsTrigger value="approved" className="text-xs">
            Aprobados ({approved.length})
          </TabsTrigger>
          <TabsTrigger value="rejected" className="text-xs">
            Rechazados ({rejected.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-4">
          {pending.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-muted-foreground">
                No hay solicitudes pendientes
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {pending.map((request) => (
                <RequestCard key={request.id} request={request} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="approved" className="mt-4">
          <div className="space-y-3">
            {approved.map((request) => (
              <RequestCard key={request.id} request={request} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="rejected" className="mt-4">
          <div className="space-y-3">
            {rejected.map((request) => (
              <RequestCard key={request.id} request={request} />
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Review dialog */}
      <Dialog open={!!selectedRequest} onOpenChange={() => setSelectedRequest(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileCheck className="h-5 w-5" />
              Revisar Solicitud
            </DialogTitle>
          </DialogHeader>

          {selectedRequest && (
            <div className="space-y-4 mt-4">
              <div className="p-3 rounded-xl bg-muted/50">
                <p className="text-sm font-semibold">
                  {(selectedRequest as any).technician?.full_name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {typeLabels[selectedRequest.permission_type]}
                  {selectedRequest.permission_date && ` — ${selectedRequest.permission_date}`}
                  {selectedRequest.start_date && selectedRequest.end_date && ` — ${selectedRequest.start_date} al ${selectedRequest.end_date}`}
                </p>
                <p className="text-xs mt-2">{selectedRequest.reason}</p>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium">Nota (opcional)</label>
                <Textarea
                  placeholder="Agregar observación..."
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  rows={2}
                />
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1 rounded-xl text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                  onClick={() => handleReview("approved")}
                  disabled={isProcessing}
                >
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Aprobar
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 rounded-xl text-red-600 border-red-200 hover:bg-red-50"
                  onClick={() => handleReview("rejected")}
                  disabled={isProcessing}
                >
                  <XCircle className="h-4 w-4 mr-2" />
                  Rechazar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
