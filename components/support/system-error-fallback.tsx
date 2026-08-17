"use client"

import { useState } from "react"
import { AlertTriangle, RotateCcw, Send, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { toast } from "sonner"
import { reportSystemError } from "@/actions/support"

interface SystemErrorFallbackProps {
  error: Error & { digest?: string }
  reset: () => void
}

export function SystemErrorFallback({ error, reset }: SystemErrorFallbackProps) {
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  const handleReport = async () => {
    setSending(true)
    const result = await reportSystemError({
      message: error.message || "Error desconocido",
      stack: error.stack,
      digest: error.digest,
      url: typeof window !== "undefined" ? window.location.href : "",
    })
    setSending(false)

    if (result.success) {
      setSent(true)
      toast.success("Reportado a soporte. Gracias por avisarnos.")
    } else {
      toast.error("No se pudo enviar el reporte. Intenta de nuevo.")
    }
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <Card className="max-w-md w-full p-6 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
          <AlertTriangle className="h-6 w-6 text-red-600 dark:text-red-400" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">Algo salió mal</h2>
          <p className="text-sm text-muted-foreground">
            Ocurrió un error inesperado en el sistema. Puedes intentar de nuevo o avisarle a soporte.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
          <Button variant="outline" onClick={reset} className="gap-2">
            <RotateCcw className="h-4 w-4" />
            Intentar de nuevo
          </Button>
          <Button onClick={handleReport} disabled={sending || sent} className="gap-2">
            {sent ? (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Enviado a soporte
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                {sending ? "Enviando..." : "Reportar a soporte"}
              </>
            )}
          </Button>
        </div>
      </Card>
    </div>
  )
}
