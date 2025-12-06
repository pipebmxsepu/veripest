"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { createCompany, updateCompany, deleteCompany } from "@/actions/company"
import { getCompanyMetrics, getAllCompaniesMetrics } from "@/actions/company-metrics"
import type { Company } from "@/types/company"
import type { CompanyMetrics } from "@/actions/company-metrics"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Progress } from "@/components/ui/progress"
import {
  PlusIcon,
  Building2Icon,
  MapPinIcon,
  UserIcon,
  MailIcon,
  MoreHorizontalIcon,
  SearchIcon,
  FilterIcon,
  TrendingUpIcon,
  ClockIcon,
  EditIcon,
  AlertCircleIcon,
  PhoneIcon,
  ScaleIcon,
  TargetIcon,
  Loader2Icon,
  CheckCircleIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
  DollarSignIcon,
  StarIcon,
  UsersIcon,
  BarChart3Icon,
  TrendingDownIcon,
  ActivityIcon,
  BuildingIcon,
} from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { Textarea } from "@/components/ui/textarea"
import { RutInput } from "@/components/ui/rut-input"

export default function CompaniesPage() {
  const router = useRouter()
  const { toast } = useToast()
  const formRef = useRef<HTMLFormElement>(null)

  const [companies, setCompanies] = useState<Company[]>([])
  const [filteredCompanies, setFilteredCompanies] = useState<Company[]>([])
  const [companiesMetrics, setCompaniesMetrics] = useState<any[]>([])
  const [selectedCompanyMetrics, setSelectedCompanyMetrics] = useState<CompanyMetrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [metricsLoading, setMetricsLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [regionFilter, setRegionFilter] = useState<string>("all")
  const [sizeFilter, setSizeFilter] = useState<string>("all")
  const [activeTab, setActiveTab] = useState("companies")

  // Dialog states
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editingCompany, setEditingCompany] = useState<Company | null>(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [deletingCompany, setDeletingCompany] = useState<Company | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isMetricsDialogOpen, setIsMetricsDialogOpen] = useState(false)

  // Form wizard state
  const [currentStep, setCurrentStep] = useState(1)
  const totalSteps = 4

  // Form data preservation
  const [formData, setFormData] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string>("")

  // Calculate metrics
  const metrics = {
    total: companies.length,
    active: companies.filter((c) => c.status === "active").length,
    trial: companies.filter((c) => c.status === "trial").length,
    inactive: companies.filter((c) => c.status === "inactive" || c.status === "suspended").length,
  }

  useEffect(() => {
    const fetchAndSubscribeCompanies = async () => {
      setLoading(true)
      let supabaseClientInstance: any = null

      try {
        if (typeof window !== "undefined") {
          const { createClient: clientCreateClient } = await import("@/lib/supabase/client")
          supabaseClientInstance = clientCreateClient()

          const { data, error } = await supabaseClientInstance
            .from("companies")
            .select("*")
            .order("created_at", { ascending: false })

          if (error) {
            console.error("Error fetching companies:", error)
            toast({
              title: "Error de conexión",
              description: "No se pudieron cargar las empresas. Verifica tu conexión.",
              variant: "destructive",
            })
          } else {
            setCompanies(data as Company[])
            setFilteredCompanies(data as Company[])
          }

          // Real-time listener
          const channel = supabaseClientInstance
            .channel("companies_changes")
            .on("postgres_changes", { event: "*", schema: "public", table: "companies" }, (payload: any) => {
              console.log("Change received!", payload)

              if (payload.eventType === "INSERT") {
                toast({
                  title: "Nueva empresa agregada",
                  description: "Se ha registrado una nueva empresa en el sistema.",
                })
              } else if (payload.eventType === "UPDATE") {
                toast({
                  title: "Empresa actualizada",
                  description: "Los datos de una empresa han sido modificados.",
                })
              } else if (payload.eventType === "DELETE") {
                toast({
                  title: "Empresa eliminada",
                  description: "Una empresa ha sido removida del sistema.",
                })
              }

              fetchAndSubscribeCompanies()
            })
            .subscribe()

          return () => {
            if (supabaseClientInstance) {
              supabaseClientInstance.removeChannel(channel)
            }
          }
        }
      } catch (error) {
        console.error("Error in fetchAndSubscribeCompanies (client-side):", error)
        toast({
          title: "Error del sistema",
          description: "No se pudo inicializar la conexión con la base de datos.",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    fetchAndSubscribeCompanies()
  }, [toast])

  // Fetch companies metrics when switching to metrics tab
  useEffect(() => {
    if (activeTab === "metrics") {
      fetchCompaniesMetrics()
    }
  }, [activeTab])

  const fetchCompaniesMetrics = async () => {
    setMetricsLoading(true)
    try {
      const metrics = await getAllCompaniesMetrics()
      setCompaniesMetrics(metrics)
    } catch (error) {
      console.error("Error fetching companies metrics:", error)
      toast({
        title: "Error",
        description: "No se pudieron cargar las métricas de empresas.",
        variant: "destructive",
      })
    } finally {
      setMetricsLoading(false)
    }
  }

  const handleViewCompanyMetrics = async (companyId: string) => {
    setMetricsLoading(true)
    try {
      const metrics = await getCompanyMetrics(companyId)
      setSelectedCompanyMetrics(metrics)
      setIsMetricsDialogOpen(true)
    } catch (error) {
      console.error("Error fetching company metrics:", error)
      toast({
        title: "Error",
        description: "No se pudieron cargar las métricas de la empresa.",
        variant: "destructive",
      })
    } finally {
      setMetricsLoading(false)
    }
  }

  // Filter companies based on search and filters
  useEffect(() => {
    let filtered = companies

    if (searchTerm) {
      filtered = filtered.filter(
        (company) =>
          company.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          company.rut?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          company.contact_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          company.contact_email?.toLowerCase().includes(searchTerm.toLowerCase()),
      )
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter((company) => company.status === statusFilter)
    }

    if (regionFilter !== "all") {
      filtered = filtered.filter((company) => company.region === regionFilter)
    }

    if (sizeFilter !== "all") {
      filtered = filtered.filter((company) => company.company_size === sizeFilter)
    }

    setFilteredCompanies(filtered)
  }, [companies, searchTerm, statusFilter, regionFilter, sizeFilter])

  // Función para capturar datos del formulario
  const captureFormData = () => {
    if (formRef.current) {
      const data = new FormData(formRef.current)
      const formObject: Record<string, string> = {}
      for (const [key, value] of data.entries()) {
        formObject[key] = value.toString()
      }
      setFormData(formObject)
    }
  }

  // Función para restaurar datos del formulario
  const restoreFormData = () => {
    if (formRef.current && Object.keys(formData).length > 0) {
      Object.entries(formData).forEach(([key, value]) => {
        const element = formRef.current?.elements.namedItem(key) as
          | HTMLInputElement
          | HTMLSelectElement
          | HTMLTextAreaElement
        if (element) {
          element.value = value
        }
      })
    }
  }

  const handleCreateCompany = async (formData: FormData) => {
    setIsCreating(true)
    setFormError("")

    captureFormData()

    const name = formData.get("name") as string
    const email = formData.get("contact_email") as string

    if (!name || name.trim().length < 2) {
      setFormError("El nombre de la empresa debe tener al menos 2 caracteres.")
      setIsCreating(false)
      setTimeout(restoreFormData, 100)
      return
    }

    if (email && !email.includes("@")) {
      setFormError("Por favor ingresa un email válido.")
      setIsCreating(false)
      setTimeout(restoreFormData, 100)
      return
    }

    try {
      const result = await createCompany(formData)
      if (result.success) {
        setIsCreateDialogOpen(false)
        setCurrentStep(1)
        setFormData({})
        setFormError("")
        toast({
          title: "Empresa creada exitosamente",
          description: `${name} ha sido registrada en el sistema.`,
        })

        if (formRef.current) {
          formRef.current.reset()
        }

        window.location.reload()
      } else {
        setFormError(result.message || "Ocurrió un error inesperado.")
        setTimeout(restoreFormData, 100)
      }
    } catch (error) {
      console.error("Error creating company:", error)
      setFormError("No se pudo conectar con el servidor. Intenta nuevamente.")
      setTimeout(restoreFormData, 100)
    } finally {
      setIsCreating(false)
    }
  }

  const handleUpdateCompany = async (formData: FormData) => {
    setIsUpdating(true)
    try {
      const result = await updateCompany(formData)
      if (result.success) {
        setIsEditDialogOpen(false)
        setEditingCompany(null)
        toast({
          title: "Empresa actualizada",
          description: "Los cambios se guardaron correctamente.",
        })
        window.location.reload()
      } else {
        toast({
          title: "Error al actualizar",
          description: result.message || "No se pudieron guardar los cambios.",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error updating company:", error)
      toast({
        title: "Error de conexión",
        description: "No se pudo conectar con el servidor.",
        variant: "destructive",
      })
    } finally {
      setIsUpdating(false)
    }
  }

  const handleDeleteCompany = async (formData: FormData) => {
    setIsDeleting(true)
    try {
      const result = await deleteCompany(formData)
      if (result.success) {
        setIsDeleteDialogOpen(false)
        setDeletingCompany(null)
        toast({
          title: "Empresa eliminada",
          description: "La empresa ha sido removida del sistema.",
        })
        window.location.reload()
      } else {
        toast({
          title: "Error al eliminar",
          description: result.message || "No se pudo eliminar la empresa.",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error deleting company:", error)
      toast({
        title: "Error de conexión",
        description: "No se pudo conectar con el servidor.",
        variant: "destructive",
      })
    } finally {
      setIsDeleting(false)
    }
  }

  const nextStep = () => {
    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1)
    }
  }

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  const getStepTitle = (step: number) => {
    switch (step) {
      case 1:
        return "Información Básica"
      case 2:
        return "Contacto y Ubicación"
      case 3:
        return "Información Legal"
      case 4:
        return "Configuración Final"
      default:
        return ""
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      minimumFractionDigits: 0,
    }).format(amount)
  }

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-3 sm:p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="w-full">
          <div className="flex flex-col space-y-3 lg:space-y-0 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg relative flex-shrink-0">
                <Building2Icon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground flex items-center gap-2 lg:gap-3">
                  <span className="truncate">Gestión de Empresas</span>
                </h1>
                <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                  Administra las empresas registradas en VeriPest
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 lg:gap-3 flex-shrink-0 w-full sm:w-auto">
              <Dialog
                open={isCreateDialogOpen}
                onOpenChange={(open) => {
                  setIsCreateDialogOpen(open)
                  if (!open) {
                    setCurrentStep(1)
                    setFormData({})
                    setFormError("")
                  }
                }}
              >
                <DialogTrigger asChild>
                  <Button className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl px-4 py-2 text-sm w-full sm:w-auto">
                    <PlusIcon className="mr-2 h-4 w-4" />
                    <span className="hidden sm:inline">Añadir Empresa</span>
                    <span className="sm:hidden">Empresa</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="w-[95vw] max-w-4xl max-h-[90vh] bg-background border shadow-xl rounded-2xl overflow-hidden">
                  <div className="max-h-[85vh] overflow-y-auto">
                    <DialogHeader className="pb-6 px-6 pt-6 border-b border-border">
                      <DialogTitle className="text-2xl font-bold text-foreground flex items-center">
                        <Building2Icon className="mr-3 h-6 w-6" />
                        Añadir Nueva Empresa
                      </DialogTitle>
                      <DialogDescription className="text-base text-muted-foreground">
                        {getStepTitle(currentStep)} - Paso {currentStep} de {totalSteps}
                      </DialogDescription>

                      <div className="w-full bg-muted rounded-full h-2 mt-4">
                        <div
                          className="bg-gradient-to-r from-emerald-500 to-emerald-600 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${(currentStep / totalSteps) * 100}%` }}
                        />
                      </div>
                    </DialogHeader>

                    <div className="px-6 pb-6">
                      {formError && (
                        <div className="mt-6 p-4 bg-destructive/10 border border-destructive/20 rounded-xl">
                          <div className="flex items-center">
                            <AlertCircleIcon className="h-5 w-5 text-destructive mr-2" />
                            <p className="text-destructive font-medium">{formError}</p>
                          </div>
                        </div>
                      )}

                      <form ref={formRef} action={handleCreateCompany} className="space-y-8 mt-6">
                        {currentStep === 1 && (
                          <div className="space-y-6">
                            <div className="flex items-center space-x-3 pb-3 border-b border-border">
                              <div className="p-2 rounded-lg bg-emerald-500/10">
                                <Building2Icon className="h-5 w-5 text-emerald-600" />
                              </div>
                              <h3 className="text-lg font-semibold text-foreground">Información Básica</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div className="space-y-2">
                                <Label htmlFor="name" className="text-foreground font-medium">
                                  Nombre Comercial *
                                </Label>
                                <Input
                                  id="name"
                                  name="name"
                                  placeholder="Fumigaciones del Sur Ltda."
                                  className="rounded-xl border-input bg-background h-11"
                                  required
                                />
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor="rut" className="text-foreground font-medium">
                                  RUT Empresa *
                                </Label>
                                <RutInput
                                  id="rut"
                                  name="rut"
                                  className="rounded-xl border-input bg-background h-11"
                                  required
                                />
                              </div>

                              <div className="space-y-2 md:col-span-2">
                                <Label htmlFor="razon_social" className="text-foreground font-medium">
                                  Razón Social *
                                </Label>
                                <Input
                                  id="razon_social"
                                  name="razon_social"
                                  placeholder="Fumigaciones del Sur Limitada"
                                  className="rounded-xl border-input bg-background h-11"
                                  required
                                />
                              </div>
                            </div>
                          </div>
                        )}

                        {currentStep === 2 && (
                          <div className="space-y-6">
                            <div className="flex items-center space-x-3 pb-3 border-b border-border">
                              <div className="p-2 rounded-lg bg-blue-500/10">
                                <UserIcon className="h-5 w-5 text-blue-600" />
                              </div>
                              <h3 className="text-lg font-semibold text-foreground">Contacto y Ubicación</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div className="space-y-2">
                                <Label htmlFor="contact_name" className="text-foreground font-medium">
                                  Contacto Principal *
                                </Label>
                                <Input
                                  id="contact_name"
                                  name="contact_name"
                                  placeholder="Carlos Rodríguez"
                                  className="rounded-xl border-input bg-background h-11"
                                  required
                                />
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor="contact_phone" className="text-foreground font-medium">
                                  Teléfono *
                                </Label>
                                <Input
                                  id="contact_phone"
                                  name="contact_phone"
                                  placeholder="+56 9 8765 4321"
                                  className="rounded-xl border-input bg-background h-11"
                                  required
                                />
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor="contact_email" className="text-foreground font-medium">
                                  Email de Contacto *
                                </Label>
                                <Input
                                  id="contact_email"
                                  name="contact_email"
                                  type="email"
                                  placeholder="contacto@fumigacionesdelsur.cl"
                                  className="rounded-xl border-input bg-background h-11"
                                  required
                                />
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor="region" className="text-foreground font-medium">
                                  Región *
                                </Label>
                                <Select name="region" required>
                                  <SelectTrigger className="rounded-xl border-input bg-background h-11">
                                    <SelectValue placeholder="Selecciona región" />
                                  </SelectTrigger>
                                  <SelectContent className="rounded-xl bg-background border shadow-lg z-[60]">
                                    <SelectItem value="arica-parinacota">Arica y Parinacota</SelectItem>
                                    <SelectItem value="tarapaca">Tarapacá</SelectItem>
                                    <SelectItem value="antofagasta">Antofagasta</SelectItem>
                                    <SelectItem value="atacama">Atacama</SelectItem>
                                    <SelectItem value="coquimbo">Coquimbo</SelectItem>
                                    <SelectItem value="valparaiso">Valparaíso</SelectItem>
                                    <SelectItem value="metropolitana">Metropolitana</SelectItem>
                                    <SelectItem value="ohiggins">O'Higgins</SelectItem>
                                    <SelectItem value="maule">Maule</SelectItem>
                                    <SelectItem value="nuble">Ñuble</SelectItem>
                                    <SelectItem value="biobio">Biobío</SelectItem>
                                    <SelectItem value="araucania">La Araucanía</SelectItem>
                                    <SelectItem value="los-rios">Los Ríos</SelectItem>
                                    <SelectItem value="los-lagos">Los Lagos</SelectItem>
                                    <SelectItem value="aysen">Aysén</SelectItem>
                                    <SelectItem value="magallanes">Magallanes</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor="city" className="text-foreground font-medium">
                                  Ciudad *
                                </Label>
                                <Input
                                  id="city"
                                  name="city"
                                  placeholder="Temuco"
                                  className="rounded-xl border-input bg-background h-11"
                                  required
                                />
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor="address" className="text-foreground font-medium">
                                  Dirección *
                                </Label>
                                <Input
                                  id="address"
                                  name="address"
                                  placeholder="Av. Alemania N° 1234"
                                  className="rounded-xl border-input bg-background h-11"
                                  required
                                />
                              </div>
                            </div>
                          </div>
                        )}

                        {currentStep === 3 && (
                          <div className="space-y-6">
                            <div className="flex items-center space-x-3 pb-3 border-b border-border">
                              <div className="p-2 rounded-lg bg-purple-500/10">
                                <ScaleIcon className="h-5 w-5 text-purple-600" />
                              </div>
                              <h3 className="text-lg font-semibold text-foreground">Información Legal</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div className="space-y-2">
                                <Label htmlFor="legal_representative" className="text-foreground font-medium">
                                  Representante Legal *
                                </Label>
                                <Input
                                  id="legal_representative"
                                  name="legal_representative"
                                  placeholder="Ana María Contreras"
                                  className="rounded-xl border-input bg-background h-11"
                                  required
                                />
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor="legal_representative_rut" className="text-foreground font-medium">
                                  RUT Representante *
                                </Label>
                                <RutInput
                                  id="legal_representative_rut"
                                  name="legal_representative_rut"
                                  className="rounded-xl border-input bg-background h-11"
                                  required
                                />
                              </div>
                            </div>
                          </div>
                        )}

                        {currentStep === 4 && (
                          <div className="space-y-6">
                            <div className="flex items-center space-x-3 pb-3 border-b border-border">
                              <div className="p-2 rounded-lg bg-indigo-500/10">
                                <TargetIcon className="h-5 w-5 text-indigo-600" />
                              </div>
                              <h3 className="text-lg font-semibold text-foreground">Configuración Final</h3>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div className="space-y-2">
                                <Label htmlFor="company_size" className="text-foreground font-medium">
                                  Tamaño de Empresa
                                </Label>
                                <Select name="company_size">
                                  <SelectTrigger className="rounded-xl border-input bg-background h-11">
                                    <SelectValue placeholder="Selecciona tamaño" />
                                  </SelectTrigger>
                                  <SelectContent className="rounded-xl bg-background border shadow-lg z-[60]">
                                    <SelectItem value="micro">Microempresa (1-9 empleados)</SelectItem>
                                    <SelectItem value="pequeña">Pequeña (10-49 empleados)</SelectItem>
                                    <SelectItem value="mediana">Mediana (50-199 empleados)</SelectItem>
                                    <SelectItem value="grande">Grande (200+ empleados)</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor="industry_focus" className="text-foreground font-medium">
                                  Enfoque Principal
                                </Label>
                                <Select name="industry_focus">
                                  <SelectTrigger className="rounded-xl border-input bg-background h-11">
                                    <SelectValue placeholder="Selecciona enfoque" />
                                  </SelectTrigger>
                                  <SelectContent className="rounded-xl bg-background border shadow-lg z-[60]">
                                    <SelectItem value="residencial">Residencial</SelectItem>
                                    <SelectItem value="comercial">Comercial</SelectItem>
                                    <SelectItem value="industrial">Industrial</SelectItem>
                                    <SelectItem value="mixto">Mixto</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor="billing_email" className="text-foreground font-medium">
                                  Email de Facturación
                                </Label>
                                <Input
                                  id="billing_email"
                                  name="billing_email"
                                  type="email"
                                  placeholder="facturacion@fumigacionesdelsur.cl"
                                  className="rounded-xl border-input bg-background h-11"
                                />
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor="website" className="text-foreground font-medium">
                                  Sitio Web
                                </Label>
                                <Input
                                  id="website"
                                  name="website"
                                  type="url"
                                  placeholder="https://www.fumigacionesdelsur.cl"
                                  className="rounded-xl border-input bg-background h-11"
                                />
                              </div>

                              <div className="space-y-2 md:col-span-2">
                                <Label htmlFor="notes" className="text-foreground font-medium">
                                  Notas y Observaciones
                                </Label>
                                <Textarea
                                  id="notes"
                                  name="notes"
                                  placeholder="Información adicional sobre la empresa, observaciones especiales, etc."
                                  className="rounded-xl border-input bg-background min-h-[100px] resize-none"
                                  rows={4}
                                />
                              </div>
                            </div>
                          </div>
                        )}

                        <input type="hidden" name="status" value="trial" />

                        <div className="flex justify-between pt-6 border-t border-border">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={prevStep}
                            disabled={currentStep === 1}
                            className="rounded-xl bg-transparent"
                          >
                            <ArrowLeftIcon className="mr-2 h-4 w-4" />
                            Anterior
                          </Button>

                          {currentStep < totalSteps ? (
                            <Button
                              type="button"
                              onClick={nextStep}
                              className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white rounded-xl"
                            >
                              Siguiente
                              <ArrowRightIcon className="ml-2 h-4 w-4" />
                            </Button>
                          ) : (
                            <Button
                              type="submit"
                              className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl px-8"
                              disabled={isCreating}
                            >
                              {isCreating ? (
                                <>
                                  <Loader2Icon className="mr-2 h-5 w-5 animate-spin" />
                                  Creando empresa...
                                </>
                              ) : (
                                <>
                                  <CheckCircleIcon className="mr-2 h-5 w-5" />
                                  Crear Empresa
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      </form>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>

        {/* Dashboard Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 lg:gap-6">
          <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950/50 dark:to-emerald-900/50 border border-emerald-200 dark:border-emerald-800 shadow-lg rounded-2xl">
            <CardContent className="p-2.5 sm:p-3 lg:p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-emerald-700 dark:text-emerald-200 leading-tight">
                    Total Empresas
                  </p>
                  <p className="text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold text-emerald-900 dark:text-emerald-100 leading-tight break-all">
                    {metrics.total}
                  </p>
                  <p className="text-[9px] sm:text-xs text-emerald-600 dark:text-emerald-300 leading-tight">
                    Registradas
                  </p>
                </div>
                <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-emerald-500/20 flex-shrink-0">
                  <Building2Icon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-emerald-600 dark:text-emerald-300" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/50 dark:to-green-900/50 border border-green-200 dark:border-green-800 shadow-lg rounded-2xl">
            <CardContent className="p-2.5 sm:p-3 lg:p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-green-700 dark:text-green-200 leading-tight">
                    Activas
                  </p>
                  <p className="text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold text-green-900 dark:text-green-100 leading-tight">
                    {metrics.active}
                  </p>
                </div>
                <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-green-500/20 flex-shrink-0">
                  <TrendingUpIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-green-600 dark:text-green-300" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-950/50 dark:to-orange-900/50 border border-orange-200 dark:border-orange-800 shadow-lg rounded-2xl">
            <CardContent className="p-2.5 sm:p-3 lg:p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-orange-700 dark:text-orange-200 leading-tight">
                    En Prueba
                  </p>
                  <p className="text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold text-orange-900 dark:text-orange-100 leading-tight">
                    {metrics.trial}
                  </p>
                </div>
                <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-orange-500/20 flex-shrink-0">
                  <ClockIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-orange-600 dark:text-orange-300" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-red-50 to-red-100 dark:from-red-950/50 dark:to-red-900/50 border border-red-200 dark:border-red-800 shadow-lg rounded-2xl">
            <CardContent className="p-2.5 sm:p-3 lg:p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] sm:text-xs lg:text-sm font-medium text-red-700 dark:text-red-200 leading-tight">
                    Inactivas
                  </p>
                  <p className="text-sm sm:text-base lg:text-2xl xl:text-3xl font-bold text-red-900 dark:text-red-100 leading-tight">
                    {metrics.inactive}
                  </p>
                </div>
                <div className="p-1.5 sm:p-2 lg:p-3 rounded-xl bg-red-500/20 flex-shrink-0">
                  <TrendingDownIcon className="h-3 w-3 sm:h-4 sm:w-4 lg:h-6 lg:w-6 text-red-600 dark:text-red-300" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-muted/50 rounded-xl p-1">
            <TabsTrigger
              value="companies"
              className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              <Building2Icon className="h-4 w-4 mr-2" />
              Empresas
            </TabsTrigger>
            <TabsTrigger
              value="metrics"
              className="rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-sm"
            >
              <BarChart3Icon className="h-4 w-4 mr-2" />
              Métricas Financieras
            </TabsTrigger>
          </TabsList>

          <TabsContent value="companies" className="space-y-4">
            {/* Search and Filters */}
            <Card className="bg-card border shadow-lg rounded-2xl">
              <CardContent className="p-4 sm:p-6">
                <div className="flex flex-col gap-4">
                  <div className="relative flex-1">
                    <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Buscar empresas por nombre, RUT, contacto..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10 rounded-xl border-input bg-background h-11"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <FilterIcon className="h-4 w-4 text-muted-foreground" />

                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="w-32 rounded-xl border-input bg-background h-9">
                        <SelectValue placeholder="Estado" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl bg-background border shadow-lg">
                        <SelectItem value="all">Todos</SelectItem>
                        <SelectItem value="active">Activas</SelectItem>
                        <SelectItem value="trial">En Prueba</SelectItem>
                        <SelectItem value="inactive">Inactivas</SelectItem>
                        <SelectItem value="suspended">Suspendidas</SelectItem>
                      </SelectContent>
                    </Select>

                    <Select value={regionFilter} onValueChange={setRegionFilter}>
                      <SelectTrigger className="w-40 rounded-xl border-input bg-background h-9">
                        <SelectValue placeholder="Región" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl bg-background border shadow-lg">
                        <SelectItem value="all">Todas</SelectItem>
                        <SelectItem value="arica-parinacota">Arica y Parinacota</SelectItem>
                        <SelectItem value="tarapaca">Tarapacá</SelectItem>
                        <SelectItem value="antofagasta">Antofagasta</SelectItem>
                        <SelectItem value="atacama">Atacama</SelectItem>
                        <SelectItem value="coquimbo">Coquimbo</SelectItem>
                        <SelectItem value="valparaiso">Valparaíso</SelectItem>
                        <SelectItem value="metropolitana">Metropolitana</SelectItem>
                        <SelectItem value="ohiggins">O'Higgins</SelectItem>
                        <SelectItem value="maule">Maule</SelectItem>
                        <SelectItem value="nuble">Ñuble</SelectItem>
                        <SelectItem value="biobio">Biobío</SelectItem>
                        <SelectItem value="araucania">La Araucanía</SelectItem>
                        <SelectItem value="los-rios">Los Ríos</SelectItem>
                        <SelectItem value="los-lagos">Los Lagos</SelectItem>
                        <SelectItem value="aysen">Aysén</SelectItem>
                        <SelectItem value="magallanes">Magallanes</SelectItem>
                      </SelectContent>
                    </Select>

                    <Select value={sizeFilter} onValueChange={setSizeFilter}>
                      <SelectTrigger className="w-32 rounded-xl border-input bg-background h-9">
                        <SelectValue placeholder="Tamaño" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl bg-background border shadow-lg">
                        <SelectItem value="all">Todos</SelectItem>
                        <SelectItem value="micro">Micro</SelectItem>
                        <SelectItem value="pequeña">Pequeña</SelectItem>
                        <SelectItem value="mediana">Mediana</SelectItem>
                        <SelectItem value="grande">Grande</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Companies Table/Cards */}
            <Card className="bg-card border shadow-2xl rounded-2xl">
              <CardHeader className="bg-muted/50 border-b border-border p-4 sm:p-6">
                <CardTitle className="text-xl font-bold text-foreground flex items-center">
                  <Building2Icon className="mr-3 h-6 w-6" />
                  Empresas Registradas
                </CardTitle>
                <CardDescription className="text-base text-muted-foreground">
                  {filteredCompanies.length} de {companies.length} empresas
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {loading ? (
                  <div className="text-center py-16">
                    <div className="inline-flex items-center space-x-3">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
                      <span className="text-muted-foreground font-medium">Cargando empresas...</span>
                    </div>
                  </div>
                ) : filteredCompanies.length === 0 ? (
                  <div className="text-center py-16 px-4">
                    <Building2Icon className="mx-auto h-16 w-16 text-muted-foreground/50 mb-4" />
                    <p className="text-muted-foreground text-lg">
                      {searchTerm || statusFilter !== "all" || regionFilter !== "all" || sizeFilter !== "all"
                        ? "No se encontraron empresas con los filtros aplicados."
                        : "No hay empresas registradas aún."}
                    </p>
                    <p className="text-muted-foreground/70 text-sm mt-2">
                      {searchTerm || statusFilter !== "all" || regionFilter !== "all" || sizeFilter !== "all"
                        ? "Intenta cambiar los filtros de búsqueda."
                        : "Haz clic en 'Añadir Empresa' para comenzar."}
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Desktop Table View */}
                    <div className="hidden lg:block overflow-x-auto">
                      <ScrollArea className="h-[500px] w-full">
                        <Table>
                          <TableHeader className="bg-muted/50">
                            <TableRow className="border-border">
                              <TableHead className="font-semibold text-foreground px-4">Empresa</TableHead>
                              <TableHead className="font-semibold text-foreground px-4">RUT</TableHead>
                              <TableHead className="font-semibold text-foreground px-4">Contacto</TableHead>
                              <TableHead className="font-semibold text-foreground px-4">Ubicación</TableHead>
                              <TableHead className="font-semibold text-foreground px-4">Estado</TableHead>
                              <TableHead className="text-right font-semibold text-foreground px-4">Acciones</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {filteredCompanies.map((company) => (
                              <TableRow key={company.id} className="border-border hover:bg-muted/50 transition-colors">
                                <TableCell className="px-4 py-3">
                                  <div>
                                    <div className="font-semibold text-foreground">{company.name}</div>
                                    <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                                      {company.razon_social}
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell className="text-foreground px-4 py-3 font-mono text-sm">
                                  {company.rut || "N/A"}
                                </TableCell>
                                <TableCell className="px-4 py-3">
                                  <div>
                                    <div className="font-medium text-foreground flex items-center text-sm">
                                      <UserIcon className="h-4 w-4 mr-2 text-muted-foreground" />
                                      <span className="truncate max-w-[150px]">{company.contact_name}</span>
                                    </div>
                                    <div className="text-xs text-muted-foreground flex items-center mt-1">
                                      <MailIcon className="h-3 w-3 mr-2 text-muted-foreground" />
                                      <span className="truncate max-w-[150px]">{company.contact_email}</span>
                                    </div>
                                    <div className="text-xs text-muted-foreground flex items-center mt-1">
                                      <PhoneIcon className="h-3 w-3 mr-2 text-muted-foreground" />
                                      <span className="truncate max-w-[150px]">{company.contact_phone}</span>
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell className="px-4 py-3">
                                  <div>
                                    <div className="font-medium text-foreground flex items-center text-sm">
                                      <MapPinIcon className="h-4 w-4 mr-2 text-muted-foreground" />
                                      {company.region}
                                    </div>
                                    <div className="text-xs text-muted-foreground">{company.city}</div>
                                  </div>
                                </TableCell>
                                <TableCell className="px-4 py-3">
                                  <Badge
                                    variant={
                                      company.status === "active"
                                        ? "default"
                                        : company.status === "trial"
                                          ? "secondary"
                                          : "destructive"
                                    }
                                    className="rounded-full text-xs"
                                  >
                                    {company.status === "active" && "Activa"}
                                    {company.status === "trial" && "En Prueba"}
                                    {company.status === "inactive" && "Inactiva"}
                                    {company.status === "suspended" && "Suspendida"}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-right px-4 py-3">
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button variant="ghost" className="h-8 w-8 p-0 rounded-full hover:bg-muted">
                                        <span className="sr-only">Abrir menú</span>
                                        <MoreHorizontalIcon className="h-4 w-4 text-muted-foreground" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent
                                      align="end"
                                      className="rounded-xl bg-background border shadow-xl z-50"
                                    >
                                      <DropdownMenuItem
                                        onClick={() => router.push(`/admin/companies/${company.id}`)}
                                        className="rounded-lg"
                                      >
                                        <BuildingIcon className="h-4 w-4 mr-2" />
                                        Ver Detalles
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() => handleViewCompanyMetrics(company.id)}
                                        className="rounded-lg"
                                      >
                                        <BarChart3Icon className="h-4 w-4 mr-2" />
                                        Ver Métricas
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() => {
                                          setEditingCompany(company)
                                          setIsEditDialogOpen(true)
                                        }}
                                        className="rounded-lg"
                                      >
                                        <EditIcon className="h-4 w-4 mr-2" />
                                        Editar
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() => {
                                          setDeletingCompany(company)
                                          setIsDeleteDialogOpen(true)
                                        }}
                                        className="rounded-lg text-destructive"
                                      >
                                        <AlertCircleIcon className="h-4 w-4 mr-2" />
                                        Eliminar
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </ScrollArea>
                    </div>

                    {/* Mobile Card View */}
                    <div className="lg:hidden">
                      <ScrollArea className="h-[500px] w-full">
                        <div className="p-4 space-y-4">
                          {filteredCompanies.map((company) => (
                            <Card key={company.id} className="bg-background border rounded-xl">
                              <CardContent className="p-4">
                                <div className="flex items-start justify-between mb-3">
                                  <div className="flex-1">
                                    <h3 className="font-semibold text-foreground text-lg">{company.name}</h3>
                                    <p className="text-sm text-muted-foreground mt-1">{company.razon_social}</p>
                                    <p className="text-sm text-foreground font-mono mt-1">{company.rut}</p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Badge
                                      variant={
                                        company.status === "active"
                                          ? "default"
                                          : company.status === "trial"
                                            ? "secondary"
                                            : "destructive"
                                      }
                                      className="rounded-full text-xs"
                                    >
                                      {company.status === "active" && "Activa"}
                                      {company.status === "trial" && "En Prueba"}
                                      {company.status === "inactive" && "Inactiva"}
                                      {company.status === "suspended" && "Suspendida"}
                                    </Badge>
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" className="h-8 w-8 p-0 rounded-full hover:bg-muted">
                                          <MoreHorizontalIcon className="h-4 w-4 text-muted-foreground" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent
                                        align="end"
                                        className="rounded-xl bg-background border shadow-xl z-50"
                                      >
                                        <DropdownMenuItem
                                          onClick={() => router.push(`/admin/companies/${company.id}`)}
                                          className="rounded-lg"
                                        >
                                          <BuildingIcon className="h-4 w-4 mr-2" />
                                          Ver Detalles
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                          onClick={() => handleViewCompanyMetrics(company.id)}
                                          className="rounded-lg"
                                        >
                                          <BarChart3Icon className="h-4 w-4 mr-2" />
                                          Ver Métricas
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                          onClick={() => {
                                            setEditingCompany(company)
                                            setIsEditDialogOpen(true)
                                          }}
                                          className="rounded-lg"
                                        >
                                          <EditIcon className="h-4 w-4 mr-2" />
                                          Editar
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                          onClick={() => {
                                            setDeletingCompany(company)
                                            setIsDeleteDialogOpen(true)
                                          }}
                                          className="rounded-lg text-destructive"
                                        >
                                          <AlertCircleIcon className="h-4 w-4 mr-2" />
                                          Eliminar
                                        </DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  </div>
                                </div>

                                <div className="space-y-2">
                                  <div className="flex items-center text-sm text-foreground">
                                    <UserIcon className="h-4 w-4 mr-2 text-muted-foreground" />
                                    <span>{company.contact_name}</span>
                                  </div>
                                  <div className="flex items-center text-sm text-foreground">
                                    <MailIcon className="h-4 w-4 mr-2 text-muted-foreground" />
                                    <span className="truncate">{company.contact_email}</span>
                                  </div>
                                  <div className="flex items-center text-sm text-foreground">
                                    <PhoneIcon className="h-4 w-4 mr-2 text-muted-foreground" />
                                    <span>{company.contact_phone}</span>
                                  </div>
                                  <div className="flex items-center text-sm text-foreground">
                                    <MapPinIcon className="h-4 w-4 mr-2 text-muted-foreground" />
                                    <span>
                                      {company.city}, {company.region}
                                    </span>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          ))}
                        </div>
                      </ScrollArea>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="metrics" className="space-y-4">
            <Card className="bg-card border shadow-2xl rounded-2xl">
              <CardHeader className="bg-muted/50 border-b border-border p-4 sm:p-6">
                <CardTitle className="text-xl font-bold text-foreground flex items-center">
                  <BarChart3Icon className="mr-3 h-6 w-6" />
                  Métricas Financieras por Empresa
                </CardTitle>
                <CardDescription className="text-base text-muted-foreground">
                  Rendimiento financiero y operacional de cada empresa
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {metricsLoading ? (
                  <div className="text-center py-16">
                    <div className="inline-flex items-center space-x-3">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
                      <span className="text-muted-foreground font-medium">Cargando métricas...</span>
                    </div>
                  </div>
                ) : companiesMetrics.length === 0 ? (
                  <div className="text-center py-16 px-4">
                    <BarChart3Icon className="mx-auto h-16 w-16 text-muted-foreground/50 mb-4" />
                    <p className="text-muted-foreground text-lg">No hay datos de métricas disponibles.</p>
                    <p className="text-muted-foreground/70 text-sm mt-2">
                      Las métricas aparecerán cuando las empresas tengan servicios registrados.
                    </p>
                  </div>
                ) : (
                  <div className="p-6">
                    <div className="grid gap-4">
                      {companiesMetrics.map((company) => (
                        <Card
                          key={company.id}
                          className="bg-gradient-to-r from-background to-muted/20 border rounded-xl hover:shadow-lg transition-all duration-300"
                        >
                          <CardContent className="p-6">
                            <div className="flex items-center justify-between mb-4">
                              <div>
                                <h3 className="text-lg font-semibold text-foreground">{company.name}</h3>
                                <p className="text-sm text-muted-foreground">
                                  {company.total_services} servicios • {company.completion_rate.toFixed(1)}% completados
                                </p>
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleViewCompanyMetrics(company.id)}
                                className="rounded-xl"
                              >
                                <ActivityIcon className="h-4 w-4 mr-2" />
                                Ver Detalles
                              </Button>
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                              <div className="text-center">
                                <div className="flex items-center justify-center mb-2">
                                  <DollarSignIcon className="h-5 w-5 text-emerald-600 mr-1" />
                                </div>
                                <p className="text-2xl font-bold text-foreground">
                                  {formatCurrency(company.total_revenue)}
                                </p>
                                <p className="text-xs text-muted-foreground">Ingresos Totales</p>
                              </div>

                              <div className="text-center">
                                <div className="flex items-center justify-center mb-2">
                                  <CheckCircleIcon className="h-5 w-5 text-green-600 mr-1" />
                                </div>
                                <p className="text-2xl font-bold text-foreground">{company.completed_services}</p>
                                <p className="text-xs text-muted-foreground">Servicios Completados</p>
                              </div>

                              <div className="text-center">
                                <div className="flex items-center justify-center mb-2">
                                  <StarIcon className="h-5 w-5 text-yellow-600 mr-1" />
                                </div>
                                <p className="text-2xl font-bold text-foreground">
                                  {company.average_rating > 0 ? company.average_rating.toFixed(1) : "N/A"}
                                </p>
                                <p className="text-xs text-muted-foreground">Satisfacción Promedio</p>
                              </div>

                              <div className="text-center">
                                <div className="flex items-center justify-center mb-2">
                                  <TrendingUpIcon className="h-5 w-5 text-blue-600 mr-1" />
                                </div>
                                <p className="text-2xl font-bold text-foreground">
                                  {company.completion_rate.toFixed(0)}%
                                </p>
                                <p className="text-xs text-muted-foreground">Tasa de Completado</p>
                              </div>
                            </div>

                            <div className="mt-4">
                              <div className="flex justify-between text-sm text-muted-foreground mb-2">
                                <span>Progreso de Servicios</span>
                                <span>
                                  {company.completed_services}/{company.total_services}
                                </span>
                              </div>
                              <Progress value={company.completion_rate} className="h-2" />
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Edit Company Dialog */}
        {editingCompany && (
          <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
            <DialogContent className="w-[95vw] max-w-4xl max-h-[90vh] bg-background border shadow-2xl rounded-2xl overflow-hidden">
              <div className="max-h-[85vh] overflow-y-auto">
                <DialogHeader className="pb-6 px-6 pt-6 border-b border-border">
                  <DialogTitle className="text-2xl font-bold text-foreground flex items-center">
                    <EditIcon className="mr-3 h-6 w-6" />
                    Editar Empresa
                  </DialogTitle>
                  <DialogDescription className="text-base text-muted-foreground">
                    Modifica los detalles de la empresa seleccionada.
                  </DialogDescription>
                </DialogHeader>
                <div className="px-6 pb-6">
                  <form action={handleUpdateCompany} className="space-y-8 mt-6">
                    <input type="hidden" name="id" value={editingCompany.id} />

                    <div className="space-y-6">
                      <div className="flex items-center space-x-3 pb-3 border-b border-border">
                        <div className="p-2 rounded-lg bg-emerald-500/10">
                          <Building2Icon className="h-5 w-5 text-emerald-600" />
                        </div>
                        <h3 className="text-lg font-semibold text-foreground">Información Básica</h3>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label htmlFor="edit-name" className="text-foreground font-medium">
                            Nombre Comercial *
                          </Label>
                          <Input
                            id="edit-name"
                            name="name"
                            defaultValue={editingCompany.name}
                            placeholder="Fumigaciones del Sur Ltda."
                            className="rounded-xl border-input bg-background h-11"
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="edit-rut" className="text-foreground font-medium">
                            RUT Empresa
                          </Label>
                          <RutInput
                            id="edit-rut"
                            name="rut"
                            value={editingCompany.rut || ""}
                            className="rounded-xl border-input bg-background h-11"
                          />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                          <Label htmlFor="edit-razon_social" className="text-foreground font-medium">
                            Razón Social
                          </Label>
                          <Input
                            id="edit-razon_social"
                            name="razon_social"
                            defaultValue={editingCompany.razon_social || ""}
                            placeholder="Fumigaciones del Sur Limitada"
                            className="rounded-xl border-input bg-background h-11"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <div className="flex items-center space-x-3 pb-3 border-b border-border">
                        <div className="p-2 rounded-lg bg-orange-500/10">
                          <UserIcon className="h-5 w-5 text-orange-600" />
                        </div>
                        <h3 className="text-lg font-semibold text-foreground">Estado</h3>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-status" className="text-foreground font-medium">
                          Estado de la Empresa
                        </Label>
                        <Select name="status" defaultValue={editingCompany.status}>
                          <SelectTrigger className="rounded-xl border-input bg-background h-11">
                            <SelectValue placeholder="Selecciona un estado" />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl bg-background border shadow-lg z-[60]">
                            <SelectItem value="active">Activa</SelectItem>
                            <SelectItem value="trial">En Prueba</SelectItem>
                            <SelectItem value="suspended">Suspendida</SelectItem>
                            <SelectItem value="inactive">Inactiva</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="pt-6 border-t border-border">
                      <Button
                        type="submit"
                        className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl py-3 text-lg font-medium"
                        disabled={isUpdating}
                      >
                        {isUpdating ? (
                          <>
                            <Loader2Icon className="mr-2 h-5 w-5 animate-spin" />
                            Actualizando...
                          </>
                        ) : (
                          <>
                            <EditIcon className="mr-2 h-5 w-5" />
                            Guardar Cambios
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* Delete Company Confirmation Dialog */}
        {deletingCompany && (
          <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
            <AlertDialogContent className="w-[95vw] max-w-md bg-background border shadow-2xl rounded-2xl">
              <AlertDialogHeader>
                <AlertDialogTitle className="text-xl font-bold text-foreground">
                  ¿Estás absolutamente seguro?
                </AlertDialogTitle>
                <AlertDialogDescription className="text-base text-muted-foreground">
                  Esta acción no se puede deshacer. Esto eliminará permanentemente la empresa{" "}
                  <span className="font-bold text-foreground">{deletingCompany.name}</span> y todos sus datos asociados.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="flex-col sm:flex-row gap-2">
                <AlertDialogCancel asChild>
                  <Button
                    variant="outline"
                    onClick={() => setIsDeleteDialogOpen(false)}
                    className="rounded-xl border-input hover:bg-muted w-full sm:w-auto"
                  >
                    Cancelar
                  </Button>
                </AlertDialogCancel>
                <form action={handleDeleteCompany} className="w-full sm:w-auto">
                  <input type="hidden" name="id" value={deletingCompany.id} />
                  <AlertDialogAction asChild>
                    <Button
                      type="submit"
                      variant="destructive"
                      disabled={isDeleting}
                      className="rounded-xl bg-red-600 hover:bg-red-700 shadow-lg hover:shadow-xl transition-all duration-300 w-full"
                    >
                      {isDeleting ? (
                        <>
                          <Loader2Icon className="mr-2 h-3 w-3 animate-spin" />
                          Eliminando...
                        </>
                      ) : (
                        "Eliminar"
                      )}
                    </Button>
                  </AlertDialogAction>
                </form>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}

        {/* Company Metrics Detail Dialog */}
        {selectedCompanyMetrics && (
          <Dialog open={isMetricsDialogOpen} onOpenChange={setIsMetricsDialogOpen}>
            <DialogContent className="w-[95vw] max-w-6xl max-h-[90vh] bg-background border shadow-2xl rounded-2xl overflow-hidden">
              <div className="max-h-[85vh] overflow-y-auto">
                <DialogHeader className="pb-6 px-6 pt-6 border-b border-border">
                  <DialogTitle className="text-2xl font-bold text-foreground flex items-center">
                    <BarChart3Icon className="mr-3 h-6 w-6" />
                    Métricas Detalladas - {selectedCompanyMetrics.company_name}
                  </DialogTitle>
                  <DialogDescription className="text-base text-muted-foreground">
                    Análisis completo del rendimiento financiero y operacional
                  </DialogDescription>
                </DialogHeader>

                <div className="px-3 sm:px-6 pb-4 sm:pb-6 space-y-4 sm:space-y-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950/50 dark:to-emerald-900/50 border border-emerald-200 dark:border-emerald-800">
                      <CardContent className="p-6">
                        <div className="flex flex-col space-y-3">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-emerald-700 dark:text-emerald-200">
                              Ingresos Totales
                            </p>
                            <DollarSignIcon className="h-6 w-6 text-emerald-600 flex-shrink-0" />
                          </div>
                          <p className="text-2xl font-bold text-emerald-900 dark:text-emerald-100">
                            {formatCurrency(selectedCompanyMetrics.total_revenue)}
                          </p>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/50 border border-blue-200 dark:border-blue-800">
                      <CardContent className="p-6">
                        <div className="flex flex-col space-y-3">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-blue-700 dark:text-blue-200">Servicios Totales</p>
                            <ActivityIcon className="h-6 w-6 text-blue-600 flex-shrink-0" />
                          </div>
                          <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">
                            {selectedCompanyMetrics.total_services}
                          </p>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="bg-gradient-to-br from-yellow-50 to-yellow-100 dark:from-yellow-950/50 dark:to-yellow-900/50 border border-yellow-200 dark:border-yellow-800">
                      <CardContent className="p-6">
                        <div className="flex flex-col space-y-3">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-yellow-700 dark:text-yellow-200">Satisfacción</p>
                            <StarIcon className="h-6 w-6 text-yellow-600 flex-shrink-0" />
                          </div>
                          <p className="text-2xl font-bold text-yellow-900 dark:text-yellow-100">
                            {selectedCompanyMetrics.average_rating > 0
                              ? selectedCompanyMetrics.average_rating.toFixed(1)
                              : "N/A"}
                          </p>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/50 dark:to-purple-900/50 border border-purple-200 dark:border-purple-800">
                      <CardContent className="p-6">
                        <div className="flex flex-col space-y-3">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-purple-700 dark:text-purple-200">Técnicos Activos</p>
                            <UsersIcon className="h-6 w-6 text-purple-600 flex-shrink-0" />
                          </div>
                          <p className="text-2xl font-bold text-purple-900 dark:text-purple-100">
                            {selectedCompanyMetrics.active_technicians}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </div>
  )
}
