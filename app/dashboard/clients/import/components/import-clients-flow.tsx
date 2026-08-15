"use client"

import { useState, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  DownloadIcon,
  UploadIcon,
  Loader2Icon,
  CheckCircle2Icon,
  AlertTriangleIcon,
  ArrowLeftIcon,
  InfoIcon,
} from "lucide-react"
import { toast } from "sonner"
import {
  generateImportTemplate,
  parseImportFile,
  confirmImport,
  type ParsedImport,
  type ClientImportBreakdown,
} from "@/actions/import"

type Step = "upload" | "preview" | "done"

export function ImportClientsFlow() {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<Step>("upload")
  const [downloading, setDownloading] = useState(false)
  const [parsing, setParsing] = useState(false)
  const [importing, setImporting] = useState(false)
  const [fileName, setFileName] = useState("")
  const [parsed, setParsed] = useState<ParsedImport | null>(null)
  const [summary, setSummary] = useState<{
    clientsCreated: number
    clientsMatched: number
    locationsCreated: number
    devicesCreated: number
  } | null>(null)
  const [breakdown, setBreakdown] = useState<ClientImportBreakdown[]>([])
  const [failures, setFailures] = useState<{ sheet: string; row: number; message: string }[]>([])

  const handleDownloadTemplate = useCallback(async () => {
    setDownloading(true)
    try {
      const result = await generateImportTemplate()
      if (!result.success || !result.base64) {
        toast.error("No se pudo generar la plantilla")
        return
      }
      const byteChars = atob(result.base64)
      const bytes = new Uint8Array(byteChars.length)
      for (let i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i)
      const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "plantilla-importacion-veripest.xlsx"
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      toast.error("No se pudo generar la plantilla")
    } finally {
      setDownloading(false)
    }
  }, [])

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    setParsing(true)
    try {
      const formData = new FormData()
      formData.append("file", file)
      const result = await parseImportFile(formData)
      if (!result.success || !result.data) {
        toast.error(result.error || "No se pudo leer el archivo")
        return
      }
      setParsed(result.data)
      setStep("preview")
    } finally {
      setParsing(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }, [])

  const handleConfirm = useCallback(async () => {
    if (!parsed) return
    setImporting(true)
    try {
      const result = await confirmImport(parsed)
      if (!result.success) {
        toast.error(result.error || "Error al importar los datos")
        return
      }
      setSummary(result.summary!)
      setBreakdown(result.breakdown || [])
      setFailures(result.failures || [])
      setStep("done")
    } finally {
      setImporting(false)
    }
  }, [parsed])

  const hasAnyValidRow = parsed && (parsed.clients.length > 0 || parsed.locations.length > 0 || parsed.devices.length > 0)

  return (
    <div className="space-y-6">
      <Card className="p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="font-semibold text-foreground mb-1">1. Descarga la plantilla</h2>
          <p className="text-sm text-muted-foreground">
            Un Excel con 3 hojas (Clientes, Sedes, Dispositivos) e instrucciones de uso.
          </p>
        </div>
        <Button variant="outline" onClick={handleDownloadTemplate} disabled={downloading}>
          {downloading ? <Loader2Icon className="h-4 w-4 mr-2 animate-spin" /> : <DownloadIcon className="h-4 w-4 mr-2" />}
          Descargar plantilla Excel
        </Button>
      </Card>

      {step === "upload" && (
        <Card className="p-4 sm:p-6 space-y-4">
          <div>
            <h2 className="font-semibold text-foreground mb-1">2. Sube tu archivo completado</h2>
            <p className="text-sm text-muted-foreground">Formato .xlsx. No se guardará nada hasta que confirmes.</p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx"
              onChange={handleFileChange}
              disabled={parsing}
              className="hidden"
              id="import-file-input"
            />
            <Button asChild disabled={parsing}>
              <label htmlFor="import-file-input" className="cursor-pointer">
                {parsing ? <Loader2Icon className="h-4 w-4 mr-2 animate-spin" /> : <UploadIcon className="h-4 w-4 mr-2" />}
                {parsing ? "Leyendo archivo..." : "Elegir archivo Excel"}
              </label>
            </Button>
          </div>
        </Card>
      )}

      {step === "preview" && parsed && (
        <>
          <Card className="p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="font-semibold text-foreground mb-1">3. Revisa antes de confirmar</h2>
                <p className="text-sm text-muted-foreground">{fileName}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setStep("upload")}>
                <ArrowLeftIcon className="h-4 w-4 mr-2" />
                Elegir otro archivo
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-muted p-3 text-center">
                <p className="text-2xl font-bold text-foreground">{parsed.clients.length}</p>
                <p className="text-xs text-muted-foreground">Clientes</p>
              </div>
              <div className="rounded-lg bg-muted p-3 text-center">
                <p className="text-2xl font-bold text-foreground">{parsed.locations.length}</p>
                <p className="text-xs text-muted-foreground">Sedes</p>
              </div>
              <div className="rounded-lg bg-muted p-3 text-center">
                <p className="text-2xl font-bold text-foreground">{parsed.devices.length}</p>
                <p className="text-xs text-muted-foreground">Dispositivos</p>
              </div>
            </div>

            {parsed.duplicates.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-blue-600">
                  <InfoIcon className="h-4 w-4" />
                  <p className="text-sm font-medium">
                    {parsed.duplicates.length} cliente(s) ya existen en tu cuenta -- no se duplicarán, solo se les
                    agregarán las sedes/dispositivos nuevos del archivo
                  </p>
                </div>
                <div className="max-h-40 overflow-y-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Cliente</TableHead>
                        <TableHead>Fila</TableHead>
                        <TableHead>Coincide por</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parsed.duplicates.map((dup, i) => (
                        <TableRow key={i}>
                          <TableCell className="text-sm">{dup.client_name}</TableCell>
                          <TableCell>{dup.rowNumber}</TableCell>
                          <TableCell>
                            <Badge variant="secondary">{dup.matchedBy}</Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {parsed.errors.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-amber-600">
                  <AlertTriangleIcon className="h-4 w-4" />
                  <p className="text-sm font-medium">
                    {parsed.errors.length} fila(s) con problemas -- se omitirán, el resto se puede importar igual
                  </p>
                </div>
                <div className="max-h-56 overflow-y-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Hoja</TableHead>
                        <TableHead>Fila</TableHead>
                        <TableHead>Problema</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parsed.errors.map((err, i) => (
                        <TableRow key={i}>
                          <TableCell>
                            <Badge variant="secondary">{err.sheet}</Badge>
                          </TableCell>
                          <TableCell>{err.row}</TableCell>
                          <TableCell className="text-sm">{err.message}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            <Button onClick={handleConfirm} disabled={importing || !hasAnyValidRow} className="w-full sm:w-auto">
              {importing && <Loader2Icon className="h-4 w-4 mr-2 animate-spin" />}
              Confirmar importación
            </Button>
          </Card>
        </>
      )}

      {step === "done" && summary && (
        <Card className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-emerald-600">
            <CheckCircle2Icon className="h-5 w-5" />
            <h2 className="font-semibold text-foreground">Importación completada</h2>
          </div>
          <div className={`grid gap-3 ${summary.clientsMatched > 0 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>
            <div className="rounded-lg bg-emerald-50 p-3 text-center">
              <p className="text-2xl font-bold text-emerald-700">{summary.clientsCreated}</p>
              <p className="text-xs text-emerald-600">Clientes creados</p>
            </div>
            {summary.clientsMatched > 0 && (
              <div className="rounded-lg bg-blue-50 p-3 text-center">
                <p className="text-2xl font-bold text-blue-700">{summary.clientsMatched}</p>
                <p className="text-xs text-blue-600">Clientes ya existentes</p>
              </div>
            )}
            <div className="rounded-lg bg-emerald-50 p-3 text-center">
              <p className="text-2xl font-bold text-emerald-700">{summary.locationsCreated}</p>
              <p className="text-xs text-emerald-600">Sedes creadas</p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3 text-center">
              <p className="text-2xl font-bold text-emerald-700">{summary.devicesCreated}</p>
              <p className="text-xs text-emerald-600">Dispositivos creados</p>
            </div>
          </div>

          {breakdown.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">Detalle por cliente</p>
              <div className="max-h-72 overflow-y-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cliente</TableHead>
                      <TableHead className="text-right">Sedes</TableHead>
                      <TableHead className="text-right">Dispositivos</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {breakdown.map((row, i) => (
                      <TableRow key={i}>
                        <TableCell className="flex items-center gap-2">
                          {!row.created ? (
                            <AlertTriangleIcon className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                          ) : row.matchedExisting ? (
                            <InfoIcon className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                          ) : (
                            <CheckCircle2Icon className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          )}
                          {row.client_name}
                          {row.matchedExisting && (
                            <Badge variant="secondary" className="text-[10px]">
                              ya existía
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">{row.locationsCreated}</TableCell>
                        <TableCell className="text-right">{row.devicesCreated}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {failures.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-amber-600">
                <AlertTriangleIcon className="h-4 w-4" />
                <p className="text-sm font-medium">{failures.length} fila(s) no se pudieron crear</p>
              </div>
              <div className="max-h-56 overflow-y-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Hoja</TableHead>
                      <TableHead>Fila</TableHead>
                      <TableHead>Motivo</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {failures.map((err, i) => (
                      <TableRow key={i}>
                        <TableCell>
                          <Badge variant="secondary">{err.sheet}</Badge>
                        </TableCell>
                        <TableCell>{err.row}</TableCell>
                        <TableCell className="text-sm">{err.message}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          <Button onClick={() => router.push("/dashboard/clients")}>Ir a Clientes</Button>
        </Card>
      )}
    </div>
  )
}
