"use client"

import type React from "react"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Warehouse, Plus, Loader2 } from "lucide-react"
import { getTechnicianWarehouses, createTechnicianWarehouse } from "@/actions/inventory"
import { getTechnicians } from "@/actions/users"
import { toast } from "sonner"
import type { TechnicianWarehouse } from "@/types/operational"

export function ManageWarehousesDialog() {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState(false)
  const [warehouses, setWarehouses] = useState<TechnicianWarehouse[]>([])
  const [technicians, setTechnicians] = useState<Array<{ id: string; full_name: string }>>([])
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newWarehouse, setNewWarehouse] = useState({
    technician_id: "",
    warehouse_name: "",
  })

  useEffect(() => {
    if (open) {
      loadData()
    }
  }, [open])

  const loadData = async () => {
    setLoading(true)
    try {
      const [warehousesData, techniciansData] = await Promise.all([getTechnicianWarehouses(), getTechnicians()])
      setWarehouses(warehousesData)
      setTechnicians(techniciansData)
    } catch (error) {
      console.error("Error loading data:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)

    try {
      const result = await createTechnicianWarehouse({
        technician_id: newWarehouse.technician_id,
        warehouse_name: newWarehouse.warehouse_name,
      })

      if (result.success) {
        toast.success("Bodega creada correctamente")
        setShowCreateForm(false)
        setNewWarehouse({ technician_id: "", warehouse_name: "" })
        loadData()
      } else {
        toast.error(result.error || "Error al crear la bodega")
      }
    } catch (error) {
      toast.error("Error al crear la bodega")
    } finally {
      setCreating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Warehouse className="mr-2 h-4 w-4" />
          Bodegas
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Gestionar Bodegas de Técnicos</DialogTitle>
          <DialogDescription>Administra las bodegas móviles asignadas a cada técnico.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!showCreateForm ? (
            <Button onClick={() => setShowCreateForm(true)} variant="outline" className="w-full">
              <Plus className="mr-2 h-4 w-4" />
              Crear Nueva Bodega
            </Button>
          ) : (
            <form onSubmit={handleCreate} className="space-y-4 rounded-lg border p-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="technician">Técnico *</Label>
                  <Select
                    value={newWarehouse.technician_id}
                    onValueChange={(value) => setNewWarehouse({ ...newWarehouse, technician_id: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar técnico" />
                    </SelectTrigger>
                    <SelectContent>
                      {technicians.map((tech) => (
                        <SelectItem key={tech.id} value={tech.id}>
                          {tech.full_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="warehouse_name">Nombre de Bodega *</Label>
                  <Input
                    id="warehouse_name"
                    value={newWarehouse.warehouse_name}
                    onChange={(e) => setNewWarehouse({ ...newWarehouse, warehouse_name: e.target.value })}
                    placeholder="Ej: Bodega Vehículo 001"
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowCreateForm(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={creating || !newWarehouse.technician_id}>
                  {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Crear Bodega
                </Button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : warehouses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Warehouse className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold">Sin bodegas</h3>
              <p className="text-muted-foreground">No hay bodegas de técnicos creadas</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Técnico</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {warehouses.map((warehouse) => (
                  <TableRow key={warehouse.id}>
                    <TableCell className="font-medium">{warehouse.warehouse_name}</TableCell>
                    <TableCell>{warehouse.technician?.full_name || "-"}</TableCell>
                    <TableCell>
                      <Badge
                        className={
                          warehouse.is_active ? "bg-green-500/10 text-green-600" : "bg-red-500/10 text-red-600"
                        }
                      >
                        {warehouse.is_active ? "Activa" : "Inactiva"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
