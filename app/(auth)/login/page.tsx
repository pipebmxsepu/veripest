"use client"

import type React from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  EyeIcon,
  EyeOffIcon,
  LoaderIcon,
  AlertCircleIcon,
  BugIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "lucide-react"
import Image from "next/image"
import { useState, useCallback, useEffect, use } from "react"
import { useAuthForm } from "@/hooks/use-auth-form"
import { useToast } from "@/components/ui/use-toast"

interface LoginPageProps {
  searchParams: Promise<{ message?: string }>
}

export default function LoginPage({ searchParams: searchParamsPromise }: LoginPageProps) {
  const searchParams = use(searchParamsPromise)
  const [showPassword, setShowPassword] = useState(false)
  const [logoError, setLogoError] = useState(false)
  const router = useRouter()
  const { toast } = useToast()

  const { formData, errors, isLoading, updateField, validateField, handleSubmit } = useAuthForm()

  // Mostrar toast de logout y limpiar URL
  useEffect(() => {
    if (searchParams?.message?.includes("cerrada")) {
      toast({
        title: "¡Hasta luego!",
        description: "Tu sesión ha sido cerrada correctamente",
        duration: 3000,
      })

      // Limpiar URL después de mostrar el toast
      setTimeout(() => {
        router.replace("/login")
      }, 100)
    }
  }, [searchParams, toast, router])

  const togglePasswordVisibility = useCallback(() => {
    setShowPassword((prev) => !prev)
  }, [])

  const onSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      await handleSubmit()
    },
    [handleSubmit],
  )

  const onFieldBlur = useCallback(
    (field: "email" | "password") => {
      validateField(field)
    },
    [validateField],
  )

  const handleLogoError = useCallback(() => {
    setLogoError(true)
  }, [])

  const handleContactAdmin = useCallback(() => {
    toast({
      title: "¿Problemas para acceder?",
      description: "Contacta al administrador de tu empresa para que verifique o restablezca tu acceso.",
      duration: 5000,
    })
  }, [toast])

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-0 lg:p-6 xl:p-10">
      {/* Tarjeta unica con borde grueso continuo envolviendo ambas mitades
          -- antes eran dos piezas flotantes separadas; la referencia usa
          un solo modulo con un borde compartido y una linea divisoria
          interna. */}
      <div className="relative flex h-screen w-full overflow-hidden bg-white lg:h-full lg:max-h-[760px] lg:max-w-5xl lg:rounded-[2.5rem] lg:border-[3px] lg:border-[#1b263b] lg:shadow-2xl lg:shadow-[#1b263b]/10">
        {/* Mitad izquierda -- formulario */}
        <div className="flex w-full flex-col items-center justify-center px-6 py-10 lg:w-1/2 lg:px-14">
          <div className="w-full max-w-sm">
            <div className="mb-7 flex justify-center lg:justify-start">
              {!logoError ? (
                <Image
                  src="/images/logo-icon.png"
                  alt="VeriPest"
                  width={44}
                  height={44}
                  className="h-11 w-11 rounded-xl object-contain"
                  onError={handleLogoError}
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2c3e50]">
                  <BugIcon className="h-5 w-5 text-white" />
                </div>
              )}
            </div>
            <LoginForm
              idSuffix="form"
              formData={formData}
              errors={errors}
              isLoading={isLoading}
              showPassword={showPassword}
              updateField={updateField}
              onFieldBlur={onFieldBlur}
              togglePasswordVisibility={togglePasswordVisibility}
              onSubmit={onSubmit}
              onContactAdmin={handleContactAdmin}
            />
          </div>
        </div>

        {/* Linea divisoria interna */}
        <div className="hidden lg:block w-[3px] bg-[#1b263b] flex-shrink-0" />

        {/* Mitad derecha -- el logo es el protagonista visual, a sangre
            completa dentro de su mitad, color solido sin degradados. */}
        <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-[#1b263b] items-center justify-center p-10 xl:p-12">
          <div className="absolute top-0 right-0 w-72 h-72 rounded-full bg-white/[0.03] blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-72 h-72 rounded-full bg-emerald-400/[0.06] blur-3xl pointer-events-none" />

          <div className="relative z-10 flex h-full w-full flex-col">
            {/* Pills superiores */}
            <div className="flex flex-wrap gap-2">
              <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90 ring-1 ring-white/10">
                <ShieldCheckIcon className="h-3.5 w-3.5 text-emerald-400" />
                Control de Plagas
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90 ring-1 ring-white/10">
                <SparklesIcon className="h-3.5 w-3.5 text-emerald-400" />
                Gestión Inteligente
              </span>
            </div>

            {/* Logo protagonista, centrado */}
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <div className="rounded-3xl bg-white p-7 shadow-xl">
                <Image
                  src="/images/logo-full.png"
                  alt="VeriPest - Control Inteligente"
                  width={280}
                  height={140}
                  className="w-56 h-auto object-contain"
                  priority
                />
              </div>
            </div>

            {/* Tarjeta translúcida inferior */}
            <div className="rounded-2xl bg-white/[0.08] backdrop-blur-sm ring-1 ring-white/10 p-5">
              <p className="text-white text-sm leading-relaxed">
                Finanzas, cobranza, inventario y automatización, además de la operación en terreno: todo en un solo
                lugar.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// Formulario compartido por el layout mobile y desktop -- antes estaba
// duplicado casi linea por linea en ambos: cualquier fix (validacion, copy,
// accesibilidad) habia que aplicarlo dos veces, con riesgo real de que se
// desincronizaran.
function LoginForm({
  idSuffix,
  formData,
  errors,
  isLoading,
  showPassword,
  updateField,
  onFieldBlur,
  togglePasswordVisibility,
  onSubmit,
  onContactAdmin,
}: {
  idSuffix: string
  formData: { email: string; password: string }
  errors: { email?: string; password?: string; general?: string }
  isLoading: boolean
  showPassword: boolean
  updateField: (field: "email" | "password", value: string) => void
  onFieldBlur: (field: "email" | "password") => void
  togglePasswordVisibility: () => void
  onSubmit: (e: React.FormEvent) => void
  onContactAdmin: () => void
}) {
  const emailId = `email-${idSuffix}`
  const passwordId = `password-${idSuffix}`

  return (
    <>
      <div className="space-y-1.5 mb-7">
        <h1 className="text-2xl font-bold text-gray-900">Iniciar Sesión</h1>
        <p className="text-gray-500 text-sm">Ingresa tus credenciales para acceder</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {errors.general && (
          <div
            className="flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700"
            role="alert"
            aria-live="polite"
          >
            <AlertCircleIcon className="h-4 w-4 text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium">{errors.general}</p>
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor={emailId} className="text-gray-700 text-sm font-medium">
            Correo Electrónico
          </Label>
          <Input
            id={emailId}
            type="email"
            value={formData.email}
            onChange={(e) => updateField("email", e.target.value)}
            onBlur={() => onFieldBlur("email")}
            placeholder="admin@veripest.cl"
            autoComplete="email"
            className={`h-12 bg-white border-gray-200 text-gray-900 placeholder:text-gray-400 rounded-full px-5 transition-colors ${
              errors.email
                ? "border-red-400 focus-visible:border-red-400 focus-visible:ring-red-400/20"
                : "focus-visible:border-[#2c3e50] focus-visible:ring-[#2c3e50]/10"
            }`}
            disabled={isLoading}
            required
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? `${emailId}-error` : undefined}
          />
          {errors.email && (
            <p id={`${emailId}-error`} className="text-red-600 text-xs mt-1" role="alert">
              {errors.email}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={passwordId} className="text-gray-700 text-sm font-medium">
            Contraseña
          </Label>
          <div className="relative">
            <Input
              id={passwordId}
              type={showPassword ? "text" : "password"}
              value={formData.password}
              onChange={(e) => updateField("password", e.target.value)}
              onBlur={() => onFieldBlur("password")}
              placeholder="••••••••"
              autoComplete="current-password"
              className={`h-12 bg-white border-gray-200 text-gray-900 placeholder:text-gray-400 rounded-full px-5 pr-12 transition-colors ${
                errors.password
                  ? "border-red-400 focus-visible:border-red-400 focus-visible:ring-red-400/20"
                  : "focus-visible:border-[#2c3e50] focus-visible:ring-[#2c3e50]/10"
              }`}
              disabled={isLoading}
              required
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? `${passwordId}-error` : undefined}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md"
              onClick={togglePasswordVisibility}
              disabled={isLoading}
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            >
              {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
            </Button>
          </div>
          {errors.password && (
            <p id={`${passwordId}-error`} className="text-red-600 text-xs mt-1" role="alert">
              {errors.password}
            </p>
          )}
        </div>

        <Button
          type="submit"
          className="w-full h-12 bg-[#2c3e50] text-white hover:bg-[#243342] disabled:opacity-50 font-medium rounded-full transition-all duration-200 focus-visible:ring-2 focus-visible:ring-[#2c3e50]/30 focus-visible:ring-offset-2"
          disabled={isLoading}
          aria-describedby={isLoading ? `loading-status-${idSuffix}` : undefined}
        >
          {isLoading ? (
            <>
              <LoaderIcon className="mr-2 h-5 w-5 animate-spin" />
              <span id={`loading-status-${idSuffix}`}>Verificando...</span>
            </>
          ) : (
            "Iniciar Sesión"
          )}
        </Button>
      </form>

      <div className="pt-6">
        <p className="text-sm text-gray-500">
          ¿Problemas para acceder?{" "}
          <button
            type="button"
            className="text-[#2c3e50] hover:text-[#1b263b] font-medium underline-offset-4 hover:underline focus:underline focus:outline-none"
            onClick={onContactAdmin}
          >
            Contacta al administrador
          </button>
        </p>
      </div>
    </>
  )
}
