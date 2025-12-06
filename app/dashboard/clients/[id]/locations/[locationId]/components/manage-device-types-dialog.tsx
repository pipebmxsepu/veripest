"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Settings, Plus, Edit, Trash2, Loader2 } from "lucide-react"
import { getDeviceTypes, createDeviceType, updateDeviceType, deleteDeviceType } from "@/actions/device-types"
import { toast } from "sonner"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

interface ManageDeviceTypesDialogProps {
  companyId: string
}

export function ManageDeviceTypesDialog({ companyId }: ManageDeviceTypesDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [deviceTypes, setDeviceTypes] = useState<any[]>([])
  const [editingType, setEditingType] = useState<any | null>(null)
  const [showForm, setShowForm] = useState(false)

  // Form state
  const [name, setName] = useState("")
  const [serviceCategory, setServiceCategory] = useState("")
  const [iconName, setIconName] = useState("")
  const [description, setDescription] = useState("")

  useEffect(() => {
    if (open) {
      loadDeviceTypes()
    }
  }, [open])

  async function loadDeviceTypes() {
    try {
      const types = await getDeviceTypes(companyId)
      setDeviceTypes(types)
    } catch (error) {
      console.error("Error loading device types:", error)
      toast.error("Error al cargar tipos de dispositivos")
    }
  }

  function resetForm() {
    setName("")
    setServiceCategory("")
    setIconName("")
    setDescription("")
    setEditingType(null)
    setShowForm(false)
  }

  function handleEdit(type: any) {
    setEditingType(type)
    setName(type.name)
    setServiceCategory(type.service_category)
    setIconName(type.icon_name || "")
    setDescription(type.description || "")
    setShowForm(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    try {
      if (editingType) {
        await updateDeviceType(editingType.id, {
          name,
          service_category: serviceCategory,
          icon_name: iconName || undefined,
          description: description || undefined,
        })
        toast.success("Tipo de dispositivo actualizado exitosamente")
      } else {
        await createDeviceType({
          company_id: companyId,
          name,
          service_category: serviceCategory,
          icon_name: iconName || undefined,
          description: description || undefined,
        })
        toast.success("Tipo de dispositivo creado exitosamente")
      }

      await loadDeviceTypes()
      resetForm()
    } catch (error: any) {
      console.error("Error saving device type:", error)
      toast.error(error.message || "Error al guardar tipo de dispositivo")
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(typeId: string) {
    if (!confirm("¿Estás seguro de eliminar este tipo de dispositivo?")) return

    setLoading(true)
    try {
      await deleteDeviceType(typeId)
      toast.success("Tipo de dispositivo eliminado exitosamente")
      await loadDeviceTypes()
    } catch (error: any) {
      console.error("Error deleting device type:", error)
      toast.error(error.message || "Error al eliminar tipo de dispositivo")
    } finally {
      setLoading(false)
    }
  }

  const categoryLabels: Record<string, string> = {
    desratizacion: "Desratización",
    desinsectacion: "Desinsectación",
    control_aves: "Control de Aves",
    higienizado: "Higienizado",
    sanitizacion: "Sanitización",
    exclusion_plagas: "Exclusión de Plagas",
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Settings className="h-4 w-4 mr-2" />
          Gestionar Tipos
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Gestionar Tipos de Dispositivos</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {!showForm ? (
            <>
              <div className="flex justify-between items-center">
                <p className="text-sm text-muted-foreground">
                  Define los tipos de dispositivos que se pueden agregar en las sedes
                </p>
                <Button onClick={() => setShowForm(true)} size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Nuevo Tipo
                </Button>
              </div>

              <div className="grid gap-3">
                {deviceTypes.length > 0 ? (
                  deviceTypes.map((type) => (
                    <Card key={type.id} className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-semibold">{type.name}</h3>
                            <Badge variant="secondary">
                              {categoryLabels[type.service_category] || type.service_category}
                            </Badge>
                          </div>
                          {type.description && <p className="text-sm text-muted-foreground">{type.description}</p>}
                          {type.icon_name && (
                            <p className="text-xs text-muted-foreground mt-1">Icono: {type.icon_name}</p>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <Button variant="ghost" size="sm" onClick={() => handleEdit(type)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDelete(type.id)} disabled={loading}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>No hay tipos de dispositivos configurados</p>
                    <p className="text-sm">Crea el primer tipo para comenzar</p>
                  </div>
                )}
              </div>
            </>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nombre del Tipo *</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: Estación de Cebo, Trampa Mecánica"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="serviceCategory">Categoría de Servicio *</Label>
                <Select value={serviceCategory} onValueChange={setServiceCategory} required>
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar categoría" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="desratizacion">Desratización</SelectItem>
                    <SelectItem value="desinsectacion">Desinsectación</SelectItem>
                    <SelectItem value="control_aves">Control de Aves</SelectItem>
                    <SelectItem value="higienizado">Higienizado</SelectItem>
                    <SelectItem value="sanitizacion">Sanitización</SelectItem>
                    <SelectItem value="exclusion_plagas">Exclusión de Plagas</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="iconName">Nombre del Icono (opcional)</Label>
                <Input
                  id="iconName"
                  value={iconName}
                  onChange={(e) => setIconName(e.target.value)}
                  placeholder="Ej: target, box, shield"
                />
                <p className="text-xs text-muted-foreground">Nombre del icono de Lucide React</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Descripción (opcional)</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descripción del tipo de dispositivo"
                  rows={3}
                />
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={resetForm}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {editingType ? "Actualizar" : "Crear"} Tipo
                </Button>
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
