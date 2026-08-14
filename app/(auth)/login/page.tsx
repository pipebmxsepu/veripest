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
  CheckIcon,
  WalletIcon,
  ReceiptIcon,
  BarChart3Icon,
  BoxesIcon,
  ZapIcon,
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
    <div className="min-h-screen flex overflow-hidden">
      {/* Lado izquierdo - Branding - Solo desktop */}
      <div className="hidden lg:flex flex-1 relative overflow-hidden bg-gradient-to-br from-white via-white to-slate-50">
        <div className="absolute inset-0 opacity-[0.05]">
          <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_1px_1px,#1b263b_1px,transparent_0)] bg-[length:28px_28px]" />
        </div>
        <div className="absolute top-0 -left-24 w-[420px] h-[420px] rounded-full bg-[#2c3e50]/[0.07] blur-3xl" />
        <div className="absolute bottom-0 -right-24 w-[420px] h-[420px] rounded-full bg-emerald-400/[0.12] blur-3xl" />

        <div className="flex flex-col items-center justify-center w-full h-full p-5 xl:p-8">
          <div className="relative z-10 text-center max-w-md w-full">
            {/* Logo protagonista */}
            <div className="relative inline-block mb-5">
              <div className="absolute -inset-6 rounded-full bg-gradient-to-br from-[#2c3e50]/10 via-emerald-400/10 to-transparent blur-2xl" />
              <div className="relative bg-white rounded-2xl shadow-2xl shadow-[#2c3e50]/10 ring-1 ring-black/[0.04] p-4">
                <Image
                  src="/images/logo-full.png"
                  alt="VeriPest - Control Inteligente"
                  width={260}
                  height={130}
                  className="w-48 h-auto mx-auto object-contain"
                  priority
                />
              </div>
            </div>

            <div className="mb-5">
              <h2 className="text-xl xl:text-2xl font-bold text-gray-900 leading-tight mb-1.5">
                Bienvenido a{" "}
                <span className="text-[#2c3e50]">
                  Veri<span className="text-emerald-500">Pest</span>
                </span>
              </h2>
              <p className="text-gray-600 text-xs xl:text-sm leading-relaxed max-w-sm mx-auto">
                El software todo-en-uno para empresas de control de plagas: operación, finanzas y datos en un solo
                lugar.
              </p>
            </div>

            {/* Grilla de capacidades -- reemplaza el flujo lineal de una sola
                tarea (visita a terreno) por un vistazo compacto a todo lo que
                cubre el producto, sin forzar scroll en el panel. */}
            <div className="grid grid-cols-2 gap-2 text-left">
              {[
                { icon: WalletIcon, title: "Finanzas", desc: "Ingresos y gastos al día" },
                { icon: ReceiptIcon, title: "Cobranza", desc: "Alertas de pagos pendientes" },
                { icon: BarChart3Icon, title: "Analítica", desc: "Métricas del negocio en vivo" },
                { icon: BoxesIcon, title: "Inventario", desc: "Stock en tiempo real" },
              ].map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-2 rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-[#2c3e50]/[0.06]"
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#2c3e50]/[0.06]">
                    <item.icon className="h-3.5 w-3.5 text-[#2c3e50]" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-800">{item.title}</p>
                    <p className="text-[10.5px] text-gray-500 leading-snug mt-0.5">{item.desc}</p>
                  </div>
                </div>
              ))}
              <div className="col-span-2 flex items-center gap-2 rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-[#2c3e50]/[0.06]">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10">
                  <ZapIcon className="h-3.5 w-3.5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-gray-800">Automatización</p>
                  <p className="text-[10.5px] text-gray-500 leading-snug mt-0.5">
                    Reportes, recordatorios y certificados sin trabajo manual
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Lado derecho - Formulario */}
      <div className="flex-1 flex flex-col lg:items-center lg:justify-center relative overflow-hidden bg-gradient-to-br from-[#141b28] via-[#1b263b] to-[#2c3e50]">
        <div className="hidden lg:block absolute top-[15%] right-0 w-[420px] h-[420px] rounded-full bg-emerald-400/[0.08] blur-3xl pointer-events-none" />
        <div className="hidden lg:block absolute bottom-0 left-0 w-[380px] h-[380px] rounded-full bg-white/[0.04] blur-3xl pointer-events-none" />

        {/* MÓVIL */}
        <div className="lg:hidden h-screen flex flex-col bg-white">
          <div className="h-[35vh] bg-gradient-to-br from-white via-white to-slate-50 flex items-center justify-center px-4 flex-shrink-0 relative overflow-hidden">
            <div className="absolute top-0 -left-16 w-56 h-56 rounded-full bg-[#2c3e50]/[0.06] blur-3xl" />
            <div className="absolute bottom-0 -right-16 w-56 h-56 rounded-full bg-emerald-400/[0.12] blur-3xl" />
            <div className="text-center w-full relative z-10">
              {!logoError ? (
                <div className="inline-block bg-white rounded-3xl shadow-xl shadow-[#2c3e50]/10 ring-1 ring-black/[0.04] p-5">
                  <Image
                    src="/images/logo-full.png"
                    alt="VeriPest"
                    width={400}
                    height={200}
                    className="h-auto mx-auto object-contain"
                    priority
                    style={{ maxWidth: "60vw", height: "auto" }}
                    onError={handleLogoError}
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center space-y-4">
                  <div className="w-32 h-32 bg-gradient-to-br from-[#2c3e50] to-blue-600 rounded-3xl flex items-center justify-center shadow-xl">
                    <BugIcon className="h-16 w-16 text-white" />
                  </div>
                  <div className="text-center">
                    <h1 className="text-4xl font-bold text-[#2c3e50] mb-2">VeriPest</h1>
                    <p className="text-lg text-gray-600">Control Inteligente</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 bg-gradient-to-br from-[#141b28] via-[#1b263b] to-[#2c3e50] relative">
            <div className="rounded-t-3xl shadow-lg shadow-[#2c3e50]/30 h-full flex items-center justify-center py-8 px-6 relative -mt-6 before:absolute before:top-0 before:left-1/2 before:-translate-x-1/2 before:h-1 before:w-12 before:rounded-full before:bg-emerald-400/40">
              <div className="w-full max-w-sm">
                <LoginForm
                  idSuffix="mobile"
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
          </div>
        </div>

        {/* DESKTOP */}
        <div className="hidden lg:block relative z-10 p-4 sm:p-6 lg:p-8">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-8 shadow-2xl shadow-black/20">
            <LoginForm
              idSuffix="desktop"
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
      <div className="space-y-2 mb-8 text-center lg:text-left">
        <div className="mx-auto lg:mx-0 mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400/10 ring-1 ring-emerald-400/20">
          <CheckIcon className="h-4 w-4 text-emerald-400" strokeWidth={3} />
        </div>
        <h1 className="text-2xl font-semibold text-white">Iniciar Sesión</h1>
        <p className="text-gray-300 text-sm">Ingresa tus credenciales para acceder</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-6" noValidate>
        {errors.general && (
          <div
            className="flex items-start gap-3 p-3 bg-red-900/20 border border-red-700 rounded-lg text-red-200"
            role="alert"
            aria-live="polite"
          >
            <AlertCircleIcon className="h-4 w-4 text-red-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium">{errors.general}</p>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor={emailId} className="text-gray-200 text-sm font-medium">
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
            className={`h-12 bg-white/10 border-white/20 text-white placeholder:text-gray-400 rounded-lg transition-colors ${
              errors.email
                ? "border-red-400 focus:border-red-400 focus:ring-red-400/20"
                : "focus:border-white/40 focus:ring-white/20"
            }`}
            disabled={isLoading}
            required
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? `${emailId}-error` : undefined}
          />
          {errors.email && (
            <p id={`${emailId}-error`} className="text-red-300 text-xs mt-1" role="alert">
              {errors.email}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor={passwordId} className="text-gray-200 text-sm font-medium">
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
              className={`h-12 bg-white/10 border-white/20 text-white placeholder:text-gray-400 rounded-lg pr-12 transition-colors ${
                errors.password
                  ? "border-red-400 focus:border-red-400 focus:ring-red-400/20"
                  : "focus:border-white/40 focus:ring-white/20"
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
              className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 text-gray-300 hover:text-white hover:bg-white/10 rounded-md"
              onClick={togglePasswordVisibility}
              disabled={isLoading}
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            >
              {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
            </Button>
          </div>
          {errors.password && (
            <p id={`${passwordId}-error`} className="text-red-300 text-xs mt-1" role="alert">
              {errors.password}
            </p>
          )}
        </div>

        <Button
          type="submit"
          className="w-full h-12 bg-white text-[#2c3e50] hover:bg-gray-100 disabled:bg-white/50 disabled:text-[#2c3e50]/50 font-medium rounded-lg transition-all duration-200 focus:ring-2 focus:ring-white/50 focus:ring-offset-2 focus:ring-offset-[#2c3e50]"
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

      <div className="text-center lg:text-left pt-6">
        <p className="text-sm text-gray-300">
          ¿Problemas para acceder?{" "}
          <button
            type="button"
            className="text-white hover:text-gray-200 font-medium underline-offset-4 hover:underline focus:underline focus:outline-none"
            onClick={onContactAdmin}
          >
            Contacta al administrador
          </button>
        </p>
      </div>
    </>
  )
}
