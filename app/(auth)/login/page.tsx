"use client"

import type React from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { EyeIcon, EyeOffIcon, LoaderIcon, AlertCircleIcon } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useState, useCallback, useEffect, use } from "react"
import { useAuthForm } from "@/hooks/use-auth-form"
import { useToast } from "@/components/ui/use-toast"

interface LoginPageProps {
  searchParams: Promise<{ message?: string }>
}

export default function LoginPage({ searchParams: searchParamsPromise }: LoginPageProps) {
  const searchParams = use(searchParamsPromise)
  const [showPassword, setShowPassword] = useState(false)
  const router = useRouter()
  const { toast } = useToast()

  const { formData, errors, isLoading, updateField, validateField, handleSubmit } = useAuthForm()

  // Mostrar toast segun el mensaje que traiga la URL (logout, cambio de
  // contraseña exitoso, link de recuperacion vencido, etc.) y limpiar la URL.
  useEffect(() => {
    const message = searchParams?.message
    if (!message) return

    if (message.includes("cerrada")) {
      toast({ title: "¡Hasta luego!", description: "Tu sesión ha sido cerrada correctamente", duration: 3000 })
    } else if (message.includes("inválido") || message.includes("expirado")) {
      toast({ title: "Link no válido", description: message, variant: "destructive", duration: 5000 })
    } else {
      toast({ title: "Listo", description: message, duration: 4000 })
    }

    // Limpiar URL después de mostrar el toast
    setTimeout(() => {
      router.replace("/login")
    }, 100)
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
        {/* Mitad izquierda -- formulario. Ancho fijo (no %) y flex-shrink-0:
            el formulario tiene un tamaño comodo natural y no necesita mas
            espacio que ese, asi que le cede todo el espacio restante al
            diagrama en vez de competir por un porcentaje fijo del ancho
            total (el reparto anterior 58%/46% sumaba 104% y podia comprimir
            el panel del diagrama en pantallas justo en el breakpoint lg). */}
        <div className="flex w-full flex-shrink-0 flex-col items-center justify-center px-6 py-10 lg:w-auto lg:px-16 lg:py-12">
          <div className="w-full max-w-md">
            {/* Logo tambien en desktop -- el logo del diagrama (panel
                derecho) no ayuda a quien entra directo a /login con un
                link guardado sin ver el dashboard antes; sin marca en el
                panel del formulario esa pantalla no se identifica como
                VeriPest a primera vista. Chico y arriba del titulo para
                no competir visualmente con el logo grande del diagrama. */}
            <div className="mb-8 flex justify-center lg:justify-start">
              <div className="relative h-11 w-40 lg:h-8 lg:w-28">
                {/* object-left solo en desktop (donde el logo debe alinearse
                    con el titulo de abajo) -- el recorte no tiene la misma
                    proporcion que la caja, asi que object-contain sin esto
                    deja un margen invisible a la izquierda. En movil se deja
                    centrado (object-center, el default) porque ahi la caja
                    completa ya esta centrada en la pantalla. */}
                <Image
                  src="/images/login-mobile-logo.png"
                  alt="VeriPest"
                  fill
                  className="object-contain object-center lg:object-left"
                  priority
                />
              </div>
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

        {/* Mitad derecha -- diagrama de convergencia (diseñado en Canva,
            logo VeriPest ya integrado en el punto de origen). flex-1 +
            min-w-0: toma todo el espacio que el formulario no usa. La
            imagen es cuadrada (1024x1024); con aspect-square + object-contain
            el cuadrado completo SIEMPRE es visible sin recortarse, sea cual
            sea el espacio disponible -- el fondo del panel usa el mismo gris
            carbon (#232323) que el fondo de la imagen para que el
            "letterbox" sea practicamente invisible. */}
        <div className="hidden lg:flex lg:flex-1 lg:min-w-0 relative overflow-hidden bg-[#232323] items-center justify-center">
          <div className="relative w-full h-full">
            <Image
              src="/images/login-network.jpg"
              alt="VeriPest centraliza Finanzas, Cobranza, Inventario, Operación y Trazabilidad"
              fill
              className="object-contain"
              priority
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
      <div className="space-y-2 mb-7">
        <h1 className="text-4xl font-bold text-gray-900">Iniciar Sesión</h1>
        <p className="text-gray-500 text-base">Ingresa tus credenciales para acceder</p>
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

        <div className="space-y-2">
          <Label htmlFor={emailId} className="text-gray-700 text-base font-medium">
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
            className={`h-14 text-base bg-white border-gray-200 text-gray-900 placeholder:text-gray-400 rounded-full px-6 transition-colors ${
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

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor={passwordId} className="text-gray-700 text-base font-medium">
              Contraseña
            </Label>
            <Link
              href="/forgot-password"
              className="text-sm text-[#2c3e50] hover:text-[#1b263b] font-medium underline-offset-4 hover:underline"
              tabIndex={isLoading ? -1 : 0}
            >
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
          <div className="relative">
            <Input
              id={passwordId}
              type={showPassword ? "text" : "password"}
              value={formData.password}
              onChange={(e) => updateField("password", e.target.value)}
              onBlur={() => onFieldBlur("password")}
              placeholder="••••••••"
              autoComplete="current-password"
              className={`h-14 text-base bg-white border-gray-200 text-gray-900 placeholder:text-gray-400 rounded-full px-6 pr-14 transition-colors ${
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
              className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md"
              onClick={togglePasswordVisibility}
              disabled={isLoading}
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            >
              {showPassword ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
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
          className="w-full h-14 text-base bg-[#7ed957] text-[#1b263b] hover:bg-[#6bc746] disabled:opacity-50 font-semibold rounded-full transition-all duration-200 focus-visible:ring-2 focus-visible:ring-[#7ed957]/40 focus-visible:ring-offset-2"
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

      <div className="pt-4">
        <p className="text-base text-gray-500">
          ¿No tienes acceso a tu correo?{" "}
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
