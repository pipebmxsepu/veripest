"use client"

import type React from "react"
import Link from "next/link"
import { useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { LoaderIcon, AlertCircleIcon, ArrowLeftIcon, MailCheckIcon } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      setError(null)

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setError("Ingresa un correo electrónico válido")
        return
      }

      setIsLoading(true)
      const supabase = createClient()

      // No se distingue si el correo existe o no en la respuesta -- Supabase
      // siempre responde exitoso para no revelar que correos estan
      // registrados (evita enumeracion de cuentas).
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      })

      setIsLoading(false)

      if (resetError) {
        setError("No se pudo enviar el correo. Inténtalo de nuevo en unos minutos.")
        return
      }

      setSent(true)
    },
    [email],
  )

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-[2rem] border-[3px] border-[#1b263b] bg-white p-10 shadow-2xl shadow-[#1b263b]/10">
        {sent ? (
          <div className="text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50">
              <MailCheckIcon className="h-7 w-7 text-emerald-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Revisa tu correo</h1>
            <p className="text-gray-500 text-base leading-relaxed">
              Si <span className="font-medium text-gray-700">{email}</span> tiene una cuenta en VeriPest, te
              enviamos un link para crear una nueva contraseña. Puede tardar unos minutos en llegar.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-[#2c3e50] hover:text-[#1b263b] font-medium underline-offset-4 hover:underline pt-2"
            >
              <ArrowLeftIcon className="h-4 w-4" />
              Volver a iniciar sesión
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-2 mb-7">
              <h1 className="text-3xl font-bold text-gray-900">Recuperar contraseña</h1>
              <p className="text-gray-500 text-base">
                Ingresa tu correo y te enviaremos un link para crear una nueva contraseña.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {error && (
                <div
                  className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700"
                  role="alert"
                  aria-live="polite"
                >
                  <AlertCircleIcon className="h-4 w-4 text-red-500 flex-shrink-0 mt-0.5" />
                  <p className="text-sm font-medium">{error}</p>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="forgot-email" className="text-gray-700 text-base font-medium">
                  Correo Electrónico
                </Label>
                <Input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@veripest.cl"
                  autoComplete="email"
                  className="h-14 text-base bg-white border-gray-200 text-gray-900 placeholder:text-gray-400 rounded-full px-6 focus-visible:border-[#2c3e50] focus-visible:ring-[#2c3e50]/10"
                  disabled={isLoading}
                  required
                  autoFocus
                />
              </div>

              <Button
                type="submit"
                className="w-full h-14 text-base bg-[#7ed957] text-[#1b263b] hover:bg-[#6bc746] disabled:opacity-50 font-semibold rounded-full transition-all duration-200"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <LoaderIcon className="mr-2 h-5 w-5 animate-spin" />
                    Enviando...
                  </>
                ) : (
                  "Enviar link de recuperación"
                )}
              </Button>
            </form>

            <div className="pt-6">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-base text-gray-500 hover:text-[#1b263b] font-medium"
              >
                <ArrowLeftIcon className="h-4 w-4" />
                Volver a iniciar sesión
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
