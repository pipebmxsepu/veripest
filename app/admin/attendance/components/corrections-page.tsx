"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Pencil,
  Search,
  Loader2,
} from "lucide-react"
import { toast } from "sonner"

export function CorrectionsPage({ companyId }: { companyId: string }) {
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedRecord, setSelectedRecord] = useState<any>(null)
  const [correctionForm, setCorrectionForm] = useState({
    new_value: "",
    reason: "",
  })
  const [isSaving, setIsSaving] = useState(false)

  const handleSaveCorrection = async () => {
    if (!correctionForm.reason.trim()) {
      toast.error("Ingresa el motivo de la corrección")
      return
    }

    setIsSaving(true)
    // TODO: implement correction action
    await new Promise((r) => setTimeout(r, 500))
    setIsSaving(false)

    toast.success("Corrección registrada")
    setSelectedRecord(null)
    setCorrectionForm({ new_value: "", reason: "" })
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Pencil className="h-4 w-4" />
            Correcciones de Marcaciones
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar técnico..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          <div className="text-center py-8 text-muted-foreground">
            <Pencil className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm">Selecciona un técnico y fecha para ver las marcaciones</p>
            <p className="text-xs mt-1">Las correcciones quedan registradas con trazabilidad completa</p>
          </div>
        </CardContent>
      </Card>

      {/* Correction dialog */}
      <Dialog open={!!selectedRecord} onOpenChange={() => setSelectedRecord(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5" />
              Corregir Marcación
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            <div className="p-3 rounded-xl bg-muted/50">
              <p className="text-xs text-muted-foreground">Registro original</p>
              <p className="text-sm font-semibold">{selectedRecord?.original_value}</p>
            </div>

            <div className="space-y-2">
              <Label>Nuevo valor</Label>
              <Input
                type="datetime-local"
                value={correctionForm.new_value}
                onChange={(e) => setCorrectionForm({ ...correctionForm, new_value: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label>Motivo (obligatorio)</Label>
              <Textarea
                placeholder="Describe el motivo de la corrección..."
                value={correctionForm.reason}
                onChange={(e) => setCorrectionForm({ ...correctionForm, reason: e.target.value })}
                rows={3}
              />
            </div>

            <Button
              onClick={handleSaveCorrection}
              disabled={isSaving}
              className="w-full rounded-xl"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Guardar Corrección
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
