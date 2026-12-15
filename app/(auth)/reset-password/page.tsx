"use client"

import type React from "react"
import { useRouter } from "next/navigation"
import { useState, useCallback, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { EyeIcon, EyeOffIcon, LoaderIcon, AlertCircleIcon, CheckCircle2Icon } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

export default function ResetPasswordPage() {
  const router = useRouter()
  const [hasSession, setHasSession] = useState<boolean | null>(null)
  const [recoveryToken, setRecoveryToken] = useState<string | null>(null)
  const recoveryInitialized = useRef(false)
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (recoveryInitialized.current) return
    recoveryInitialized.current = true
    const fragment = new URLSearchParams(window.location.hash.slice(1))
    const token = fragment.get("token_hash")
    if (token && fragment.get("type") === "recovery") {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search)
      setRecoveryToken(token)
      return
    }
    if (new URLSearchParams(window.location.search).has("recovery_error")) {
      setHasSession(false)
      return
    }

    async function checkSession() {
      try {
        const { data } = await createClient().auth.getUser()
        setHasSession(!!data.user)
      } catch {
        setHasSession(false)
      }
    }
    void checkSession()
  }, [])

  async function confirmRecovery() {
    if (!recoveryToken || isLoading) return
    setError(null)
    setIsLoading(true)
    try {
      const { data, error } = await createClient().auth.verifyOtp({ type: "recovery", token_hash: recoveryToken })
      if (error || !data.session) {
        setRecoveryToken(null)
        setHasSession(false)
        return
      }
      setRecoveryToken(null)
      setHasSession(true)
    } catch {
      setError("No se pudo comprobar el enlace. Inténtalo de nuevo.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      setError(null)

      // Debe coincidir con la politica real configurada en Supabase (Auth >
      // Email > Password requirements: mayuscula, minuscula y digito) --
      // antes solo se validaba el largo aca, asi que una contraseña de 6
      // caracteres sin numero pasaba la validacion del formulario pero
      // Supabase la rechazaba igual con un error generico (422).
      if (password.length < 8) {
        setError("La contraseña debe tener al menos 8 caracteres")
        return
      }
      if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
        setError("La contraseña debe incluir al menos una mayúscula, una minúscula y un número")
        return
      }
      if (password !== confirmPassword) {
        setError("Las contraseñas no coinciden")
        return
      }

      setIsLoading(true)
      const supabase = createClient()
      const { error: updateError } = await supabase.auth.updateUser({ password })
      setIsLoading(false)

      if (updateError) {
        setError(updateError.message || "No se pudo actualizar la contraseña. Solicita un nuevo link e inténtalo de nuevo.")
        return
      }

      // Se cierra la sesion de recuperacion para que el usuario entre con
      // su contraseña nueva desde cero, no quede logueado por el link.
      await supabase.auth.signOut()
      setDone(true)
      setTimeout(() => router.push("/login?message=Contraseña actualizada, inicia sesión"), 2500)
    },
    [password, confirmPassword, router],
  )

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-[2rem] border-[3px] border-[#1b263b] bg-white p-10 shadow-2xl shadow-[#1b263b]/10">
        {recoveryToken ? (
          <div className="space-y-5">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Recupera tu cuenta</h1>
              <p className="mt-2 text-gray-500">Confirma que quieres usar este enlace para crear una nueva contraseña.</p>
            </div>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <Button
              type="button"
              onClick={confirmRecovery}
              disabled={isLoading}
              className="h-12 w-full rounded-full bg-[#7ed957] font-semibold text-[#1b263b] hover:bg-[#6bc746]"
            >
              {isLoading ? "Comprobando…" : "Continuar para crear una contraseña"}
            </Button>
          </div>
        ) : hasSession === null ? (
          <div className="flex justify-center py-8">
            <LoaderIcon className="h-6 w-6 animate-spin text-gray-400" />
          </div>
        ) : !hasSession ? (
          <div className="text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
              <AlertCircleIcon className="h-7 w-7 text-red-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Link vencido</h1>
            <p className="text-gray-500 text-base">
              Este link de recuperación ya no es válido. Solicita uno nuevo para continuar.
            </p>
            <Button
              onClick={() => router.push("/forgot-password")}
              className="w-full h-12 bg-[#7ed957] text-[#1b263b] hover:bg-[#6bc746] font-semibold rounded-full"
            >
              Solicitar nuevo link
            </Button>
          </div>
        ) : done ? (
          <div className="text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50">
              <CheckCircle2Icon className="h-7 w-7 text-emerald-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Contraseña actualizada</h1>
            <p className="text-gray-500 text-base">Ya puedes iniciar sesión con tu nueva contraseña.</p>
          </div>
        ) : (
          <>
            <div className="space-y-2 mb-7">
              <h1 className="text-3xl font-bold text-gray-900">Crea tu nueva contraseña</h1>
              <p className="text-gray-500 text-base">Elige una contraseña segura para tu cuenta VeriPest.</p>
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
                <Label htmlFor="new-password" className="text-gray-700 text-base font-medium">
                  Nueva contraseña
                </Label>
                <div className="relative">
                  <Input
                    id="new-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    autoComplete="new-password"
                    className="h-14 text-base bg-white border-gray-200 text-gray-900 placeholder:text-gray-400 rounded-full px-6 pr-14 focus-visible:border-[#2c3e50] focus-visible:ring-[#2c3e50]/10"
                    disabled={isLoading}
                    required
                    autoFocus
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md"
                    onClick={() => setShowPassword((v) => !v)}
                    disabled={isLoading}
                    aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  >
                    {showPassword ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                  </Button>
                </div>
                <p className="text-xs text-gray-400">
                  Mínimo 8 caracteres, con al menos una mayúscula, una minúscula y un número.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirm-password" className="text-gray-700 text-base font-medium">
                  Confirmar contraseña
                </Label>
                <Input
                  id="confirm-password"
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite la contraseña"
                  autoComplete="new-password"
                  className="h-14 text-base bg-white border-gray-200 text-gray-900 placeholder:text-gray-400 rounded-full px-6 focus-visible:border-[#2c3e50] focus-visible:ring-[#2c3e50]/10"
                  disabled={isLoading}
                  required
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
                    Guardando...
                  </>
                ) : (
                  "Guardar nueva contraseña"
                )}
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
