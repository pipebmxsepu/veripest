"use client"

import { useState, useEffect, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PlusIcon, Building2Icon, RefreshCwIcon, BarChart3Icon, RocketIcon } from "lucide-react"
import { CompanyStats } from "@/components/companies/company-stats"
import { CompanyFilters } from "@/components/companies/company-filters"
import { CompanyTable } from "@/components/companies/company-table"
import { CreateCompanyDialog } from "@/components/companies/create-company-dialog"
import { EditCompanyDialog } from "@/components/companies/edit-company-dialog"
import { DeleteCompanyDialog } from "@/components/companies/delete-company-dialog"
import { CompanyMetricsDialog } from "@/components/companies/company-metrics-dialog"
import { getCompanies } from "@/actions/company"
import { getCompanyMetrics, getAllCompaniesMetrics } from "@/actions/company-metrics"
import type { Company } from "@/types/company"
import type { CompanyMetrics } from "@/actions/company-metrics"
import { useToast } from "@/components/ui/use-toast"

export default function CompaniesPage() {
  const { toast } = useToast()
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [regionFilter, setRegionFilter] = useState("all")
  const [sizeFilter, setSizeFilter] = useState("all")
  const [activeTab, setActiveTab] = useState("companies")

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isMetricsOpen, setIsMetricsOpen] = useState(false)
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null)
  const [selectedMetrics, setSelectedMetrics] = useState<CompanyMetrics | null>(null)
  const [metricsLoading, setMetricsLoading] = useState(false)
  const [companiesMetrics, setCompaniesMetrics] = useState<any[]>([])

  const fetchCompanies = async () => {
    setLoading(true)
    try {
      const result = await getCompanies()
      if (result.data) {
        setCompanies(result.data)
      } else {
        console.error("Companies fetch error:", result.error)
        toast({ title: "Error", description: result.error || "No se pudieron cargar las empresas.", variant: "destructive" })
      }
    } catch (error) {
      console.error("Unexpected error fetching companies:", error)
      toast({ title: "Error", description: "Error inesperado al cargar empresas.", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchCompanies() }, [])

  useEffect(() => {
    if (activeTab === "metrics") {
      setMetricsLoading(true)
      getAllCompaniesMetrics().then(setCompaniesMetrics).catch(() => {}).finally(() => setMetricsLoading(false))
    }
  }, [activeTab])

  const metrics = useMemo(() => ({
    total: companies.length,
    active: companies.filter((c) => c.status === "active").length,
    trial: companies.filter((c) => c.status === "trial").length,
    inactive: companies.filter((c) => c.status === "inactive" || c.status === "suspended").length,
  }), [companies])

  const filteredCompanies = useMemo(() => {
    let result = companies
    if (searchTerm) {
      const q = searchTerm.toLowerCase()
      result = result.filter((c) => c.name.toLowerCase().includes(q) || c.rut?.toLowerCase().includes(q) || c.contact_name?.toLowerCase().includes(q) || c.contact_email?.toLowerCase().includes(q))
    }
    if (statusFilter !== "all") result = result.filter((c) => c.status === statusFilter)
    if (regionFilter !== "all") result = result.filter((c) => c.region === regionFilter)
    if (sizeFilter !== "all") result = result.filter((c) => c.company_size === sizeFilter)
    return result
  }, [companies, searchTerm, statusFilter, regionFilter, sizeFilter])

  const handleViewMetrics = async (companyId: string) => {
    setMetricsLoading(true)
    setIsMetricsOpen(true)
    try {
      const m = await getCompanyMetrics(companyId)
      setSelectedMetrics(m)
    } catch {
      toast({ title: "Error", description: "No se pudieron cargar las métricas.", variant: "destructive" })
    } finally {
      setMetricsLoading(false)
    }
  }

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg flex-shrink-0">
              <Building2Icon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold">Gestión de Empresas</h1>
              <p className="text-sm text-muted-foreground mt-0.5">Administra las empresas registradas en VeriPest</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={fetchCompanies} variant="outline" size="sm" disabled={loading}>
              {loading ? <RefreshCwIcon className="h-4 w-4 animate-spin" /> : <RefreshCwIcon className="h-4 w-4 mr-2" />}
              {loading ? "" : "Actualizar"}
            </Button>
            <Button onClick={() => setIsCreateOpen(true)} size="sm" className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white">
              <PlusIcon className="h-4 w-4 mr-2" /> Nueva Empresa
            </Button>
          </div>
        </div>

        {/* Stats */}
        <CompanyStats {...metrics} />

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="companies"><Building2Icon className="h-4 w-4 mr-2" /> Empresas</TabsTrigger>
            <TabsTrigger value="metrics"><BarChart3Icon className="h-4 w-4 mr-2" /> Métricas</TabsTrigger>
          </TabsList>

          <TabsContent value="companies" className="space-y-4 mt-4">
            <CompanyFilters
              searchTerm={searchTerm} onSearchChange={setSearchTerm}
              statusFilter={statusFilter} onStatusChange={setStatusFilter}
              regionFilter={regionFilter} onRegionChange={setRegionFilter}
              sizeFilter={sizeFilter} onSizeChange={setSizeFilter}
              resultCount={filteredCompanies.length} totalCount={companies.length}
            />
            <Card>
              <CardContent className="p-0">
                <CompanyTable
                  companies={filteredCompanies} loading={loading}
                  onViewMetrics={handleViewMetrics}
                  onEdit={(c) => { setSelectedCompany(c); setIsEditOpen(true) }}
                  onDelete={(c) => { setSelectedCompany(c); setIsDeleteOpen(true) }}
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="metrics" className="space-y-4 mt-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                  <BarChart3Icon className="h-5 w-5" /> Métricas Financieras
                </CardTitle>
              </CardHeader>
              <CardContent>
                {metricsLoading ? (
                  <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-emerald-500 mx-auto mb-3" />
                    <p className="text-sm text-muted-foreground">Cargando métricas...</p>
                  </div>
                ) : companiesMetrics.length === 0 ? (
                  <div className="text-center py-12">
                    <BarChart3Icon className="mx-auto h-10 w-10 text-muted-foreground/40 mb-3" />
                    <p className="text-sm text-muted-foreground">No hay datos de métricas disponibles</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {companiesMetrics.map((cm) => (
                      <Card key={cm.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => handleViewMetrics(cm.id)}>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-sm">{cm.name}</p>
                              <p className="text-xs text-muted-foreground">{cm.total_services} servicios · {cm.completion_rate.toFixed(0)}% completados</p>
                            </div>
                            <Button variant="ghost" size="sm"><BarChart3Icon className="h-4 w-4" /></Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <CreateCompanyDialog open={isCreateOpen} onOpenChange={setIsCreateOpen} onSuccess={fetchCompanies} />
      <EditCompanyDialog open={isEditOpen} onOpenChange={setIsEditOpen} company={selectedCompany} onSuccess={fetchCompanies} />
      <DeleteCompanyDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen} company={selectedCompany} onSuccess={fetchCompanies} />
      <CompanyMetricsDialog open={isMetricsOpen} onOpenChange={setIsMetricsOpen} metrics={selectedMetrics} loading={metricsLoading} />
    </div>
  )
}
