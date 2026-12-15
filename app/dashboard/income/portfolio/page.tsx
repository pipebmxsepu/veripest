import Link from "next/link"
import { Card } from "@/components/ui/card"
import { createClient } from "@/lib/supabase/server"

type ClientRow = { id: string; name: string; sites: number; zones: number; units: number; billed: number; native_billed: number; received: number; balance: number; direct_cost: number; material_cost: number }
type SiteRow = { id: string; client_name: string; name: string; square_meters: number | null; zones: number; units: number; billed: number; native_billed: number; applied: number; balance: number; direct_cost: number; material_cost: number }
type TechnicianRow = { id: string; name: string | null; direct_cost: number; material_cost: number }

type PaymentDetail = {
  id: string
  paid_on: string
  bank_reference: string | null
  amount: number
  client_name: string
  unapplied: number
  allocations: {
    document_id: string
    invoice_number: string | null
    document_type: string
    portfolio_currency: string
    portfolio_original_total: number
    portfolio_uf_rate: number | null
    portfolio_uf_date: string | null
    amount: number
    location_name: string | null
  }[]
}

type PortfolioReport = {
  billed: number
  native_billed: number
  received: number
  applied: number
  balance: number
  balance_without_site: number
  direct_cost: number
  material_cost: number
  payment_details: PaymentDetail[]
  cost_without_site: number
  cost_without_technician: number
  opening_paid_undated: number
  clients: ClientRow[]
  sites: SiteRow[]
  technicians: TechnicianRow[]
}

type PortfolioClose = {
  as_of: string
  closed_month: boolean
  verified_balance: number | null
  verified_documents: number
  opening_after_cutoff: number
  untraced_payments: number
}

const cutoffDate = new Intl.DateTimeFormat("es-CL", { dateStyle: "long", timeZone: "UTC" })

const clp = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" })
const metric = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 })

function ReportTable({ id, title, headings, rows }: { id?: string; title: string; headings: string[]; rows: { id: string; values: React.ReactNode[] }[] }) {
  return (
    <Card id={id} className="min-w-0 gap-3 p-3 sm:p-5">
      <h2 className="font-semibold">{title}</h2>
      {rows.length ? (
        <div className="overflow-x-auto rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" role="region" aria-label={title} tabIndex={0}>
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="text-muted-foreground">
              <tr>{headings.map((heading, i) => <th key={heading} scope="col" className={i === 0 ? "p-2" : "p-2 text-right"}>{heading}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map(({ id, values }) => (
                <tr key={id} className="border-t">
                  {values.map((value, i) => i === 0
                    ? <th key={i} scope="row" className="p-2 font-medium">{value}</th>
                    : <td key={i} className="p-2 text-right tabular-nums">{value}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="text-sm text-muted-foreground">Sin registros para este reporte.</p>}
    </Card>
  )
}

export default async function PortfolioReportPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const requested = (await searchParams).month
  const current = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Santiago", year: "numeric", month: "2-digit" }).format()
  const month = requested && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(requested) && requested <= current ? requested : current
  const supabase = await createClient()
  const period = { start_on: `${month}-01` }
  const [{ data, error }, closeResult] = await Promise.all([
    supabase.rpc("get_portfolio_month", period),
    supabase.rpc("get_portfolio_close", period),
  ])
  const report = data as PortfolioReport | null
  const close = closeResult.data as PortfolioClose | null

  return (
    <div className="min-w-0 space-y-5 p-3 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/dashboard/income" className="text-sm underline">Volver a Ingresos</Link>
          <h1 className="mt-2 text-xl font-bold sm:text-2xl">Cartera histórica</h1>
          <p className="text-sm text-muted-foreground">Consulta la facturación, los pagos importados y los costos directos registrados por mes.</p>
        </div>
        <Link className="text-sm underline" href="/dashboard/clients/import/portfolio">Importar cartera</Link>
      </div>
      {report && !error && (
        <nav aria-label="Secciones de la cartera" className="flex flex-wrap gap-2">
          <a href="#cierre" className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted">Cierre mensual</a>
          <a href="#saldo" className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted">Saldos</a>
          <a href="#pagos" className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted">Abonos aplicados</a>
          <a href="#costos-tecnicos" className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted">Costos por técnico</a>
        </nav>
      )}
      <form className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1 text-sm">
          <label htmlFor="report-month">Mes del reporte</label>
          <input className="rounded-md border bg-background p-2" id="report-month" type="month" name="month" max={current} defaultValue={month} required />
        </div>
        <button className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Consultar</button>
      </form>
      <Card id="cierre" className="gap-3 p-3 sm:p-5">
        <div>
          <h2 className="font-semibold">Cierre mensual de cartera importada</h2>
          <p className="text-sm text-muted-foreground">
            Reconstruye el saldo con documentos importados, abonos de apertura y pagos con fecha verificable.
          </p>
        </div>
        {closeResult.error || !close ? (
          <p role="alert" className="text-sm text-destructive">No se pudo cargar el cierre para este mes.</p>
        ) : (
          <>
            <div>
              <p className="text-sm text-muted-foreground">
                {close.closed_month ? "Saldo verificable al" : "Avance provisional al"}{" "}
                {cutoffDate.format(new Date(`${close.as_of}T00:00:00Z`))}
              </p>
              <p className="text-xl font-semibold tabular-nums">
                {close.verified_balance === null ? "Sin documentos verificables" : clp.format(close.verified_balance)}
              </p>
              <p className="text-sm text-muted-foreground">Documentos incluidos: {metric.format(close.verified_documents)}</p>
            </div>
            {close.opening_after_cutoff + close.untraced_payments > 0 && (
              <div className="rounded-md border p-3 text-sm">
                <p className="font-medium">Documentos pendientes de conciliar, excluidos del saldo</p>
                {close.opening_after_cutoff > 0 && <p>{metric.format(close.opening_after_cutoff)} con una apertura posterior al período o sin fecha verificable.</p>}
                {close.untraced_payments > 0 && <p>{metric.format(close.untraced_payments)} con abonos que exceden o difieren del historial registrado.</p>}
              </div>
            )}
          </>
        )}
      </Card>
      {error || !report ? <p role="alert" className="text-sm text-destructive">No se pudo cargar la cartera histórica.</p> : (
        <>
          <dl id="saldo" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Facturado histórico en el mes", report.billed], ["Facturado en VeriPest con fecha de emisión", report.native_billed], ["Recibido en el mes", report.received],
              ["Recibido sin aplicar", report.received - report.applied], ["Deuda vigente", report.balance],
              ["Costos directos importados", report.direct_cost], ["Consumo de materiales registrado", report.material_cost],
              ["Abonos de apertura sin fecha", report.opening_paid_undated],
            ].map(([label, amount]) => (
              <div key={label} className="rounded-lg border bg-card p-3">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="text-lg font-semibold tabular-nums">{clp.format(Number(amount))}</dd>
              </div>
            ))}
          </dl>
          <ReportTable title="Clientes por facturación" headings={["Cliente", "Sedes", "Zonas", "Unidades", "Facturado histórico", "Facturado en VeriPest", "Recibido", "Deuda vigente", "Costo importado", "Materiales"]}
            rows={report.clients.map((row) => ({ id: row.id, values: [
              <Link key={row.id} href={`/dashboard/clients/${row.id}`} className="underline">{row.name}</Link>,
              metric.format(row.sites), metric.format(row.zones), metric.format(row.units), clp.format(row.billed), clp.format(row.native_billed), clp.format(row.received), clp.format(row.balance), clp.format(row.direct_cost), clp.format(row.material_cost),
            ] }))} />
          <ReportTable title="Sedes" headings={["Sede", "m²", "Zonas", "Unidades", "Facturado histórico", "Facturado en VeriPest", "Aplicado", "Deuda vigente", "Costo importado", "Materiales"]}
            rows={report.sites.map((row) => ({ id: row.id, values: [
              `${row.client_name} · ${row.name}`, row.square_meters == null ? "—" : metric.format(row.square_meters),
              metric.format(row.zones), metric.format(row.units), clp.format(row.billed), clp.format(row.native_billed), clp.format(row.applied),
              clp.format(row.balance), clp.format(row.direct_cost), clp.format(row.material_cost),
            ] }))} />
          <ReportTable id="costos-tecnicos" title="Costos directos por técnico" headings={["Técnico", "Costo importado", "Materiales"]}
            rows={report.technicians.map((row) => ({ id: row.id, values: [row.name || "Sin nombre", clp.format(row.direct_cost), clp.format(row.material_cost)] }))} />
          <Card id="pagos" className="min-w-0 gap-3 p-3 sm:p-5">
            <h2 className="font-semibold">Distribución de pagos importados</h2>
            {report.payment_details.length > 0 && <p className="text-sm text-muted-foreground">Abre un pago para ver las facturas y los montos que cubrió.</p>}
            {report.payment_details.length === 0 && <p className="text-sm text-muted-foreground">Sin pagos importados en el mes.</p>}
            {report.payment_details.map((payment) => (
              <details key={payment.id} className="min-w-0 rounded-md border p-3 text-sm">
                <summary className="min-h-11 cursor-pointer break-words py-2 font-medium">
                  {payment.paid_on} · {payment.client_name} · {clp.format(payment.amount)}
                </summary>
                <div className="mt-3 space-y-2">
                  {payment.bank_reference && <p className="break-words text-muted-foreground">Referencia bancaria {payment.bank_reference}</p>}
                  <p>Saldo de este pago por aplicar <strong>{clp.format(payment.unapplied)}</strong></p>
                  <ul className="divide-y">
                    {payment.allocations.map((allocation) => (
                      <li key={allocation.document_id} className="flex flex-wrap justify-between gap-1 py-2">
                        <div className="min-w-0 break-words">
                          <p>{allocation.invoice_number ? `${allocation.document_type} ${allocation.invoice_number}` : "Saldo de apertura"}</p>
                          <p className="text-muted-foreground">{allocation.location_name || "Sin sede"}</p>
                          {allocation.portfolio_currency === "UF" && allocation.portfolio_uf_rate && (
                            <p className="text-muted-foreground">
                              {metric.format(allocation.portfolio_original_total)} UF · {metric.format(allocation.portfolio_uf_rate)} CLP/UF · {allocation.portfolio_uf_date}
                            </p>
                          )}
                        </div>
                        <strong>{clp.format(allocation.amount)}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            ))}
          </Card>
          <p className="text-sm text-muted-foreground">
            Deuda sin sede {clp.format(report.balance_without_site)} · Costos sin sede {clp.format(report.cost_without_site)} · Costos sin técnico {clp.format(report.cost_without_technician)}.
          </p>
        </>
      )}
    </div>
  )
}
