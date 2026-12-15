"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { SearchIcon, FilterIcon, XIcon } from "lucide-react"
import { ClientCard } from "./client-card"
import { UsersIcon } from "lucide-react" // Added import for UsersIcon
import type { Client } from "@/actions/clients"

interface ClientListProps {
  clients: Client[]
}

export function ClientList({ clients }: ClientListProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [typeFilter, setTypeFilter] = useState<string>("all")

  const filteredClients = clients.filter((client) => {
    const matchesSearch =
      client.fantasy_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.client_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.client_rut?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.contact_email?.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesStatus = statusFilter === "all" || (statusFilter === "active" ? client.is_active : !client.is_active)

    const matchesType = typeFilter === "all" || client.client_type === typeFilter

    return matchesSearch && matchesStatus && matchesType
  })

  const hasFilters = searchTerm || statusFilter !== "all" || typeFilter !== "all"

  const clearFilters = () => {
    setSearchTerm("")
    setStatusFilter("all")
    setTypeFilter("all")
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            aria-label="Buscar clientes"
            placeholder="Nombre, RUT o correo"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 rounded-lg"
          />
        </div>
        <div className="flex min-w-0 flex-wrap gap-2">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger aria-label="Estado del cliente" className="w-auto min-w-24 flex-1 rounded-lg sm:w-36">
              <FilterIcon className="h-4 w-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="active">Activos</SelectItem>
              <SelectItem value="inactive">Inactivos</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger aria-label="Tipo de cliente" className="w-auto min-w-28 flex-1 rounded-lg sm:w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value="all">Todos los tipos</SelectItem>
              <SelectItem value="residential">Residencial</SelectItem>
              <SelectItem value="commercial">Comercial</SelectItem>
              <SelectItem value="industrial">Industrial</SelectItem>
              <SelectItem value="public">Público</SelectItem>
            </SelectContent>
          </Select>
          {hasFilters && (
            <Button variant="ghost" size="icon" onClick={clearFilters} aria-label="Limpiar filtros" className="rounded-lg">
              <XIcon className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <div className="bg-card border rounded-xl p-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <UsersIcon className="h-5 w-5" />
            Clientes Registrados
          </h2>
          <p className="text-sm text-muted-foreground">
            {filteredClients.length} de {clients.length} clientes
          </p>
        </div>

        {filteredClients.length === 0 ? (
          <div className="text-center py-12">
            <UsersIcon className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-50" />
            <p className="text-muted-foreground">No se encontraron clientes</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredClients.map((client) => (
              <ClientCard key={client.id} client={client} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
