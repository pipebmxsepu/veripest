"use client"

import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface CalendarFiltersProps {
  selectedTechnician: string
  setSelectedTechnician: (value: string) => void
  selectedServiceType: string
  setSelectedServiceType: (value: string) => void
  selectedClient: string
  setSelectedClient: (value: string) => void
  technicians: any[]
}

export function CalendarFilters({
  selectedTechnician,
  setSelectedTechnician,
  selectedServiceType,
  setSelectedServiceType,
  selectedClient,
  setSelectedClient,
  technicians,
}: CalendarFiltersProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 mt-4 pt-4 border-t">
      <div className="space-y-2">
        <Label className="text-sm">Técnico</Label>
        <Select value={selectedTechnician} onValueChange={setSelectedTechnician}>
          <SelectTrigger>
            <SelectValue placeholder="Todos los técnicos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los técnicos</SelectItem>
            {technicians.map((tech) => (
              <SelectItem key={tech.id} value={tech.id}>
                {tech.full_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label className="text-sm">Tipo de Servicio</Label>
        <Select value={selectedServiceType} onValueChange={setSelectedServiceType}>
          <SelectTrigger>
            <SelectValue placeholder="Todos los tipos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los tipos</SelectItem>
            <SelectItem value="desratizacion">Desratización</SelectItem>
            <SelectItem value="desinsectacion">Desinsectación</SelectItem>
            <SelectItem value="higienizado">Higienizado</SelectItem>
            <SelectItem value="sanitizacion">Sanitización</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label className="text-sm">Cliente</Label>
        <Select value={selectedClient} onValueChange={setSelectedClient}>
          <SelectTrigger>
            <SelectValue placeholder="Todos los clientes" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los clientes</SelectItem>
            {/* TODO: Load clients dynamically */}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
