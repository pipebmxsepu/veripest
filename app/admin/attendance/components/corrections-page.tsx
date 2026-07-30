"use client"

import { useState, useEffect, useCallback } from "react"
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
  Clock,
  CheckCircle,
} from "lucide-react"
import { toast } from "sonner"
import { getCompanySchedules } from "@/actions/work-schedules"
import { getRecordsForCorrection } from "@/actions/corrections"
import { createCorrection } from "@/actions/corrections"

interface CorrectionsPageProps {
  companyId: string
}

export function CorrectionsPage({ companyId }: CorrectionsPageProps) {
  const [technicians, setTechnicians] = useState<{ id: string; full_name: string }[]>([])
  const [selectedTech, setSelectedTech] = useState("")
  const [date, setDate] = useState(new Date().toISOString().split("T")[0])
  const [records, setRecords] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedRecord, setSelectedRecord] = useState<any>(null)
  const [correctionForm, setCorrectionForm] = useState({ new_value: "", reason: "" })
  const [isSaving, setIsSaving] = useState(false)

  const fetchTechnicians = useCallback(async () => {
    const result = await getCompanySchedules()
    if (result.success && result.data) {
      setTechnicians(result.data.map((item: any) => item.technician))
    }
  }, [])

  useEffect(() => {
    fetchTechnicians()
  }, [fetchTechnicians])

  const fetchRecords = async () => {
    if (!selectedTech) return
    setIsLoading(true)
    const result = await getRecordsForCorrection(selectedTech, date)
    if (result.success && result.data) {
      setRecords(result.data)
    }
    setIsLoading(false)
  }

  useEffect(() => {
    if (selectedTech && date) fetchRecords()
  }, [selectedTech, date])

  const recordTypeLabels: Record<string, string> = {
    work_start: "Inicio jornada",
    lunch_start: "Inicio colación",
    lunch_end: "Fin colación",
    work_end: "Fin jornada",
  }

  const handleSaveCorrection = async () => {
    if (!selectedRecord) return
    if (!correctionForm.reason.trim()) {
      toast.error("Ingresa el motivo")
      return
    }

    setIsSaving(true)
    const result = await createCorrection(
      selectedRecord.id,
      correctionForm.new_value,
      correctionForm.reason.trim()
    )
    setIsSaving(false)

    if (result.success) {
      toast.success("Corrección registrada")
      setSelectedRecord(null)
      setCorrectionForm({ new_value: "", reason: "" })
      fetchRecords()
    } else {
      toast.error(result.error || "Error al guardar")
    }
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
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Técnico</Label>
              <Select value={selectedTech} onValueChange={setSelectedTech}>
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
            <div className="space-y-2">
              <Label>Fecha</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      {selectedTech && (
        <Card>
          <CardContent className="p-4">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : records.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No hay marcaciones para esta fecha
              </div>
            ) : (
              <div className="space-y-2">
                {records.map((record) => (
                  <div
                    key={record.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium">
                          {recordTypeLabels[record.record_type] || record.record_type}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(record.recorded_at).toLocaleTimeString("es-CL", {
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}
                          {record.latitude && record.longitude && (
                            <span className="ml-2">
                              GPS: {Number(record.latitude).toFixed(4)}, {Number(record.longitude).toFixed(4)}
                            </span>
                          )}
                        </p>
                        {record.corrections && record.corrections.length > 0 && (
                          <p className="text-[10px] text-amber-600 mt-0.5">
                            Corregido {record.corrections.length} vez(es)
                          </p>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-xl"
                      onClick={() => {
                        setSelectedRecord(record)
                        const dt = new Date(record.recorded_at)
                        const local = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000)
                        setCorrectionForm({
                          new_value: local.toISOString().slice(0, 16),
                          reason: "",
                        })
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5 mr-1" />
                      Corregir
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog open={!!selectedRecord} onOpenChange={() => setSelectedRecord(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5" />
              Corregir Marcación
            </DialogTitle>
          </DialogHeader>

          {selectedRecord && (
            <div className="space-y-4 mt-4">
              <div className="p-3 rounded-xl bg-muted/50">
                <p className="text-xs text-muted-foreground">Registro actual</p>
                <p className="text-sm font-semibold">
                  {recordTypeLabels[selectedRecord.record_type]} —{" "}
                  {new Date(selectedRecord.recorded_at).toLocaleString("es-CL")}
                </p>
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
                  placeholder="Ej: Olvidó marcar, error de registro..."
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
                ) : (
                  <CheckCircle className="h-4 w-4 mr-2" />
                )}
                Guardar Corrección
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
