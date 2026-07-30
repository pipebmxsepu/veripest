"use client"

import { useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Building2Icon, UserIcon, MailIcon, PhoneIcon, MapPinIcon, MoreVerticalIcon, ExternalLinkIcon, BarChart3Icon, EditIcon, Trash2Icon } from "lucide-react"
import { CompanyStatusBadge } from "./company-status-badge"
import type { Company } from "@/types/company"

const REGION_LABELS: Record<string, string> = {
  "arica-parinacota": "Arica y Parinacota",
  tarapaca: "Tarapacá",
  antofagasta: "Antofagasta",
  atacama: "Atacama",
  coquimbo: "Coquimbo",
  valparaiso: "Valparaíso",
  metropolitana: "Metropolitana",
  ohiggins: "O'Higgins",
  maule: "Maule",
  nuble: "Ñuble",
  biobio: "Biobío",
  araucania: "La Araucanía",
  "los-rios": "Los Ríos",
  "los-lagos": "Los Lagos",
  aysen: "Aysén",
  magallanes: "Magallanes",
}

interface CompanyTableProps {
  companies: Company[]
  loading: boolean
  onViewMetrics: (id: string) => void
  onEdit: (company: Company) => void
  onDelete: (company: Company) => void
}

export function CompanyTable({ companies, loading, onViewMetrics, onEdit, onDelete }: CompanyTableProps) {
  const router = useRouter()

  if (loading) {
    return (
      <div className="text-center py-16">
        <div className="inline-flex items-center gap-3">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-emerald-500" />
          <span className="text-sm text-muted-foreground">Cargando empresas...</span>
        </div>
      </div>
    )
  }

  if (companies.length === 0) {
    return (
      <div className="text-center py-16 px-4">
        <Building2Icon className="mx-auto h-12 w-12 text-muted-foreground/40 mb-3" />
        <p className="text-sm font-medium text-muted-foreground">No se encontraron empresas</p>
        <p className="text-xs text-muted-foreground/70 mt-1">Intenta cambiar los filtros o crea una nueva empresa</p>
      </div>
    )
  }

  const renderActions = (company: Company) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <MoreVerticalIcon className="h-4 w-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={() => router.push(`/admin/companies/${company.id}`)}>
          <ExternalLinkIcon className="h-4 w-4 mr-2" /> Ver Detalles
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onViewMetrics(company.id)}>
          <BarChart3Icon className="h-4 w-4 mr-2" /> Métricas
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onEdit(company)}>
          <EditIcon className="h-4 w-4 mr-2" /> Editar
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onDelete(company)} className="text-destructive">
          <Trash2Icon className="h-4 w-4 mr-2" /> Eliminar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <>
      {/* Desktop Table */}
      <div className="hidden lg:block">
        <ScrollArea className="h-[480px]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="font-semibold">Empresa</TableHead>
                <TableHead className="font-semibold">RUT</TableHead>
                <TableHead className="font-semibold">Contacto</TableHead>
                <TableHead className="font-semibold">Ubicación</TableHead>
                <TableHead className="font-semibold">Estado</TableHead>
                <TableHead className="text-right font-semibold">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {companies.map((company) => (
                <TableRow key={company.id} className="hover:bg-muted/50 cursor-pointer" onClick={() => router.push(`/admin/companies/${company.id}`)}>
                  <TableCell>
                    <div>
                      <p className="font-medium text-sm">{company.name}</p>
                      <p className="text-xs text-muted-foreground truncate max-w-[180px]">{company.razon_social}</p>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-sm">{company.rut || "N/A"}</TableCell>
                  <TableCell>
                    <div className="space-y-0.5">
                      <p className="text-sm flex items-center gap-1.5"><UserIcon className="h-3 w-3 text-muted-foreground" /> <span className="truncate max-w-[120px]">{company.contact_name}</span></p>
                      <p className="text-xs text-muted-foreground flex items-center gap-1.5"><MailIcon className="h-3 w-3" /> <span className="truncate max-w-[120px]">{company.contact_email}</span></p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-0.5">
                      <p className="text-sm flex items-center gap-1.5"><MapPinIcon className="h-3 w-3 text-muted-foreground" /> {REGION_LABELS[company.region] || company.region}</p>
                      <p className="text-xs text-muted-foreground">{company.city}</p>
                    </div>
                  </TableCell>
                  <TableCell><CompanyStatusBadge status={company.status} /></TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>{renderActions(company)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ScrollArea>
      </div>

      {/* Mobile Cards */}
      <div className="lg:hidden">
        <ScrollArea className="h-[480px]">
          <div className="p-3 space-y-3">
            {companies.map((company) => (
              <Card key={company.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => router.push(`/admin/companies/${company.id}`)}>
                <CardContent className="p-3">
                  <div className="flex items-start justify-between mb-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm truncate">{company.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{company.razon_social}</p>
                      <p className="text-xs font-mono text-muted-foreground mt-0.5">{company.rut}</p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0 ml-2" onClick={(e) => e.stopPropagation()}>
                      <CompanyStatusBadge status={company.status} />
                      {renderActions(company)}
                    </div>
                  </div>
                  <div className="space-y-1 text-xs text-muted-foreground">
                    <p className="flex items-center gap-1.5"><UserIcon className="h-3 w-3" /> {company.contact_name}</p>
                    <p className="flex items-center gap-1.5"><MailIcon className="h-3 w-3" /> <span className="truncate">{company.contact_email}</span></p>
                    <p className="flex items-center gap-1.5"><PhoneIcon className="h-3 w-3" /> {company.contact_phone}</p>
                    <p className="flex items-center gap-1.5"><MapPinIcon className="h-3 w-3" /> {company.city}, {REGION_LABELS[company.region] || company.region}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </ScrollArea>
      </div>
    </>
  )
}
