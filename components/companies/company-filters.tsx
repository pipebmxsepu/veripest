"use client"

import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SearchIcon, FilterIcon, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

const REGIONS = [
  { value: "arica-parinacota", label: "Arica y Parinacota" },
  { value: "tarapaca", label: "Tarapacá" },
  { value: "antofagasta", label: "Antofagasta" },
  { value: "atacama", label: "Atacama" },
  { value: "coquimbo", label: "Coquimbo" },
  { value: "valparaiso", label: "Valparaíso" },
  { value: "metropolitana", label: "Metropolitana" },
  { value: "ohiggins", label: "O'Higgins" },
  { value: "maule", label: "Maule" },
  { value: "nuble", label: "Ñuble" },
  { value: "biobio", label: "Biobío" },
  { value: "araucania", label: "La Araucanía" },
  { value: "los-rios", label: "Los Ríos" },
  { value: "los-lagos", label: "Los Lagos" },
  { value: "aysen", label: "Aysén" },
  { value: "magallanes", label: "Magallanes" },
]

interface CompanyFiltersProps {
  searchTerm: string
  onSearchChange: (v: string) => void
  statusFilter: string
  onStatusChange: (v: string) => void
  regionFilter: string
  onRegionChange: (v: string) => void
  sizeFilter: string
  onSizeChange: (v: string) => void
  resultCount: number
  totalCount: number
}

export function CompanyFilters({
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusChange,
  regionFilter,
  onRegionChange,
  sizeFilter,
  onSizeChange,
  resultCount,
  totalCount,
}: CompanyFiltersProps) {
  const hasFilters = searchTerm || statusFilter !== "all" || regionFilter !== "all" || sizeFilter !== "all"

  const clearFilters = () => {
    onSearchChange("")
    onStatusChange("all")
    onRegionChange("all")
    onSizeChange("all")
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nombre, RUT, contacto..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 h-10"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <FilterIcon className="h-4 w-4 text-muted-foreground hidden sm:block" />
          <Select value={statusFilter} onValueChange={onStatusChange}>
            <SelectTrigger className="w-[130px] h-9">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="active">Activas</SelectItem>
              <SelectItem value="trial">En Prueba</SelectItem>
              <SelectItem value="inactive">Inactivas</SelectItem>
              <SelectItem value="suspended">Suspendidas</SelectItem>
            </SelectContent>
          </Select>
          <Select value={regionFilter} onValueChange={onRegionChange}>
            <SelectTrigger className="w-[160px] h-9">
              <SelectValue placeholder="Región" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {REGIONS.map((r) => (
                <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sizeFilter} onValueChange={onSizeChange}>
            <SelectTrigger className="w-[130px] h-9">
              <SelectValue placeholder="Tamaño" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="micro">Micro</SelectItem>
              <SelectItem value="pequeña">Pequeña</SelectItem>
              <SelectItem value="mediana">Mediana</SelectItem>
              <SelectItem value="grande">Grande</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {resultCount} de {totalCount} empresas
        </p>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="h-7 text-xs">
            <XIcon className="h-3 w-3 mr-1" /> Limpiar filtros
          </Button>
        )}
      </div>
    </div>
  )
}

export { REGIONS }
