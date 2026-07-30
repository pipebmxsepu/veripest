"use client"

import { Badge } from "@/components/ui/badge"
import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent } from "@/components/ui/card"
import { Plus, Trash2, GripVertical, Settings2 } from "lucide-react"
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
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-background border rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-foreground flex items-center gap-2">
            <div className="p-2 rounded-xl bg-violet-500/10">
              <Settings2 className="h-5 w-5 text-violet-600" />
            </div>
            Formulario: {deviceType.name}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Existing Fields */}
          <div>
            <h3 className="text-sm font-semibold text-foreground mb-3">Campos Actuales ({fields.length})</h3>
            {fields.length === 0 ? (
              <div className="text-center py-8 rounded-xl bg-muted/50 border border-dashed border-border">
                <p className="text-sm text-muted-foreground">No hay campos definidos para este tipo de dispositivo</p>
              </div>
            ) : (
              <div className="space-y-2">
                {fields.map((field) => (
                  <Card key={field.id} className="bg-background border rounded-xl">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-4">
                        <GripVertical className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-sm text-foreground">{field.field_label}</span>
                            <Badge variant="outline" className="text-xs rounded-full">{field.field_type}</Badge>
                            {field.is_required && (
                              <Badge className="text-xs rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-800 dark:text-violet-200 border-violet-200 dark:border-violet-800">
                                Requerido
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">ID: {field.field_name}</p>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteField(field.id)}
                          className="text-destructive hover:text-destructive hover:bg-destructive/10 rounded-lg flex-shrink-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Add New Field */}
          <div>
            <h3 className="text-sm font-semibold text-foreground mb-3">Agregar Nuevo Campo</h3>
            <Card className="bg-muted/30 border border-dashed border-border rounded-xl">
              <CardContent className="p-4">
                <div className="grid gap-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-foreground">Nombre del Campo (ID)</Label>
                      <Input
                        value={newField.field_name}
                        onChange={(e) => setNewField({ ...newField, field_name: e.target.value })}
                        placeholder="ej: estado_cebo"
                        className="rounded-xl border-input bg-background"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-foreground">Etiqueta (Visible)</Label>
                      <Input
                        value={newField.field_label}
                        onChange={(e) => setNewField({ ...newField, field_label: e.target.value })}
                        placeholder="ej: Estado del Cebo"
                        className="rounded-xl border-input bg-background"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-foreground">Tipo de Campo</Label>
                      <Select value={newField.field_type} onValueChange={(value: any) => setNewField({ ...newField, field_type: value })}>
                        <SelectTrigger className="rounded-xl border-input bg-background">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl bg-background border shadow-lg">
                          <SelectItem value="text">Texto</SelectItem>
                          <SelectItem value="number">Número</SelectItem>
                          <SelectItem value="select">Selección</SelectItem>
                          <SelectItem value="multiselect">Selección Múltiple</SelectItem>
                          <SelectItem value="boolean">Sí/No</SelectItem>
                          <SelectItem value="date">Fecha</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-center gap-2 pt-6">
                      <Switch
                        checked={newField.is_required}
                        onCheckedChange={(checked) => setNewField({ ...newField, is_required: checked })}
                      />
                      <Label className="text-sm font-medium text-foreground">Campo Requerido</Label>
                    </div>
                  </div>

                  {(newField.field_type === "select" || newField.field_type === "multiselect") && (
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-foreground">Opciones (separadas por coma)</Label>
                      <Input
                        value={newField.field_options.join(", ")}
                        onChange={(e) =>
                          setNewField({
                            ...newField,
                            field_options: e.target.value.split(",").map((opt) => opt.trim()),
                          })
                        }
                        placeholder="ej: Bueno, Regular, Malo"
                        className="rounded-xl border-input bg-background"
                      />
                    </div>
                  )}

                  <Button onClick={handleAddField} className="w-full bg-gradient-to-r from-violet-500 to-violet-600 hover:from-violet-600 hover:to-violet-700 text-white rounded-xl">
                    <Plus className="h-4 w-4 mr-2" />
                    Agregar Campo
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
