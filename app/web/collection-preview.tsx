"use client"

import { useState, type KeyboardEvent } from "react"
import { ChartNoAxesCombined, CheckCircle2, ClipboardCheck, FileText, WalletCards } from "lucide-react"
import styles from "./web.module.css"

const steps = [
  {
    label: "Servicio",
    icon: ClipboardCheck,
    title: "Servicio validado",
    context: "Monitoreo en Bodega Centro",
    explanation: "La visita guarda el trabajo realizado y su certificado.",
    invoice: 0,
    payment: 0,
  },
  {
    label: "Factura",
    icon: FileText,
    title: "Factura asociada",
    context: "Factura N.º DEMO-001",
    explanation: "El folio de la factura queda vinculado a la visita.",
    invoice: 80_000,
    payment: 0,
  },
  {
    label: "Abono",
    icon: WalletCards,
    title: "Abono aplicado",
    context: "Factura N.º DEMO-001",
    explanation: "El pago parcial reduce el saldo de la factura asociada al servicio.",
    invoice: 80_000,
    payment: 50_000,
  },
]

const money = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
})

export function CollectionPreview() {
  const [active, setActive] = useState(2)
  const step = steps[active]
  const paidPercentage = step.invoice ? step.payment / step.invoice * 100 : 0

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const targets: Record<string, number | undefined> = {
      ArrowLeft: (index - 1 + steps.length) % steps.length,
      ArrowRight: (index + 1) % steps.length,
      Home: 0,
      End: steps.length - 1,
    }
    const target = targets[event.key]

    if (target === undefined) return
    event.preventDefault()
    setActive(target)
    event.currentTarget.parentElement?.querySelectorAll("button")[target]?.focus()
  }

  return (
    <section className={styles.preview} id="ejemplo" aria-labelledby="preview-heading">
      <div className={styles.previewHeading}>
        <div className={styles.previewLabel}>
          <ChartNoAxesCombined size={21} aria-hidden="true" />
          <div>
            <p>Bodega Centro</p>
            <h2 id="preview-heading">Seguimiento de cobranza</h2>
          </div>
        </div>
        <span>Datos de ejemplo</span>
      </div>
      <div className={styles.tabs} role="tablist" aria-label="Etapas del cobro">
        {steps.map(({ label, icon: Icon }, index) => (
          <button
            type="button"
            role="tab"
            aria-selected={index === active}
            aria-controls="collection-panel"
            id={`collection-tab-${index}`}
            tabIndex={index === active ? 0 : -1}
            key={label}
            onClick={() => setActive(index)}
            onKeyDown={event => handleTabKey(event, index)}
          >
            <Icon size={17} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <div className={styles.panel} id="collection-panel" role="tabpanel" aria-labelledby={`collection-tab-${active}`} tabIndex={0}>
        <div key={step.title} className={styles.stepDetails}>
          <div className={styles.detailTitle}>
            <div>
              <span>{step.context}</span>
              <h3>{step.title}</h3>
            </div>
            <CheckCircle2 size={23} aria-hidden="true" />
          </div>
          <p>{step.explanation}</p>
        </div>
        <dl className={styles.metrics}>
          <div><dt>Facturado</dt><dd>{step.invoice ? money.format(step.invoice) : "—"}</dd></div>
          <div><dt>Abonado</dt><dd>{step.invoice ? money.format(step.payment) : "—"}</dd></div>
          <div><dt>Por cobrar</dt><dd>{step.invoice ? money.format(step.invoice - step.payment) : "—"}</dd></div>
        </dl>
        <div className={styles.progressCaption}>
          <span>Avance del cobro</span>
          <span>{step.invoice ? `${paidPercentage.toLocaleString("es-CL")} % pagado` : "Aún sin factura"}</span>
        </div>
        <div
          className={styles.progress}
          role={step.invoice ? "progressbar" : undefined}
          aria-label={step.invoice ? "Proporción abonada" : undefined}
          aria-valuenow={step.invoice ? paidPercentage : undefined}
          aria-hidden={step.invoice ? undefined : true}
        >
          <div style={{ width: `${paidPercentage}%` }} />
        </div>
      </div>
    </section>
  )
}
