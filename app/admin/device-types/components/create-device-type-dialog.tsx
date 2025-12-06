"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { createDeviceType } from "@/actions/device-type-forms"
import { Loader2 } from "lucide-react"

interface CreateDeviceTypeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

const serviceCategories = [
  { value: "desratizacion", label: "Desratización" },
  { value: "desinsectacion", label: "Desinsectación" },
  { value: "control_aves", label: "Control de Aves" },
  { value: "higienizado", label: "Higienizado" },
  { value: "sanitizacion", label: "Sanitización" },
  { value: "exclusion_plagas", label: "Exclusión de Plagas" },
]

export function CreateDeviceTypeDialog({ open, onOpenChange, onSuccess }: CreateDeviceTypeDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    service_category: "",
  })
  const { toast } = useToast()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.name || !formData.service_category) {
      toast({
        title: "Error",
        description: "Por favor completa todos los campos requeridos",
        variant: "destructive",
      })
      return
    }

    setIsLoading(true)

    try {
      const result = await createDeviceType({
        name: formData.name,
        description: formData.description || null,
        service_category: formData.service_category,
      })

      if (result.success) {
        toast({
          title: "Tipo de dispositivo creado",
          description: "El tipo de dispositivo se ha creado correctamente",
        })
        setFormData({ name: "", description: "", service_category: "" })
        onOpenChange(false)
        onSuccess?.()
      } else {
        toast({
          title: "Error",
          description: result.error || "No se pudo crear el tipo de dispositivo",
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Ocurrió un error al crear el tipo de dispositivo",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Crear Tipo de Dispositivo</DialogTitle>
            <DialogDescription>
              Define un nuevo tipo de dispositivo que estará disponible para todas las empresas
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">
                Nombre del Tipo <span className="text-destructive">*</span>
              </Label>
              <Input
                id="name"
                placeholder="Ej: Estación de Cebo"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="service_category">
                Categoría de Servicio <span className="text-destructive">*</span>
              </Label>
              <Select
                value={formData.service_category}
                onValueChange={(value) => setFormData({ ...formData, service_category: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona una categoría" />
                </SelectTrigger>
                <SelectContent>
                  {serviceCategories.map((category) => (
                    <SelectItem key={category.value} value={category.value}>
                      {category.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Descripción</Label>
              <Textarea
                id="description"
                placeholder="Describe el tipo de dispositivo y su uso..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Crear Tipo
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
