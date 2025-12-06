"use client"

import { Badge } from "@/components/ui/badge"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Card } from "@/components/ui/card"
import { Plus, Trash2, GripVertical } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import {
  getDeviceTypeCustomFields,
  createCustomField,
  deleteCustomField,
  type CustomField,
} from "@/actions/device-type-forms"

interface ManageFormFieldsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  deviceType: {
    id: string
    name: string
    service_category: string
  }
}

export function ManageFormFieldsDialog({ open, onOpenChange, deviceType }: ManageFormFieldsDialogProps) {
  const [fields, setFields] = useState<CustomField[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [newField, setNewField] = useState({
    field_name: "",
    field_label: "",
    field_type: "text" as const,
    field_options: [] as string[],
    is_required: false,
    default_value: "",
  })
  const { toast } = useToast()

  useEffect(() => {
    if (open) {
      loadFields()
    }
  }, [open, deviceType.id])

  const loadFields = async () => {
    setIsLoading(true)
    const result = await getDeviceTypeCustomFields(deviceType.id)
    if (result.success && result.data) {
      setFields(result.data)
    }
    setIsLoading(false)
  }

  const handleAddField = async () => {
    if (!newField.field_label || !newField.field_name) {
      toast({
        title: "Error",
        description: "El nombre y la etiqueta del campo son obligatorios",
        variant: "destructive",
      })
      return
    }

    const result = await createCustomField({
      device_type_id: deviceType.id,
      field_name: newField.field_name,
      field_label: newField.field_label,
      field_type: newField.field_type,
      field_options: newField.field_options.length > 0 ? newField.field_options : undefined,
      is_required: newField.is_required,
      default_value: newField.default_value || undefined,
      display_order: fields.length,
    })

    if (result.success) {
      toast({
        title: "Campo agregado",
        description: "El campo se agregó correctamente al formulario",
      })
      loadFields()
      setNewField({
        field_name: "",
        field_label: "",
        field_type: "text",
        field_options: [],
        is_required: false,
        default_value: "",
      })
    } else {
      toast({
        title: "Error",
        description: result.error,
        variant: "destructive",
      })
    }
  }

  const handleDeleteField = async (fieldId: string) => {
    const result = await deleteCustomField(fieldId)
    if (result.success) {
      toast({
        title: "Campo eliminado",
        description: "El campo se eliminó correctamente",
      })
      loadFields()
    } else {
      toast({
        title: "Error",
        description: result.error,
        variant: "destructive",
      })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Formulario de Inspección: {deviceType.name}</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Existing Fields */}
          <div>
            <h3 className="text-sm font-semibold mb-3">Campos Actuales</h3>
            {fields.length === 0 ? (
              <p className="text-sm text-muted-foreground">No hay campos definidos para este tipo de dispositivo</p>
            ) : (
              <div className="space-y-2">
                {fields.map((field) => (
                  <Card key={field.id} className="p-4">
                    <div className="flex items-center gap-4">
                      <GripVertical className="h-4 w-4 text-muted-foreground" />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{field.field_label}</span>
                          <Badge variant="outline" className="text-xs">
                            {field.field_type}
                          </Badge>
                          {field.is_required && (
                            <Badge variant="secondary" className="text-xs">
                              Requerido
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">Campo: {field.field_name}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteField(field.id)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Add New Field */}
          <div>
            <h3 className="text-sm font-semibold mb-3">Agregar Nuevo Campo</h3>
            <Card className="p-4">
              <div className="grid gap-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="field_name">Nombre del Campo (ID)</Label>
                    <Input
                      id="field_name"
                      value={newField.field_name}
                      onChange={(e) => setNewField({ ...newField, field_name: e.target.value })}
                      placeholder="ej: estado_cebo"
                    />
                  </div>
                  <div>
                    <Label htmlFor="field_label">Etiqueta (Visible)</Label>
                    <Input
                      id="field_label"
                      value={newField.field_label}
                      onChange={(e) => setNewField({ ...newField, field_label: e.target.value })}
                      placeholder="ej: Estado del Cebo"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="field_type">Tipo de Campo</Label>
                    <Select
                      value={newField.field_type}
                      onValueChange={(value: any) => setNewField({ ...newField, field_type: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="text">Texto</SelectItem>
                        <SelectItem value="number">Número</SelectItem>
                        <SelectItem value="select">Selección</SelectItem>
                        <SelectItem value="multiselect">Selección Múltiple</SelectItem>
                        <SelectItem value="boolean">Sí/No</SelectItem>
                        <SelectItem value="date">Fecha</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center gap-2 pt-8">
                    <Switch
                      checked={newField.is_required}
                      onCheckedChange={(checked) => setNewField({ ...newField, is_required: checked })}
                    />
                    <Label>Campo Requerido</Label>
                  </div>
                </div>

                {(newField.field_type === "select" || newField.field_type === "multiselect") && (
                  <div>
                    <Label htmlFor="field_options">Opciones (separadas por coma)</Label>
                    <Input
                      id="field_options"
                      value={newField.field_options.join(", ")}
                      onChange={(e) =>
                        setNewField({
                          ...newField,
                          field_options: e.target.value.split(",").map((opt) => opt.trim()),
                        })
                      }
                      placeholder="ej: Bueno, Regular, Malo"
                    />
                  </div>
                )}

                <Button onClick={handleAddField} className="w-full">
                  <Plus className="h-4 w-4 mr-2" />
                  Agregar Campo
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
