"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  AlertCircle,
  Clock,
  CheckCircle,
  XCircle,
  Plus,
  Search,
  MessageSquare,
  Paperclip,
  User,
  Calendar,
  RefreshCw,
  AlertTriangle,
  Filter,
  Eye,
  Headphones,
  LifeBuoy,
} from "lucide-react"
import { SupportFileUpload } from "@/components/support-file-upload"
import { toast } from "@/hooks/use-toast"
import {
  getSupportTickets,
  getSupportMetrics,
  createSupportTicket,
  updateTicketStatus,
  addTicketResponse,
  uploadSupportAttachment,
} from "@/actions/support"
import type { SupportTicket, SupportMetrics, SupportFilters } from "@/types/support"
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  CATEGORY_LABELS,
  PRIORITY_COLORS,
  STATUS_COLORS,
  CATEGORY_COLORS,
} from "@/types/support"

export default function SupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [metrics, setMetrics] = useState<SupportMetrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null)
  const [showNewTicketDialog, setShowNewTicketDialog] = useState(false)
  const [showTicketDialog, setShowTicketDialog] = useState(false)
  const [filters, setFilters] = useState<SupportFilters>({})
  const [searchTerm, setSearchTerm] = useState("")
  const [showFilters, setShowFilters] = useState(false)

  // Estados para nuevo ticket
  const [newTicket, setNewTicket] = useState({
    subject: "",
    description: "",
    priority: "medium" as const,
    category: "general" as const,
    user_name: "",
    user_email: "",
    company_name: "",
  })
  const [newTicketFiles, setNewTicketFiles] = useState<any[]>([])

  // Estados para respuesta
  const [responseMessage, setResponseMessage] = useState("")
  const [responseFiles, setResponseFiles] = useState<any[]>([])

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      setError(null)

      const [ticketsData, metricsData] = await Promise.all([getSupportTickets(filters), getSupportMetrics()])

      setTickets(ticketsData)
      setMetrics(metricsData)
    } catch (error) {
      console.error("Error loading support data:", error)
      setError("Error al cargar los datos de soporte")
      toast({
        title: "Error",
        description: "No se pudieron cargar los datos de soporte",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleCreateTicket = async () => {
    try {
      // Upload files first if any
      const attachments = []
      for (const file of newTicketFiles) {
        const formData = new FormData()
        formData.append("file", file)
        const uploadResult = await uploadSupportAttachment(formData)
        if (uploadResult.success && uploadResult.data) {
          attachments.push({
            file_name: uploadResult.data.file_name,
            file_size: uploadResult.data.file_size,
            file_type: uploadResult.data.file_type,
            file_url: uploadResult.data.file_url,
          })
        }
      }

      const result = await createSupportTicket({
        ...newTicket,
        attachments,
      })

      if (result.success) {
        toast({
          title: "Éxito",
          description: "Ticket creado exitosamente",
        })
        setShowNewTicketDialog(false)
        setNewTicket({
          subject: "",
          description: "",
          priority: "medium",
          category: "general",
          user_name: "",
          user_email: "",
          company_name: "",
        })
        setNewTicketFiles([])
        loadData()
      } else {
        throw new Error(result.error)
      }
    } catch (error) {
      console.error("Error creating ticket:", error)
      toast({
        title: "Error",
        description: "No se pudo crear el ticket",
        variant: "destructive",
      })
    }
  }

  const handleStatusChange = async (ticketId: string, newStatus: SupportTicket["status"]) => {
    try {
      const result = await updateTicketStatus(ticketId, newStatus)
      if (result.success) {
        toast({
          title: "Éxito",
          description: "Estado actualizado exitosamente",
        })
        loadData()
        if (selectedTicket?.id === ticketId) {
          setSelectedTicket({ ...selectedTicket, status: newStatus })
        }
      } else {
        throw new Error(result.error)
      }
    } catch (error) {
      console.error("Error updating status:", error)
      toast({
        title: "Error",
        description: "No se pudo actualizar el estado",
        variant: "destructive",
      })
    }
  }

  const handleAddResponse = async () => {
    if (!selectedTicket || !responseMessage.trim()) return

    try {
      const result = await addTicketResponse(selectedTicket.id, {
        message: responseMessage,
        response_type: "admin_response",
        attachments: responseFiles,
      })

      if (result.success) {
        toast({
          title: "Éxito",
          description: "Respuesta agregada exitosamente",
        })
        setResponseMessage("")
        setResponseFiles([])
        loadData()
        // Actualizar el ticket seleccionado
        const updatedTickets = await getSupportTickets()
        const updatedTicket = updatedTickets.find((t) => t.id === selectedTicket.id)
        if (updatedTicket) {
          setSelectedTicket(updatedTicket)
        }
      } else {
        throw new Error(result.error)
      }
    } catch (error) {
      console.error("Error adding response:", error)
      toast({
        title: "Error",
        description: "No se pudo agregar la respuesta",
        variant: "destructive",
      })
    }
  }

  const filteredTickets = tickets.filter((ticket) => {
    if (!searchTerm) return true
    const search = searchTerm.toLowerCase()
    return (
      ticket.subject?.toLowerCase().includes(search) ||
      ticket.description?.toLowerCase().includes(search) ||
      ticket.user_name?.toLowerCase().includes(search) ||
      ticket.user_email?.toLowerCase().includes(search) ||
      ticket.ticket_number?.toLowerCase().includes(search) ||
      ticket.company_name?.toLowerCase().includes(search)
    )
  })

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "open":
        return <AlertCircle className="h-4 w-4" />
      case "in_progress":
        return <Clock className="h-4 w-4" />
      case "resolved":
        return <CheckCircle className="h-4 w-4" />
      case "closed":
        return <XCircle className="h-4 w-4" />
      default:
        return <AlertCircle className="h-4 w-4" />
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("es-ES", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-foreground">Cargando Soporte</h3>
            <p className="text-sm text-muted-foreground">Obteniendo tickets y métricas...</p>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center">
            <AlertTriangle className="h-8 w-8 text-destructive" />
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-foreground">Error al cargar datos</h3>
            <p className="text-sm text-muted-foreground max-w-md">{error}</p>
          </div>
          <Button onClick={loadData} variant="outline" className="bg-background">
            <RefreshCw className="h-4 w-4 mr-2" />
            Reintentar
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header con gradiente */}
      <div className="space-y-4">
        <div className="flex flex-col space-y-4 lg:flex-row lg:items-center lg:justify-between lg:space-y-0">
          <div className="space-y-2">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg">
                <Headphones className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  Soporte Técnico
                </h1>
                <p className="text-muted-foreground">Gestiona tickets de soporte y asistencia al cliente</p>
              </div>
            </div>
          </div>
          <div className="flex flex-col space-y-2 sm:flex-row sm:space-x-3 sm:space-y-0">
            <Button variant="outline" onClick={loadData} className="bg-background">
              <RefreshCw className="mr-2 h-4 w-4" />
              Actualizar
            </Button>
            <Dialog open={showNewTicketDialog} onOpenChange={setShowNewTicketDialog}>
              <DialogTrigger asChild>
                <Button className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700">
                  <Plus className="mr-2 h-4 w-4" />
                  Nuevo Ticket
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto bg-background border-border">
                <DialogHeader className="space-y-3 pb-6 border-b border-border">
                  <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                    Crear Nuevo Ticket
                  </DialogTitle>
                  <DialogDescription className="text-muted-foreground">
                    Crea un nuevo ticket de soporte para un cliente
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-6">
                  {/* Información del Cliente */}
                  <div className="space-y-4">
                    <div className="pb-2 border-b border-border">
                      <h3 className="text-lg font-semibold text-foreground">Información del Cliente</h3>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="user_name" className="text-sm font-medium text-foreground">
                          Nombre del Cliente *
                        </Label>
                        <Input
                          id="user_name"
                          value={newTicket.user_name}
                          onChange={(e) => setNewTicket({ ...newTicket, user_name: e.target.value })}
                          placeholder="Juan Pérez"
                          className="h-11 bg-background border-input focus:border-primary"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="user_email" className="text-sm font-medium text-foreground">
                          Email del Cliente *
                        </Label>
                        <Input
                          id="user_email"
                          type="email"
                          value={newTicket.user_email}
                          onChange={(e) => setNewTicket({ ...newTicket, user_email: e.target.value })}
                          placeholder="juan@empresa.com"
                          className="h-11 bg-background border-input focus:border-primary"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="company_name" className="text-sm font-medium text-foreground">
                        Empresa
                      </Label>
                      <Input
                        id="company_name"
                        value={newTicket.company_name}
                        onChange={(e) => setNewTicket({ ...newTicket, company_name: e.target.value })}
                        placeholder="Nombre de la empresa"
                        className="h-11 bg-background border-input focus:border-primary"
                      />
                    </div>
                  </div>

                  {/* Información del Ticket */}
                  <div className="space-y-4">
                    <div className="pb-2 border-b border-border">
                      <h3 className="text-lg font-semibold text-foreground">Información del Ticket</h3>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="subject" className="text-sm font-medium text-foreground">
                        Asunto *
                      </Label>
                      <Input
                        id="subject"
                        value={newTicket.subject}
                        onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
                        placeholder="Describe brevemente el problema"
                        className="h-11 bg-background border-input focus:border-primary"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="description" className="text-sm font-medium text-foreground">
                        Descripción *
                      </Label>
                      <Textarea
                        id="description"
                        value={newTicket.description}
                        onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                        placeholder="Describe detalladamente el problema o consulta"
                        rows={4}
                        className="bg-background border-input focus:border-primary resize-none"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-foreground">Prioridad</Label>
                        <Select
                          value={newTicket.priority}
                          onValueChange={(value: any) => setNewTicket({ ...newTicket, priority: value })}
                        >
                          <SelectTrigger className="h-11 bg-background border-input">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="low">Baja</SelectItem>
                            <SelectItem value="medium">Media</SelectItem>
                            <SelectItem value="high">Alta</SelectItem>
                            <SelectItem value="urgent">Urgente</SelectItem>
                            <SelectItem value="critical">Crítica</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-foreground">Categoría</Label>
                        <Select
                          value={newTicket.category}
                          onValueChange={(value: any) => setNewTicket({ ...newTicket, category: value })}
                        >
                          <SelectTrigger className="h-11 bg-background border-input">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="technical">Técnico</SelectItem>
                            <SelectItem value="billing">Facturación</SelectItem>
                            <SelectItem value="general">General</SelectItem>
                            <SelectItem value="feature_request">Solicitud de Función</SelectItem>
                            <SelectItem value="bug_report">Reporte de Bug</SelectItem>
                            <SelectItem value="account">Cuenta</SelectItem>
                            <SelectItem value="integration">Integración</SelectItem>
                            <SelectItem value="performance">Rendimiento</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  {/* Archivos Adjuntos */}
                  <div className="space-y-4">
                    <div className="pb-2 border-b border-border">
                      <h3 className="text-lg font-semibold text-foreground">Archivos Adjuntos</h3>
                    </div>
                    <SupportFileUpload onFilesChange={setNewTicketFiles} maxFiles={5} />
                  </div>

                  <div className="flex flex-col-reverse gap-3 pt-6 border-t border-border sm:flex-row sm:justify-end">
                    <Button variant="outline" onClick={() => setShowNewTicketDialog(false)} className="bg-background">
                      Cancelar
                    </Button>
                    <Button
                      onClick={handleCreateTicket}
                      className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
                    >
                      Crear Ticket
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      {/* Métricas */}
      {metrics && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="bg-background border-border">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Tickets</CardTitle>
              <MessageSquare className="h-5 w-5 text-muted-foreground" />
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="text-2xl font-bold text-foreground">{metrics.total_tickets}</div>
              <p className="text-xs text-muted-foreground">Tickets registrados</p>
            </CardContent>
          </Card>
          <Card className="bg-background border-border">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Abiertos</CardTitle>
              <AlertCircle className="h-5 w-5 text-orange-500" />
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="text-2xl font-bold text-foreground">{metrics.open_tickets}</div>
              <p className="text-xs text-muted-foreground">Pendientes de atención</p>
            </CardContent>
          </Card>
          <Card className="bg-background border-border">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">En Progreso</CardTitle>
              <Clock className="h-5 w-5 text-blue-500" />
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="text-2xl font-bold text-foreground">{metrics.in_progress_tickets}</div>
              <p className="text-xs text-muted-foreground">Siendo atendidos</p>
            </CardContent>
          </Card>
          <Card className="bg-background border-border">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Resueltos Hoy</CardTitle>
              <CheckCircle className="h-5 w-5 text-green-500" />
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="text-2xl font-bold text-foreground">{metrics.resolved_today}</div>
              <p className="text-xs text-muted-foreground">Completados hoy</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filtros */}
      <Card className="bg-background border-border">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold text-foreground">Filtros y Búsqueda</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setShowFilters(!showFilters)} className="lg:hidden">
              <Filter className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className={`space-y-4 ${showFilters ? "block" : "hidden lg:block"}`}>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por asunto, descripción, cliente o número de ticket..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 h-11 bg-background border-input focus:border-primary"
                  />
                </div>
              </div>
              <Button variant="outline" onClick={loadData} className="bg-background">
                <RefreshCw className="mr-2 h-4 w-4" />
                Actualizar
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Lista de tickets */}
      <Card className="bg-background border-border">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold text-foreground">
              Tickets de Soporte ({filteredTickets.length})
            </CardTitle>
            <div className="flex items-center space-x-2">
              <LifeBuoy className="h-5 w-5 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                {filteredTickets.filter((t) => t.status === "open").length} abiertos
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredTickets.length === 0 ? (
            <div className="text-center py-12">
              <div className="mx-auto w-16 h-16 bg-muted/50 rounded-full flex items-center justify-center mb-4">
                <MessageSquare className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">No hay tickets</h3>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                {tickets.length === 0
                  ? "No se encontraron tickets en el sistema. Crea el primer ticket para comenzar."
                  : "No hay tickets que coincidan con los filtros aplicados. Intenta ajustar tu búsqueda."}
              </p>
              <Button onClick={loadData} variant="outline" className="bg-background">
                <RefreshCw className="mr-2 h-4 w-4" />
                Actualizar
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-border">
                    <TableHead className="font-semibold text-foreground">Ticket</TableHead>
                    <TableHead className="font-semibold text-foreground">Cliente</TableHead>
                    <TableHead className="font-semibold text-foreground">Asunto</TableHead>
                    <TableHead className="font-semibold text-foreground">Estado</TableHead>
                    <TableHead className="font-semibold text-foreground">Prioridad</TableHead>
                    <TableHead className="font-semibold text-foreground">Categoría</TableHead>
                    <TableHead className="font-semibold text-foreground">Fecha</TableHead>
                    <TableHead className="font-semibold text-foreground">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTickets.map((ticket) => (
                    <TableRow key={ticket.id} className="border-border hover:bg-muted/50">
                      <TableCell className="font-mono text-sm font-medium text-foreground">
                        {ticket.ticket_number}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="font-medium text-sm text-foreground">{ticket.user_name}</div>
                          <div className="text-xs text-muted-foreground">{ticket.user_email}</div>
                          {ticket.company_name && (
                            <div className="text-xs text-muted-foreground">{ticket.company_name}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1 max-w-xs">
                          <div className="font-medium text-sm text-foreground line-clamp-1">{ticket.subject}</div>
                          <div className="text-xs text-muted-foreground line-clamp-2">{ticket.description}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={`${STATUS_COLORS[ticket.status]} border`}>
                          {getStatusIcon(ticket.status)}
                          <span className="ml-2">{STATUS_LABELS[ticket.status]}</span>
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={`${PRIORITY_COLORS[ticket.priority]} border`}>
                          {PRIORITY_LABELS[ticket.priority]}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={`${CATEGORY_COLORS[ticket.category]} border`}>
                          {CATEGORY_LABELS[ticket.category]}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{formatDate(ticket.created_at)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedTicket(ticket)
                              setShowTicketDialog(true)
                            }}
                            className="bg-background"
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            Ver
                          </Button>
                          <Select
                            value={ticket.status}
                            onValueChange={(value: any) => handleStatusChange(ticket.id, value)}
                          >
                            <SelectTrigger className="w-32 h-9 bg-background border-input">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="open">Abierto</SelectItem>
                              <SelectItem value="in_progress">En Progreso</SelectItem>
                              <SelectItem value="waiting_response">Esperando</SelectItem>
                              <SelectItem value="resolved">Resuelto</SelectItem>
                              <SelectItem value="closed">Cerrado</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog para ver ticket */}
      <Dialog open={showTicketDialog} onOpenChange={setShowTicketDialog}>
        <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto bg-background border-border">
          {selectedTicket && (
            <>
              <DialogHeader className="space-y-3 pb-6 border-b border-border">
                <DialogTitle className="flex flex-col items-start gap-3 lg:flex-row lg:items-center">
                  <span className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                    {selectedTicket.ticket_number}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Badge className={`${STATUS_COLORS[selectedTicket.status]} border`}>
                      {getStatusIcon(selectedTicket.status)}
                      <span className="ml-2">{STATUS_LABELS[selectedTicket.status]}</span>
                    </Badge>
                    <Badge className={`${PRIORITY_COLORS[selectedTicket.priority]} border`}>
                      {PRIORITY_LABELS[selectedTicket.priority]}
                    </Badge>
                  </div>
                </DialogTitle>
                <DialogDescription className="text-lg text-foreground font-medium">
                  {selectedTicket.subject}
                </DialogDescription>
              </DialogHeader>

              <Tabs defaultValue="details" className="w-full">
                <TabsList className="grid w-full grid-cols-3 bg-muted">
                  <TabsTrigger value="details" className="data-[state=active]:bg-background">
                    Detalles
                  </TabsTrigger>
                  <TabsTrigger value="responses" className="data-[state=active]:bg-background">
                    Respuestas ({selectedTicket.support_ticket_responses?.length || 0})
                  </TabsTrigger>
                  <TabsTrigger value="attachments" className="data-[state=active]:bg-background">
                    Archivos ({selectedTicket.support_attachments?.length || 0})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="details" className="space-y-6 mt-6">
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <Card className="bg-background border-border">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg font-semibold text-foreground flex items-center">
                          <User className="h-5 w-5 mr-2" />
                          Cliente
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div>
                          <Label className="text-sm font-medium text-muted-foreground">Nombre</Label>
                          <p className="text-foreground font-medium">{selectedTicket.user_name}</p>
                        </div>
                        <div>
                          <Label className="text-sm font-medium text-muted-foreground">Email</Label>
                          <p className="text-foreground">{selectedTicket.user_email}</p>
                        </div>
                        {selectedTicket.company_name && (
                          <div>
                            <Label className="text-sm font-medium text-muted-foreground">Empresa</Label>
                            <p className="text-foreground">{selectedTicket.company_name}</p>
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    <Card className="bg-background border-border">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-lg font-semibold text-foreground flex items-center">
                          <Calendar className="h-5 w-5 mr-2" />
                          Información del Ticket
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div>
                          <Label className="text-sm font-medium text-muted-foreground">Fecha de Creación</Label>
                          <p className="text-foreground">{formatDate(selectedTicket.created_at)}</p>
                        </div>
                        <div>
                          <Label className="text-sm font-medium text-muted-foreground">Categoría</Label>
                          <div className="mt-1">
                            <Badge className={`${CATEGORY_COLORS[selectedTicket.category]} border`}>
                              {CATEGORY_LABELS[selectedTicket.category]}
                            </Badge>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <Card className="bg-background border-border">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg font-semibold text-foreground">Descripción</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="bg-muted/50 rounded-lg p-4 border border-border">
                        <p className="whitespace-pre-wrap text-foreground leading-relaxed">
                          {selectedTicket.description}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="responses" className="space-y-6 mt-6">
                  <div className="max-h-[400px] space-y-4 overflow-y-auto">
                    {selectedTicket.support_ticket_responses?.map((response) => (
                      <Card key={response.id} className="bg-background border-border">
                        <CardContent className="p-4">
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start mb-3">
                            <div className="space-y-1">
                              <div className="font-semibold text-foreground">{response.author_name}</div>
                              <div className="text-sm text-muted-foreground">{formatDate(response.created_at)}</div>
                            </div>
                            <Badge
                              variant={response.response_type === "admin_response" ? "default" : "secondary"}
                              className="w-fit"
                            >
                              {response.response_type === "admin_response" ? "Admin" : "Cliente"}
                            </Badge>
                          </div>
                          <div className="bg-muted/50 rounded-lg p-3 border border-border">
                            <p className="whitespace-pre-wrap text-foreground leading-relaxed">{response.message}</p>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  {/* Agregar respuesta */}
                  <Card className="bg-background border-border">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg font-semibold text-foreground">Agregar Respuesta</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-foreground">Mensaje</Label>
                        <Textarea
                          placeholder="Escribe tu respuesta..."
                          value={responseMessage}
                          onChange={(e) => setResponseMessage(e.target.value)}
                          rows={4}
                          className="bg-background border-input focus:border-primary resize-none"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-foreground">Archivos Adjuntos</Label>
                        <SupportFileUpload onFilesChange={setResponseFiles} maxFiles={3} />
                      </div>
                      <Button
                        onClick={handleAddResponse}
                        disabled={!responseMessage.trim()}
                        className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
                      >
                        Enviar Respuesta
                      </Button>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="attachments" className="space-y-6 mt-6">
                  {selectedTicket.support_attachments?.length ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                      {selectedTicket.support_attachments.map((attachment) => (
                        <Card key={attachment.id} className="bg-background border-border">
                          <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                              <div className="p-2 bg-muted rounded-lg">
                                <Paperclip className="h-5 w-5 text-muted-foreground" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="font-medium text-sm text-foreground truncate">
                                  {attachment.file_name}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {(attachment.file_size / 1024 / 1024).toFixed(2)} MB
                                </div>
                              </div>
                              <Button variant="outline" size="sm" asChild className="bg-background">
                                <a href={attachment.file_url} target="_blank" rel="noopener noreferrer">
                                  Ver
                                </a>
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <div className="mx-auto w-16 h-16 bg-muted/50 rounded-full flex items-center justify-center mb-4">
                        <Paperclip className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <h3 className="text-lg font-semibold text-foreground mb-2">No hay archivos adjuntos</h3>
                      <p className="text-muted-foreground">Este ticket no tiene archivos adjuntos.</p>
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
