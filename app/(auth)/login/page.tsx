"use client"

import type React from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { EyeIcon, EyeOffIcon, LoaderIcon, AlertCircleIcon, ShieldCheckIcon, BugIcon } from "lucide-react"
import Image from "next/image"
import { useState, useCallback, useEffect } from "react"
import { useAuthForm } from "@/hooks/use-auth-form"
import { useToast } from "@/components/ui/use-toast"

interface LoginPageProps {
  searchParams: { message?: string }
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  console.log("[v0] LoginPage component mounted")

  const [showPassword, setShowPassword] = useState(false)
  const [logoError, setLogoError] = useState(false)
  const router = useRouter()
  const { toast } = useToast()

  const { formData, errors, isLoading, updateField, validateField, handleSubmit } = useAuthForm()

  console.log("[v0] Hook state - isLoading:", isLoading, "formData:", formData)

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
      console.log("[v0] ========== FORM SUBMITTED ==========")
      console.log("[v0] Event:", e.type)
      console.log("[v0] onSubmit called, preventing default")
      e.preventDefault()
      console.log("[v0] Calling handleSubmit from hook")
      await handleSubmit(() => {
        // This callback is not used anymore but kept for compatibility
        console.log("[v0] handleSubmit callback executed (should not be called)")
      })
      console.log("[v0] handleSubmit completed")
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
    console.error("Error loading logo")
    setLogoError(true)
  }, [])

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-white to-slate-100 p-4">
        <Card className="w-full max-w-md bg-white/80 backdrop-blur-xl border-0 shadow-2xl rounded-2xl">
          <CardContent className="p-8 text-center">
            <div className="mx-auto mb-6 relative">
              <img src="/logo-loading.svg" alt="VeriPest" className="w-20 h-20 mx-auto animate-pulse" />
            </div>
            <h2 className="text-xl font-semibold text-[#2c3e50] mb-2">Verificando credenciales</h2>
            <p className="text-slate-600">Iniciando sesión...</p>
            <div className="mt-4">
              <div className="w-8 h-8 border-2 border-[#2c3e50]/20 border-t-[#2c3e50] rounded-full animate-spin mx-auto"></div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex overflow-hidden">
      {/* Lado izquierdo - Branding (BLANCO) - Solo desktop */}
      <div className="hidden lg:flex flex-1 bg-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-5">
          <div className="absolute top-1/4 left-1/4 w-64 h-64 rounded-full bg-gray-900/10 blur-3xl"></div>
          <div className="absolute bottom-1/4 right-1/4 w-48 h-48 rounded-full bg-gray-900/5 blur-2xl"></div>
        </div>

        <div className="flex flex-col items-center justify-center w-full h-full p-8 xl:p-12">
          <div className="relative z-10 text-center max-w-lg w-full">
            <div className="mb-6">
              <Image
                src="/logo-full.svg"
                alt="VeriPest - Control Inteligente"
                width={220}
                height={80}
                className="w-56 h-auto mx-auto"
                priority
              />
            </div>

            <div className="mb-6">
              <h2 className="text-3xl xl:text-4xl font-bold text-gray-900 leading-tight mb-3">
                Bienvenido a
                <br />
                <span className="text-gray-700">VeriPest</span>
              </h2>
              <p className="text-gray-600 text-base xl:text-lg leading-relaxed max-w-sm mx-auto">
                La plataforma inteligente para el control profesional de plagas
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3 text-gray-700 justify-center">
                <div className="p-2.5 bg-gray-100 rounded-xl">
                  <ShieldCheckIcon className="h-5 w-5 text-[#2c3e50]" />
                </div>
                <span className="text-base font-medium">Gestión completa de servicios</span>
              </div>
              <div className="flex items-center gap-3 text-gray-700 justify-center">
                <div className="p-2.5 bg-gray-100 rounded-xl">
                  <BugIcon className="h-5 w-5 text-[#2c3e50]" />
                </div>
                <span className="text-base font-medium">Control inteligente de plagas</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Lado derecho - Formulario (AZUL) */}
      <div className="flex-1 flex flex-col lg:items-center lg:justify-center bg-[#2c3e50]">
        {/* MÓVIL */}
        <div className="lg:hidden h-screen flex flex-col bg-white">
          <div className="h-[35vh] bg-white flex items-center justify-center px-4 flex-shrink-0">
            <div className="text-center w-full">
              {!logoError ? (
                <Image
                  src="/logo-full.svg"
                  alt="VeriPest"
                  width={500}
                  height={200}
                  className="w-80 sm:w-96 h-auto mx-auto"
                  priority
                  style={{
                    maxWidth: "90vw",
                    height: "auto",
                  }}
                  onError={handleLogoError}
                />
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

          <div className="flex-1 bg-[#2c3e50] relative">
            <div className="bg-[#2c3e50] rounded-t-3xl shadow-lg shadow-[#2c3e50]/30 h-full flex items-center justify-center py-8 px-6 relative -mt-6">
              <div className="w-full max-w-sm">
                <div className="space-y-2 mb-8 text-center">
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
                    <Label htmlFor="email" className="text-gray-200 text-sm font-medium">
                      Correo Electrónico
                    </Label>
                    <div className="relative">
                      <Input
                        id="email"
                        type="email"
                        value={formData.email}
                        onChange={(e) => updateField("email", e.target.value)}
                        onBlur={() => onFieldBlur("email")}
                        placeholder="admin@veripest.cl"
                        autoComplete="email"
                        className={`h-12 bg-white/10 border-white/20 text-white placeholder:text-gray-300 rounded-lg transition-colors ${
                          errors.email
                            ? "border-red-400 focus:border-red-400 focus:ring-red-400/20"
                            : "focus:border-white/40 focus:ring-white/20"
                        }`}
                        disabled={isLoading}
                        required
                        aria-invalid={!!errors.email}
                        aria-describedby={errors.email ? "email-error" : undefined}
                      />
                    </div>
                    {errors.email && (
                      <p id="email-error" className="text-red-300 text-xs mt-1" role="alert">
                        {errors.email}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password" className="text-gray-200 text-sm font-medium">
                      Contraseña
                    </Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        value={formData.password}
                        onChange={(e) => updateField("password", e.target.value)}
                        onBlur={() => onFieldBlur("password")}
                        placeholder="••••••••"
                        autoComplete="current-password"
                        className={`h-12 bg-white/10 border-white/20 text-white placeholder:text-gray-300 rounded-lg pr-12 transition-colors ${
                          errors.password
                            ? "border-red-400 focus:border-red-400 focus:ring-red-400/20"
                            : "focus:border-white/40 focus:ring-white/20"
                        }`}
                        disabled={isLoading}
                        required
                        aria-invalid={!!errors.password}
                        aria-describedby={errors.password ? "password-error" : undefined}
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
                      <p id="password-error" className="text-red-300 text-xs mt-1" role="alert">
                        {errors.password}
                      </p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-12 bg-white text-[#2c3e50] hover:bg-gray-100 disabled:bg-white/50 disabled:text-[#2c3e50]/50 font-medium rounded-lg transition-all duration-200 focus:ring-2 focus:ring-white/50 focus:ring-offset-2 focus:ring-offset-[#2c3e50]"
                    disabled={isLoading}
                    aria-describedby={isLoading ? "loading-status" : undefined}
                  >
                    {isLoading ? (
                      <>
                        <LoaderIcon className="mr-2 h-5 w-5 animate-spin" />
                        <span id="loading-status">Verificando...</span>
                      </>
                    ) : (
                      "Iniciar Sesión"
                    )}
                  </Button>
                </form>

                <div className="text-center pt-6">
                  <p className="text-sm text-gray-300">
                    ¿Problemas para acceder?{" "}
                    <button
                      className="text-white hover:text-gray-200 font-medium underline-offset-4 hover:underline focus:underline focus:outline-none"
                      onClick={() => {
                        console.log("Contactar administrador")
                      }}
                    >
                      Contacta al administrador
                    </button>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* DESKTOP */}
        <div className="hidden lg:block p-4 sm:p-6 lg:p-8">
          <div className="w-full max-w-sm">
            <div className="space-y-2 mb-8">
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
                <Label htmlFor="email-desktop" className="text-gray-200 text-sm font-medium">
                  Correo Electrónico
                </Label>
                <div className="relative">
                  <Input
                    id="email-desktop"
                    type="email"
                    value={formData.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    onBlur={() => onFieldBlur("email")}
                    placeholder="admin@veripest.cl"
                    autoComplete="email"
                    className={`h-12 bg-white/10 border-white/20 text-white placeholder:text-gray-300 rounded-lg transition-colors ${
                      errors.email
                        ? "border-red-400 focus:border-red-400 focus:ring-red-400/20"
                        : "focus:border-white/40 focus:ring-white/20"
                    }`}
                    disabled={isLoading}
                    required
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? "email-error-desktop" : undefined}
                  />
                </div>
                {errors.email && (
                  <p id="email-error-desktop" className="text-red-300 text-xs mt-1" role="alert">
                    {errors.email}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password-desktop" className="text-gray-200 text-sm font-medium">
                  Contraseña
                </Label>
                <div className="relative">
                  <Input
                    id="password-desktop"
                    type={showPassword ? "text" : "password"}
                    value={formData.password}
                    onChange={(e) => updateField("password", e.target.value)}
                    onBlur={() => onFieldBlur("password")}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className={`h-12 bg-white/10 border-white/20 text-white placeholder:text-gray-300 rounded-lg pr-12 transition-colors ${
                      errors.password
                        ? "border-red-400 focus:border-red-400 focus:ring-red-400/20"
                        : "focus:border-white/40 focus:ring-white/20"
                    }`}
                    disabled={isLoading}
                    required
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? "password-error-desktop" : undefined}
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
                  <p id="password-error-desktop" className="text-red-300 text-xs mt-1" role="alert">
                    {errors.password}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full h-12 bg-white text-[#2c3e50] hover:bg-gray-100 disabled:bg-white/50 disabled:text-[#2c3e50]/50 font-medium rounded-lg transition-all duration-200 focus:ring-2 focus:ring-white/50 focus:ring-offset-2 focus:ring-offset-[#2c3e50]"
                disabled={isLoading}
                aria-describedby={isLoading ? "loading-status-desktop" : undefined}
              >
                {isLoading ? (
                  <>
                    <LoaderIcon className="mr-2 h-5 w-5 animate-spin" />
                    <span id="loading-status-desktop">Verificando...</span>
                  </>
                ) : (
                  "Iniciar Sesión"
                )}
              </Button>
            </form>

            <div className="text-center pt-6">
              <p className="text-sm text-gray-300">
                ¿Problemas para acceder?{" "}
                <button
                  className="text-white hover:text-gray-200 font-medium underline-offset-4 hover:underline focus:underline focus:outline-none"
                  onClick={() => {
                    console.log("Contactar administrador")
                  }}
                >
                  Contacta al administrador
                </button>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
