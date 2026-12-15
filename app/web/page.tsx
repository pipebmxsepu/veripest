import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, ClipboardCheck, FileCheck2, Wallet } from "lucide-react"
import styles from "./web.module.css"

export const metadata: Metadata = {
  title: { absolute: "VeriPest | Software para empresas de control de plagas" },
  description: "Gestiona servicios en terreno, certificados y cobranza desde VeriPest. Solicita una demo para tu empresa de control de plagas.",
}

const demoEmail = "mailto:contacto.veripest@gmail.com?subject=Solicitud%20de%20demo%20VeriPest"

const features = [
  {
    icon: ClipboardCheck,
    title: "Servicios en terreno",
    description: "Agenda por sede y registra el trabajo del técnico, sus observaciones y la evidencia de cada visita.",
  },
  {
    icon: FileCheck2,
    title: "Certificados y seguimiento",
    description: "Revisa el servicio y prepara el certificado con la identidad de tu empresa. Agrega el anexo de monitoreo cuando corresponda.",
  },
  {
    icon: Wallet,
    title: "Facturas y cobranza",
    description: "Asocia facturas a las visitas, registra abonos y consulta cuánto queda por cobrar a cada cliente.",
  },
]

export default function CommercialPage() {
  return (
    <div className={styles.site}>
      <header className={styles.header}>
        <div className={styles.wrap}>
          <Link href="/web" aria-label="VeriPest, inicio">
            <Image src="/images/veripest-wordmark-navy.png" alt="VeriPest" width={139} height={52} priority />
          </Link>
          <nav aria-label="Navegación principal">
            <a className={styles.platformLink} href="#plataforma">Plataforma</a>
            <Link href="/login" className={styles.signIn}>Ingresar</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className={styles.hero}>
          <div className={styles.wrap}>
            <div className={styles.pitch}>
              <p className={styles.eyebrow}>Software para empresas de control de plagas</p>
              <h1>Del trabajo en terreno a la cobranza.</h1>
              <p className={styles.lead}>Organiza tus visitas, emite certificados y sigue los pagos de tus clientes desde VeriPest.</p>
              <a className={styles.primary} href={demoEmail}>Solicitar una demo <ArrowRight aria-hidden="true" size={19} /></a>
            </div>

            <figure className={styles.serviceCard}>
              <figcaption>Ejemplo de seguimiento de un servicio</figcaption>
              <div className={styles.serviceHeading}>
                <div>
                  <span>Servicio de monitoreo</span>
                  <strong>Bodega Centro</strong>
                </div>
                <span className={styles.status}>Facturado</span>
              </div>
              <dl className={styles.serviceData}>
                <div><dt>Registro de la visita</dt><dd>Validado</dd></div>
                <div><dt>Certificado</dt><dd>Emitido</dd></div>
                <div><dt>Factura</dt><dd>Con abono</dd></div>
              </dl>
              <div className={styles.balance}>
                <span>Saldo pendiente</span>
                <strong>$30.000</strong>
              </div>
            </figure>
          </div>
        </section>

        <section className={styles.features} id="plataforma" aria-labelledby="platform-title">
          <div className={styles.wrap}>
            <h2 id="platform-title">Lo que puedes gestionar en VeriPest</h2>
            <ul>
              {features.map(({ icon: Icon, title, description }) => (
                <li key={title}>
                  <Icon size={25} aria-hidden="true" />
                  <h3>{title}</h3>
                  <p>{description}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={styles.contact} aria-labelledby="contact-title">
          <div className={styles.wrap}>
            <div><h2 id="contact-title">Conoce VeriPest con una demo</h2><p>Escríbenos para solicitar acceso con datos de ejemplo.</p></div>
            <a className={styles.primary} href={demoEmail}>Solicitar una demo <ArrowRight aria-hidden="true" size={19} /></a>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.wrap}><strong>VeriPest</strong><a href="mailto:contacto.veripest@gmail.com">contacto.veripest@gmail.com</a></div>
      </footer>
    </div>
  )
}
