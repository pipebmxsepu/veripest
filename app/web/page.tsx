import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import {
  ArrowRight, ArrowUpRight, Building2, ChevronDown, ClipboardCheck, CirclePlay,
  FileCheck2, FileText, Mail, Paperclip, ReceiptText, Wallet,
} from "lucide-react"
import { CollectionPreview } from "./collection-preview"
import { CollectionVideo } from "./collection-video"
import { DemoRequestForm } from "./demo-request-form"
import styles from "./web.module.css"

export const metadata: Metadata = {
  title: { absolute: "VeriPest | Finanzas y cobranza para empresas de control de plagas" },
  description: "Consulta servicios pendientes de facturar, registra abonos y ve el saldo por cobrar de cada cliente y sede en VeriPest.",
}

const accounts = [
  { site: "Bodega Centro", invoice: "DEMO-001", state: "Abono parcial", balance: "$30.000", tone: "partial" },
  { site: "Planta Norte", invoice: "DEMO-002", state: "Pendiente", balance: "$125.000", tone: "pending" },
  { site: "Local Sur", invoice: "DEMO-003", state: "Pagada", balance: "$0", tone: "paid" },
]

const workflow = [
  { icon: ClipboardCheck, title: "Servicio validado", detail: "El técnico registra lo realizado en terreno y la administración revisa los datos de la visita." },
  { icon: FileCheck2, title: "Certificado emitido", detail: "Genera el PDF técnico para tu cliente con los datos del servicio." },
  { icon: ReceiptText, title: "Factura vinculada", detail: "Registra el folio y adjunta el PDF que emitiste en tu sistema de facturación." },
  { icon: Wallet, title: "Pago aplicado", detail: "Registra un abono parcial o distribuye un pago entre varias facturas del cliente." },
]

const questions = [
  { question: "¿Puedo seguir usando mi sistema de facturación?", answer: "Sí. Emite tus facturas donde lo haces hoy y agrega su folio y PDF en VeriPest. Puedes vincular la factura al servicio y hacer seguimiento del saldo desde la misma ficha." },
  { question: "¿Puedo enviar la factura después del certificado?", answer: "Sí. Desde el servicio puedes adjuntar y enviar la factura más tarde, incluso si ya enviaste el certificado. También puedes enviar ambos PDF juntos o por separado, con destinatarios distintos." },
  { question: "¿Puedo cambiar a quién le llega un recordatorio?", answer: "Sí. Antes de enviar un recordatorio de cobranza puedes revisar, editar o agregar destinatarios. El correo reúne las facturas pendientes y sus saldos." },
  { question: "¿Qué incluye la demo?", answer: "Usa datos de ejemplo para recorrer una visita, su certificado, la factura, un abono y el saldo pendiente. Así puedes revisar el flujo de trabajo desde terreno hasta cobranza." },
]

export default function CommercialPage() {
  return (
    <div className={styles.site}>
      <a href="#contenido" className={styles.skip}>Saltar al contenido</a>
      <header className={styles.header}>
        <div className={styles.wrap}>
          <Link href="/web" aria-label="VeriPest, inicio" className={styles.brand}>
            <Image src="/images/veripest-wordmark-white.png" alt="VeriPest" width={124} height={42} priority />
          </Link>
          <nav aria-label="Navegación principal">
            <a className={styles.navLink} href="#cobranza">Cobranza</a>
            <a className={styles.navLink} href="#flujo">Cómo funciona</a>
            <a className={styles.navLink} href="#preguntas">Preguntas</a>
          </nav>
          <div className={styles.headerActions}>
            <Link href="/login" className={styles.signIn}>Ingresar</Link>
            <a className={styles.headerDemo} href="#solicitar-demo">Solicitar demo <ArrowUpRight aria-hidden="true" size={15} /></a>
          </div>
        </div>
      </header>

      <main id="contenido">
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.wrap}>
            <div className={styles.pitch}>
              <p className={styles.eyebrow}>Para empresas de control de plagas</p>
              <h1 id="hero-title">Desde la visita realizada <span>hasta el saldo pendiente.</span></h1>
              <p className={styles.lead}>Encuentra la visita que respalda cada cobro, distribuye un pago entre varias facturas y revisa cuánto queda por cobrar por cliente o sede.</p>
              <div className={styles.actions}>
                <a className={styles.primary} href="#solicitar-demo">Solicitar una demo <ArrowRight aria-hidden="true" size={18} /></a>
                <a className={styles.secondary} href="#demostracion">Ver en 20 segundos <CirclePlay aria-hidden="true" size={17} /></a>
              </div>
            </div>
            <div id="demostracion" className={styles.heroVideo}><CollectionVideo /></div>
          </div>
        </section>

        <section className={styles.features} id="cobranza" aria-labelledby="features-title">
          <div className={styles.wrap}>
            <div className={styles.sectionIntro}>
              <p className={styles.eyebrow}>Facturación y cobranza</p>
              <h2 id="features-title">Encuentra el saldo y el servicio que lo originó.</h2>
              <p>Consulta lo pendiente por cliente o sede y ten a mano los documentos cuando te pidan el respaldo de un cobro.</p>
            </div>

            <div className={styles.featureGrid}>
              <article className={styles.portfolio}>
                <div className={styles.cardIntro}>
                  <div className={styles.featureIcon}><Building2 size={23} aria-hidden="true" /></div>
                  <h3>Revisa tu cartera por sede</h3>
                  <p>Distingue facturas pendientes, con abonos y pagadas.</p>
                </div>
                <div className={styles.ledger}>
                  <div className={styles.ledgerHead}>
                    <div><span>Saldo de ejemplo</span><strong>$155.000</strong></div>
                    <div className={styles.ledgerCount}>2 facturas con saldo</div>
                  </div>
                  <table>
                    <caption className={styles.srOnly}>Facturas de ejemplo por sede</caption>
                    <thead><tr><th scope="col">Sede y folio</th><th scope="col">Estado</th><th scope="col">Saldo</th></tr></thead>
                    <tbody>
                      {accounts.map(account => (
                        <tr key={account.invoice}>
                          <th scope="row">{account.site}<small>{account.invoice}</small></th>
                          <td><span className={styles.status} data-tone={account.tone}>{account.state}</span></td>
                          <td>{account.balance}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>

              <article className={styles.reminder}>
                <div className={styles.cardIntro}>
                  <div className={styles.featureIcon}><Mail size={23} aria-hidden="true" /></div>
                  <h3>Envía el detalle de la deuda</h3>
                  <p>Reúne los saldos en un correo y revisa a quién se lo envías.</p>
                </div>
                <div className={styles.mailPreview}>
                  <div className={styles.mailTo}><span>Para</span> pagos@example.com</div>
                  <p>Facturas pendientes · Bodega Centro</p>
                  <div className={styles.mailInvoice}><FileText size={17} aria-hidden="true" /><span>Factura DEMO-001</span><strong>$30.000</strong></div>
                </div>
              </article>
            </div>
            <div className={styles.tryPanel}>
              <div className={styles.sectionIntro}>
                <h2>Prueba cómo cambia el saldo.</h2>
                <p>Selecciona una etapa para seguir la misma visita del video y revisar sus montos.</p>
              </div>
              <CollectionPreview />
            </div>
          </div>
        </section>

        <section id="flujo" className={styles.workflow} aria-labelledby="workflow-title">
          <div className={styles.wrap}>
            <div className={styles.sectionIntro}>
              <p className={styles.eyebrow}>Trazabilidad</p>
              <h2 id="workflow-title">Sigue el trabajo desde terreno hasta el pago.</h2>
            </div>
            <ol className={styles.workflowSteps}>
              {workflow.map(({ icon: Icon, title, detail }) => (
                <li key={title}>
                  <div className={styles.stepIcon}><Icon size={24} aria-hidden="true" /></div>
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </li>
              ))}
            </ol>
            <div className={styles.documents}>
              <div className={styles.documentFiles} aria-hidden="true">
                <div><FileCheck2 size={20} /><span>Certificado</span><small>PDF</small></div>
                <div><ReceiptText size={20} /><span>Factura</span><small>PDF</small></div>
              </div>
              <div className={styles.documentCopy}>
                <h3><Paperclip size={19} aria-hidden="true" /> Cada documento a quien corresponda</h3>
                <p>Envía el certificado al contacto de la sede y la factura a administración, o incluye ambos PDF en un solo correo.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="preguntas" className={styles.faq} aria-labelledby="faq-title">
          <div className={styles.wrap}>
            <div className={styles.sectionIntro}>
              <h2 id="faq-title">Preguntas frecuentes</h2>
            </div>
            <div className={styles.questions}>
              {questions.map(({ question, answer }) => (
                <details key={question}>
                  <summary>{question}<ChevronDown size={20} aria-hidden="true" /></summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.contact} id="solicitar-demo" aria-labelledby="contact-title">
          <div className={styles.wrap}>
            <div>
              <h2 id="contact-title">Solicita una demo de VeriPest.</h2>
              <p>Te escribiremos para coordinar una demo y mostrarte el flujo desde la visita hasta el cobro.</p>
            </div>
            <DemoRequestForm />
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <Link href="/web" aria-label="VeriPest, inicio" className={styles.brand}>
            <Image src="/images/veripest-wordmark-white.png" alt="VeriPest" width={108} height={36} />
          </Link>
          <a href="mailto:contacto.veripest@gmail.com">contacto.veripest@gmail.com</a>
        </div>
      </footer>
    </div>
  )
}
