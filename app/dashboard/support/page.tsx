"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { toast } from "sonner"
import {
  LifeBuoy,
  Plus,
  Search,
  MessageSquare,
  Clock,
  CheckCircle,
  AlertCircle,
  Send,
  Loader2,
} from "lucide-react"
import {
  getSupportTickets,
  createCompanyTicket,
  addTicketResponse,
} from "@/actions/support"
import type { SupportTicket } from "@/types/support"

const statusConfig: Record<string, { label: string; color: string }> = {
  open: { label: "Abierto", color: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400" },
  in_progress: { label: "En Progreso", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400" },
  waiting_response: { label: "Esperando Respuesta", color: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400" },
  resolved: { label: "Resuelto", color: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" },
  closed: { label: "Cerrado", color: "bg-gray-100 text-gray-800 dark:bg-gray-800/50 dark:text-gray-400" },
}

const priorityConfig: Record<string, { label: string; color: string }> = {
  low: { label: "Baja", color: "bg-gray-100 text-gray-800 dark:bg-gray-800/50 dark:text-gray-400" },
  medium: { label: "Media", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400" },
  high: { label: "Alta", color: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400" },
  urgent: { label: "Urgente", color: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400" },
}

export default function DashboardSupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [showCreate, setShowCreate] = useState(false)
  const [showDetail, setShowDetail] = useState<SupportTicket | null>(null)
  const [createLoading, setCreateLoading] = useState(false)
  const [newForm, setNewForm] = useState({
    subject: "",
    description: "",
    priority: "medium" as string,
    category: "general" as string,
  })
  const [replyText, setReplyText] = useState("")
  const [replyLoading, setReplyLoading] = useState(false)

  useEffect(() => {
    loadTickets()
  }, [])

  const loadTickets = async () => {
    setLoading(true)
    const data = await getSupportTickets()
    setTickets(data)
    setLoading(false)
  }

  const handleCreate = async () => {
    if (!newForm.subject.trim() || !newForm.description.trim()) {
      toast.error("Completa todos los campos obligatorios")
      return
    }
    setCreateLoading(true)
    const result = await createCompanyTicket({
      subject: newForm.subject,
      description: newForm.description,
      priority: newForm.priority as any,
      category: newForm.category,
    })
    setCreateLoading(false)
    if (result.success) {
      toast.success("Ticket creado exitosamente")
      setShowCreate(false)
      setNewForm({ subject: "", description: "", priority: "medium", category: "general" })
      loadTickets()
    } else {
      toast.error(result.error || "Error al crear ticket")
    }
  }

  const handleReply = async () => {
    if (!showDetail || !replyText.trim()) return
    setReplyLoading(true)
    const result = await addTicketResponse(showDetail.id, {
      message: replyText,
      response_type: "user_response",
    })
    setReplyLoading(false)
    if (result.success) {
      toast.success("Respuesta enviada")
      setReplyText("")
      const data = await getSupportTickets()
      setTickets(data)
      setShowDetail((prev) => data.find((t) => t.id === prev?.id) || null)
    } else {
      toast.error("Error al enviar respuesta")
    }
  }

  const openTickets = tickets.filter((t) => t.status === "open" || t.status === "in_progress" || t.status === "waiting_response")
  const closedTickets = tickets.filter((t) => t.status === "resolved" || t.status === "closed")
  const filteredTickets = (search
    ? tickets.filter((t) =>
        t.subject?.toLowerCase().includes(search.toLowerCase()) ||
        t.ticket_number?.toLowerCase().includes(search.toLowerCase())
      )
    : openTickets)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-md">
            <LifeBuoy className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Soporte</h1>
            <p className="text-muted-foreground text-sm">Centro de ayuda y soporte técnico</p>
          </div>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          Nuevo Ticket
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="rounded-2xl">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                <MessageSquare className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{tickets.length}</p>
                <p className="text-xs text-muted-foreground">Total</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-orange-100 dark:bg-orange-900/30">
                <Clock className="h-4 w-4 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{openTickets.length}</p>
                <p className="text-xs text-muted-foreground">Abiertos</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
                <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{closedTickets.length}</p>
                <p className="text-xs text-muted-foreground">Resueltos</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-red-100 dark:bg-red-900/30">
                <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{tickets.filter((t) => t.priority === "urgent" || t.priority === "high").length}</p>
                <p className="text-xs text-muted-foreground">Urgentes</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <Card className="rounded-2xl">
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar tickets..."
              className="pl-10"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Tickets list */}
      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="text-lg">Tickets Abiertos</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <LifeBuoy className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No hay tickets abiertos</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => setShowCreate(true)}>
                Crear Ticket
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTickets.map((ticket) => {
                const status = statusConfig[ticket.status] || statusConfig.open
                const priority = priorityConfig[ticket.priority] || priorityConfig.medium
                return (
                  <div
                    key={ticket.id}
                    className="flex items-center justify-between p-4 rounded-xl border hover:bg-muted/50 cursor-pointer transition-colors"
                    onClick={() => setShowDetail(ticket)}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-mono text-muted-foreground">
                          #{ticket.ticket_number}
                        </span>
                        <Badge variant="secondary" className={`${status.color} text-xs`}>
                          {status.label}
                        </Badge>
                        <Badge variant="secondary" className={`${priority.color} text-xs`}>
                          {priority.label}
                        </Badge>
                      </div>
                      <p className="font-medium truncate">{ticket.subject}</p>
                      <p className="text-sm text-muted-foreground truncate mt-0.5">
                        {ticket.description}
                      </p>
                    </div>
                    <div className="text-right text-xs text-muted-foreground ml-4 shrink-0">
                      {ticket.created_at
                        ? new Date(ticket.created_at).toLocaleDateString("es-CL")
                        : ""}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Closed tickets */}
      {closedTickets.length > 0 && (
        <Card className="rounded-2xl">
          <CardHeader>
            <CardTitle className="text-lg">Tickets Cerrados</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {closedTickets.slice(0, 10).map((ticket) => {
                const status = statusConfig[ticket.status] || statusConfig.closed
                return (
                  <div
                    key={ticket.id}
                    className="flex items-center justify-between p-4 rounded-xl border hover:bg-muted/50 cursor-pointer transition-colors opacity-60"
                    onClick={() => setShowDetail(ticket)}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-mono text-muted-foreground">
                          #{ticket.ticket_number}
                        </span>
                        <Badge variant="secondary" className={`${status.color} text-xs`}>
                          {status.label}
                        </Badge>
                      </div>
                      <p className="font-medium truncate">{ticket.subject}</p>
                    </div>
                    <div className="text-right text-xs text-muted-foreground ml-4 shrink-0">
                      {ticket.created_at
                        ? new Date(ticket.created_at).toLocaleDateString("es-CL")
                        : ""}
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Create dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle>Crear Ticket de Soporte</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Asunto *</Label>
              <Input
                placeholder="Ej: Problema con facturación"
                value={newForm.subject}
                onChange={(e) => setNewForm({ ...newForm, subject: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Prioridad</Label>
                <Select value={newForm.priority} onValueChange={(v) => setNewForm({ ...newForm, priority: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Baja</SelectItem>
                    <SelectItem value="medium">Media</SelectItem>
                    <SelectItem value="high">Alta</SelectItem>
                    <SelectItem value="urgent">Urgente</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Categoría</Label>
                <Select value={newForm.category} onValueChange={(v) => setNewForm({ ...newForm, category: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="technical">Técnico</SelectItem>
                    <SelectItem value="billing">Facturación</SelectItem>
                    <SelectItem value="general">General</SelectItem>
                    <SelectItem value="feature_request">Sugerencia</SelectItem>
                    <SelectItem value="bug_report">Reporte de Error</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Descripción *</Label>
              <Textarea
                placeholder="Describe tu problema o consulta en detalle..."
                rows={5}
                value={newForm.description}
                onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCreate(false)}>
                Cancelar
              </Button>
              <Button onClick={handleCreate} disabled={createLoading}>
                {createLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Crear Ticket
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Detail dialog */}
      <Dialog open={!!showDetail} onOpenChange={() => setShowDetail(null)}>
        <DialogContent className="max-w-2xl rounded-2xl max-h-[90vh] overflow-y-auto">
          {showDetail && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-mono text-muted-foreground">
                    #{showDetail.ticket_number}
                  </span>
                  <Badge variant="secondary" className={`${statusConfig[showDetail.status]?.color || ""}`}>
                    {statusConfig[showDetail.status]?.label || showDetail.status}
                  </Badge>
                </div>
                <DialogTitle>{showDetail.subject}</DialogTitle>
              </DialogHeader>

              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-muted/50">
                  <p className="text-sm whitespace-pre-wrap">{showDetail.description}</p>
                </div>

                {/* Responses */}
                {showDetail.support_ticket_responses && showDetail.support_ticket_responses.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="font-medium text-sm">Respuestas</h4>
                    {showDetail.support_ticket_responses.map((resp: any) => (
                      <div
                        key={resp.id}
                        className={`p-3 rounded-xl border ${
                          resp.response_type === "admin_response"
                            ? "bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800"
                            : "bg-white dark:bg-card"
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-sm">{resp.author_name}</span>
                          <span className="text-xs text-muted-foreground">
                            {resp.created_at ? new Date(resp.created_at).toLocaleString("es-CL") : ""}
                          </span>
                        </div>
                        <p className="text-sm whitespace-pre-wrap">{resp.message}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Reply */}
                {(showDetail.status === "open" || showDetail.status === "in_progress" || showDetail.status === "waiting_response") && (
                  <div className="space-y-2">
                    <Label>Escribir respuesta</Label>
                    <Textarea
                      placeholder="Escribe tu respuesta..."
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                    />
                    <Button onClick={handleReply} disabled={replyLoading || !replyText.trim()} size="sm" className="gap-2">
                      {replyLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      Enviar Respuesta
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
