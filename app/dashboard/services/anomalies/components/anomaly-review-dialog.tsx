"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { reviewAnomaly } from "@/actions/verification"
import { toast } from "sonner"

interface AnomalyReviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  anomaly: any
  onReviewed: () => void
}

export function AnomalyReviewDialog({ open, onOpenChange, anomaly, onReviewed }: AnomalyReviewDialogProps) {
  const [status, setStatus] = useState<string>("reviewed")
  const [notes, setNotes] = useState("")
  const [saving, setSaving] = useState(false)

  const handleSubmit = async () => {
    setSaving(true)

    const result = await reviewAnomaly(anomaly.id, status, notes)

    if (result.success) {
      toast.success("Anomalía revisada correctamente")
      onReviewed()
    } else {
      toast.error(result.error || "Error al revisar anomalía")
    }

    setSaving(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Revisar Anomalía</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="status">Estado de la revisión</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger id="status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="reviewed">Revisada</SelectItem>
                <SelectItem value="resolved">Resuelta</SelectItem>
                <SelectItem value="false_positive">Falso Positivo</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="notes">Notas de revisión</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Explica tu decisión..."
              rows={4}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit} disabled={saving || !notes.trim()}>
            {saving ? "Guardando..." : "Guardar Revisión"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
