"use client"

import { useState, type FormEvent } from "react"
import { Download, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createPortfolioTemplate, processPortfolioWorkbook, type PortfolioImportResult } from "@/actions/portfolio-import"
import { portfolioSheets, type PortfolioSheet } from "@/lib/portfolio-import"

const clp = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" })

export function PortfolioForm() {
  const [input, setInput] = useState<FormData | null>(null)
  const [report, setReport] = useState<PortfolioImportResult | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  function reset() {
    setInput(null)
    setReport(null)
    setErrors([])
    setDone(false)
  }

  async function download() {
    try {
      const encoded = await createPortfolioTemplate()
      const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0))
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }))
      const link = document.createElement("a")
      link.href = url
      link.download = "veripest-migracion-historica.xlsx"
      link.click()
      URL.revokeObjectURL(url)
    } catch {
      setErrors(["No se pudo descargar la plantilla."])
    }
  }

  async function submit(data: FormData, confirm: boolean) {
    setBusy(true)
    setErrors([])
    try {
      const response = await processPortfolioWorkbook(data, confirm)
      setErrors(response.errors ?? [])
      setReport(response.result ?? null)
      setInput(response.result && !confirm ? data : null)
      setDone(Boolean(response.result && confirm))
    } catch {
      setErrors(["No se pudo comprobar el resultado. Vuelve a validar el mismo archivo para consultar sus códigos."])
      setInput(null)
      setReport(null)
    } finally {
      setBusy(false)
    }
  }

  async function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await submit(new FormData(event.currentTarget), false)
  }

  return (
    <Card className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Cargar un Excel histórico</h2>
          <p className="text-sm text-muted-foreground">Valida el lote y confirma cuando coincidan los saldos de tu origen.</p>
        </div>
        <Button variant="outline" onClick={download}><Download aria-hidden="true" className="size-4" /> Plantilla Excel</Button>
      </div>

      <form onSubmit={validate} onChange={reset} className="space-y-4">
        <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="portfolio-source">Código de origen</Label>
            <Input id="portfolio-source" name="source" required maxLength={80} placeholder="sistema-anterior" />
            <p className="text-xs text-muted-foreground">Usa el mismo código para los siguientes lotes del mismo origen.</p>
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="portfolio-cutoff">Fecha de corte</Label>
            <Input id="portfolio-cutoff" name="cutoff" required type="date" className="min-w-0" />
          </div>
          <div className="min-w-0 space-y-2 sm:col-span-2">
            <Label htmlFor="portfolio-file">Archivo Excel</Label>
            <Input id="portfolio-file" name="file" type="file" accept=".xlsx" required />
          </div>
        </fieldset>
        <Button type="submit" variant="outline" disabled={busy}>
          {busy && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          Validar lote
        </Button>
      </form>

      {errors.length > 0 && (
        <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm">
          <p className="font-medium">Revisa el archivo antes de confirmar</p>
          <ul className="mt-2 list-inside list-disc space-y-1 break-words">{errors.map((error, i) => <li key={i}>{error}</li>)}</ul>
        </div>
      )}

      {report && (
        <section aria-live="polite" className="space-y-4 border-t pt-4">
          <h3 className="font-semibold">{done ? "Lote importado" : "Lote validado"}</h3>
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            {(Object.keys(portfolioSheets) as PortfolioSheet[]).map((key) => {
              const added = report.new_codes[key] ?? 0
              const existing = report.reused_codes[key] ?? 0
              return added || existing ? <p key={key}>{portfolioSheets[key].name} · {added} nuevos, {existing} ya cargados</p> : null
            })}
          </div>
          <dl className="grid gap-3 rounded-md bg-muted/60 p-3 text-sm sm:grid-cols-2">
            <div><dt>Total documentos del origen</dt><dd className="font-semibold">{clp.format(report.document_total)}</dd></div>
            <div><dt>Abonos registrados en documentos</dt><dd className="font-semibold">{clp.format(report.amount_paid)}</dd></div>
            <div><dt>Saldo de los documentos</dt><dd className="font-semibold">{clp.format(report.balance)}</dd></div>
            <div><dt>Pagos históricos sin aplicar</dt><dd className="font-semibold">{clp.format(report.unapplied_receipts)}</dd></div>
          </dl>
          {input && <Button type="button" disabled={busy} onClick={() => submit(input, true)}>Confirmar importación</Button>}
          {done && <p className="text-sm text-muted-foreground">Los documentos pendientes ya aparecen en la cobranza de cada cliente.</p>}
        </section>
      )}
    </Card>
  )
}
