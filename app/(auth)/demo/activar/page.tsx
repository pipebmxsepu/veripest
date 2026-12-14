"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createClient } from "@/lib/supabase/client"

type DemoInvitation =
  | { tokenHash: string }
  | { accessToken: string; refreshToken: string }

export default function ActivateDemoPage() {
  const invitation = useRef<DemoInvitation | null>(null)
  const [email, setEmail] = useState("")
  const [ready, setReady] = useState(false)
  const [verifiedUserId, setVerifiedUserId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1))
    const tokenHash = fragment.get("token_hash")
    const accessToken = fragment.get("access_token")
    const refreshToken = fragment.get("refresh_token")

    if (tokenHash) {
      invitation.current = { tokenHash }
      setEmail(fragment.get("email") ?? "")
    } else if (fragment.get("type") === "invite" && accessToken && refreshToken) {
      invitation.current = { accessToken, refreshToken }
      window.history.replaceState(null, "", window.location.pathname)
    } else if (fragment.has("error")) {
      setError("La invitación venció o ya se usó. Solicita un enlace nuevo o inicia sesión.")
      window.history.replaceState(null, "", window.location.pathname)
    }

    setReady(true)
  }, [])

  async function activate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return

    const fields = new FormData(event.currentTarget)
    const password = String(fields.get("password") ?? "")
    const confirmation = String(fields.get("confirmation") ?? "")
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Usa al menos ocho caracteres, con una mayúscula, una minúscula y un número.")
      return
    }
    if (password !== confirmation) {
      setError("Las contraseñas no coinciden.")
      return
    }

    setSubmitting(true)
    setError("")
    const supabase = createClient()

    try {
      if (verifiedUserId) {
        const { data, error: sessionError } = await supabase.auth.getUser()
        if (sessionError || data.user?.id !== verifiedUserId) {
          setError("Tu sesión de activación terminó. Solicita un enlace nuevo a quien te invitó.")
          return
        }
      } else {
        const pending = invitation.current
        if (!pending) return
        const { data, error: verificationError } = "tokenHash" in pending
          ? await supabase.auth.verifyOtp({ type: "invite", token_hash: pending.tokenHash })
          : await supabase.auth.setSession({
            access_token: pending.accessToken,
            refresh_token: pending.refreshToken,
          })
        if (verificationError || !data.user) {
          setError("La invitación venció o ya se usó. Si ya creaste tu contraseña, inicia sesión. Si necesitas un enlace nuevo, contacta a quien te invitó.")
          return
        }
        setVerifiedUserId(data.user.id)
        setEmail(data.user.email ?? "")
        invitation.current = null
        window.history.replaceState(null, "", window.location.pathname)
      }

      const { error: passwordError } = await supabase.auth.updateUser({ password })
      if (passwordError) {
        setError("No pudimos guardar la contraseña. Prueba con otra para continuar.")
        return
      }

      window.location.replace("/dashboard")
    } catch {
      setError("No pudimos completar la activación. Revisa tu conexión y vuelve a intentarlo.")
    } finally {
      setSubmitting(false)
    }
  }

  const hasInvite = Boolean(invitation.current || verifiedUserId)
  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted px-4 py-8">
      <section className="w-full max-w-md space-y-5 rounded-2xl border bg-card p-5 text-card-foreground shadow-sm sm:p-7">
        <div className="inline-block rounded-lg bg-white px-2 py-1">
          <Image src="/images/veripest-horizontal.svg" alt="VeriPest" width={150} height={41} priority />
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium text-muted-foreground">Empresa de demostración</p>
          <h1 className="text-2xl font-semibold tracking-tight">Activa tu demo</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Crea tu contraseña para entrar a VeriPest y explorar con datos de ejemplo.
          </p>
        </div>
        {!ready ? (
          <p role="status" className="text-sm text-muted-foreground">Preparando tu invitación…</p>
        ) : !hasInvite ? (
          <div className="space-y-3">
            <p role="alert" className="text-sm">{error || "Abre el enlace que recibiste por correo para activar tu cuenta."}</p>
            <Link href="/login" className="text-sm font-medium underline">Ir a inicio de sesión</Link>
          </div>
        ) : (
          <form onSubmit={activate} className="space-y-4">
            {email && (
              <div className="space-y-2">
                <Label htmlFor="invite-email">Correo de acceso</Label>
                <Input id="invite-email" type="email" value={email} autoComplete="username" readOnly />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="password">Nueva contraseña</Label>
              <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
              <p className="text-xs text-muted-foreground">Mínimo ocho caracteres, con una mayúscula, una minúscula y un número.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmation">Confirmar contraseña</Label>
              <Input id="confirmation" name="confirmation" type="password" autoComplete="new-password" minLength={8} required />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button disabled={submitting} type="submit" className="min-h-11 w-full">
              {submitting ? "Activando…" : "Activar y entrar"}
            </Button>
            <Link href="/login" className="block text-center text-sm text-muted-foreground underline">Ya tengo contraseña</Link>
          </form>
        )}
      </section>
    </main>
  )
}
