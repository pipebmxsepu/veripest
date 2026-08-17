"use client"

import { SystemErrorFallback } from "@/components/support/system-error-fallback"

export default function TecnicoError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <SystemErrorFallback error={error} reset={reset} />
}
