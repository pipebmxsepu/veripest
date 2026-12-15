import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { ArrowDown, ArrowRight, ClipboardCheck, FileText, WalletCards } from "lucide-react"
import { CollectionPreview } from "./collection-preview"
import styles from "./web.module.css"

export const metadata: Metadata = {
  title: { absolute: "VeriPest | Finanzas y cobranza para empresas de control de plagas" },
  description: "Conecta tus servicios con las facturas, los abonos y el saldo por cobrar. Conoce la trazabilidad financiera de VeriPest.",
}

const demoEmail = "mailto:contacto.veripest@gmail.com?subject=Solicitud%20de%20demo%20VeriPest"

const workflows = [
  {
    icon: ClipboardCheck,
    title: "Parte del servicio validado",
    description: "Revisa qué trabajo se realizó, para qué cliente y en qué sede. El registro de la visita queda disponible junto con su certificado.",
  },
  {
    icon: FileText,
    title: "Vincula la factura",
    description: "Asocia el folio y el PDF de la factura al servicio. Puedes encontrar el respaldo de cada cobro desde la visita que lo originó.",
  },
  {
    icon: WalletCards,
    title: "Aplica abonos y revisa el saldo",
    description: "Consulta cuánto se facturó, qué pagos se aplicaron y cuánto queda por cobrar a cada cliente.",
  },
]

export default function CommercialPage() {
  return (
    <div className={styles.site}>
      <a href="#contenido" className={styles.skip}>Saltar al contenido</a>
      <header className={styles.header}>
        <div className={styles.wrap}>
          <Link href="/web" aria-label="VeriPest, inicio">
            <Image src="/images/veripest-wordmark-white.png" alt="VeriPest" width={128} height={48} priority />
          </Link>
          <nav aria-label="Navegación principal">
            <a className={styles.navLink} href="#cobranza">Cómo funciona</a>
            <Link href="/login" className={styles.signIn}>Ingresar</Link>
          </nav>
        </div>
      </header>

      <main id="contenido">
        <section className={styles.hero}>
          <div className={styles.wrap}>
            <div className={styles.pitch}>
              <p className={styles.eyebrow}>Finanzas para empresas de control de plagas</p>
              <h1>Rastrea cada cobro <span>desde el servicio.</span></h1>
              <p className={styles.lead}>Conecta tus visitas con sus facturas y abonos. Ve cuánto facturaste, qué pagos recibiste y cuánto queda por cobrar.</p>
              <div className={styles.actions}>
                <a className={styles.primary} href={demoEmail}>Solicitar una demo <ArrowRight aria-hidden="true" size={18} /></a>
                <a className={styles.secondary} href="#ejemplo">Ver un ejemplo <ArrowDown aria-hidden="true" size={16} /></a>
              </div>
            </div>
            <CollectionPreview />
          </div>
        </section>

        <section className={styles.workflow} id="cobranza" aria-labelledby="workflow-title">
          <div className={styles.wrap}>
            <h2 id="workflow-title">El respaldo de cada peso por cobrar.</h2>
            <ol>
              {workflows.map(({ icon: Icon, title, description }) => (
                <li key={title}>
                  <div className={styles.stepMarker}>
                    <Icon size={22} aria-hidden="true" />
                  </div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className={styles.contact} aria-labelledby="contact-title">
          <div className={styles.wrap}>
            <div>
              <h2 id="contact-title">Prueba el flujo completo en la demo.</h2>
              <p>Revisa una visita, su factura y cómo cambia el saldo al registrar un abono.</p>
            </div>
            <a className={styles.primary} href={demoEmail}>Solicitar una demo <ArrowRight aria-hidden="true" size={18} /></a>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.wrap}><strong>VeriPest</strong><a href="mailto:contacto.veripest@gmail.com">contacto.veripest@gmail.com</a></div>
      </footer>
    </div>
  )
}
