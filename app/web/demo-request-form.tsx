"use client"

import { useActionState, useState } from "react"
import { ArrowRight, CircleCheck } from "lucide-react"
import { submitDemoRequest } from "./demo-request-action"
import styles from "./web.module.css"

export function DemoRequestForm() {
  const [state, action, pending] = useActionState(submitDemoRequest, { status: "idle", message: "" })

  const [fields, setFields] = useState({ name: "", company: "", email: "" })

  function submit(formData: FormData) {
    const params = new URLSearchParams(window.location.search)
    for (const key of ["utm_source", "utm_medium", "utm_campaign"]) {
      const value = params.get(key)
      if (value) formData.set(key, value.slice(0, 100))
    }
    action(formData)
  }

  return (
    <div className={styles.formCard}>
      {state.status === "success" ? (
        <div className={styles.formSuccess} role="status">
          <CircleCheck size={26} aria-hidden="true" />
          <div><strong>Solicitud recibida</strong><p>{state.message}</p></div>
        </div>
      ) : (
        <form action={submit}>
          <div className={styles.formFields}>
            <label>Nombre<input name="name" value={fields.name} onChange={event => setFields({ ...fields, name: event.target.value })} autoComplete="name" required minLength={2} maxLength={100} /></label>
            <label>Empresa<input name="company" value={fields.company} onChange={event => setFields({ ...fields, company: event.target.value })} autoComplete="organization" required minLength={2} maxLength={120} /></label>
            <label className={styles.formEmail}>Correo<input name="email" value={fields.email} onChange={event => setFields({ ...fields, email: event.target.value })} type="email" autoComplete="email" required maxLength={254} /></label>
          </div>
          <div className={styles.srOnly} aria-hidden="true">
            <label>Sitio web<input name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>
          <p className={styles.formNote}>Usaremos estos datos para coordinar tu demo.</p>
          {state.status === "error" && <p className={styles.formError} role="alert">
            {state.message} <a href="mailto:contacto.veripest@gmail.com">contacto.veripest@gmail.com</a>
          </p>}
          <button className={styles.primary} disabled={pending}>
            {pending ? "Enviando solicitud…" : "Solicitar una demo"} <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
      )}
    </div>
  )
}
