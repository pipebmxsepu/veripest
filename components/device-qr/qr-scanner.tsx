"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { AlertCircle, Camera, CheckCircle2, Loader2, MapPin, X } from "lucide-react"
import { cn } from "@/lib/utils"

interface QRScannerProps {
  onScan: (code: string) => void
  onClose: () => void
  expectedCode?: string
  isValidating?: boolean
  validationResult?: {
    success: boolean
    qrMatch?: boolean
    withinRadius?: boolean
    distanceMeters?: number
    warning?: string
  }
}

export function QRScanner({ onScan, onClose, expectedCode, isValidating, validationResult }: QRScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)
  const [location, setLocation] = useState<GeolocationPosition | null>(null)
  const [locationError, setLocationError] = useState<string | null>(null)
  const scanIntervalRef = useRef<NodeJS.Timeout | null>(null)

  // Obtener geolocalización
  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setLocation(pos),
        (err) => {
          console.error("Geolocation error:", err)
          setLocationError(err.code === 1 ? "Permiso de ubicación denegado" : "No se pudo obtener la ubicación")
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
      )
    } else {
      setLocationError("Tu navegador no soporta geolocalización")
    }
  }, [])

  // Iniciar cámara
  useEffect(() => {
    let stream: MediaStream | null = null

    async function startCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        })
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          setScanning(true)
        }
      } catch (err) {
        console.error("Camera error:", err)
        setError("No se pudo acceder a la cámara")
      }
    }

    startCamera()

    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop())
      }
      if (scanIntervalRef.current) {
        clearInterval(scanIntervalRef.current)
      }
    }
  }, [])

  // Escanear QR desde el video
  const scanQRCode = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || isValidating) return

    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext("2d")

    if (!ctx || video.readyState !== video.HAVE_ENOUGH_DATA) return

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    try {
      // @ts-ignore - jsQR se carga dinámicamente
      const jsQR = (await import("jsqr")).default
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const code = jsQR(imageData.data, imageData.width, imageData.height)

      if (code) {
        onScan(code.data)
      }
    } catch (err) {
      console.error("QR scan error:", err)
    }
  }, [onScan, isValidating])

  // Escanear periódicamente
  useEffect(() => {
    if (scanning && !isValidating) {
      scanIntervalRef.current = setInterval(scanQRCode, 250)
    }

    return () => {
      if (scanIntervalRef.current) {
        clearInterval(scanIntervalRef.current)
      }
    }
  }, [scanning, scanQRCode, isValidating])

  return (
    <div className="fixed inset-0 z-50 bg-black">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 p-4 bg-gradient-to-b from-black/80 to-transparent">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-white">
            <Camera className="h-5 w-5" />
            <span className="font-medium">Escanear QR del Dispositivo</span>
          </div>
          <Button variant="ghost" size="icon" className="text-white hover:bg-white/20" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Location status */}
        <div className="mt-3 flex items-center gap-2 text-sm">
          <MapPin className="h-4 w-4" />
          {location ? (
            <span className="text-green-400">GPS activo (precisión: {Math.round(location.coords.accuracy)}m)</span>
          ) : locationError ? (
            <span className="text-red-400">{locationError}</span>
          ) : (
            <span className="text-yellow-400">Obteniendo ubicación...</span>
          )}
        </div>
      </div>

      {/* Camera view */}
      <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
      <canvas ref={canvasRef} className="hidden" />

      {/* Scanning overlay */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div
          className={cn(
            "w-64 h-64 border-2 rounded-2xl transition-colors",
            isValidating ? "border-yellow-500" : validationResult?.success ? "border-green-500" : "border-white",
          )}
        >
          <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-white rounded-tl-xl" />
          <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-white rounded-tr-xl" />
          <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-white rounded-bl-xl" />
          <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-white rounded-br-xl" />
        </div>
      </div>

      {/* Status messages */}
      <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
        {error ? (
          <Card className="bg-red-500/20 border-red-500/50">
            <CardContent className="p-4 flex items-center gap-3 text-white">
              <AlertCircle className="h-5 w-5" />
              <span>{error}</span>
            </CardContent>
          </Card>
        ) : isValidating ? (
          <Card className="bg-yellow-500/20 border-yellow-500/50">
            <CardContent className="p-4 flex items-center gap-3 text-white">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Validando código QR...</span>
            </CardContent>
          </Card>
        ) : validationResult?.success ? (
          <Card className="bg-green-500/20 border-green-500/50">
            <CardContent className="p-4 text-white">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 text-green-400" />
                <span>QR verificado correctamente</span>
              </div>
              {validationResult.warning && <p className="mt-2 text-sm text-yellow-400">{validationResult.warning}</p>}
            </CardContent>
          </Card>
        ) : validationResult && !validationResult.success ? (
          <Card className="bg-red-500/20 border-red-500/50">
            <CardContent className="p-4 flex items-center gap-3 text-white">
              <AlertCircle className="h-5 w-5" />
              <span>
                {validationResult.qrMatch === false
                  ? "El código QR no coincide con este dispositivo"
                  : "Error de verificación"}
              </span>
            </CardContent>
          </Card>
        ) : (
          <Card className="bg-white/10 border-white/20">
            <CardContent className="p-4 text-white text-center">
              <p>Apunta la cámara al código QR del dispositivo</p>
              {expectedCode && <p className="text-xs text-white/60 mt-1">Esperando: {expectedCode}</p>}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
