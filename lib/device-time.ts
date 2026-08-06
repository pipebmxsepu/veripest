// Validacion de la hora que reporta el dispositivo del tecnico.
//
// Contexto: un tecnico puede trabajar sin señal y sincronizar horas despues. La
// hora que vale para duracion y facturacion es la del dispositivo, capturada
// cuando toco el boton, no la del servidor cuando llego el dato.
//
// Pero el reloj del telefono lo puede cambiar el usuario. Como el sistema ya
// verifica la presencia fisica con GPS y QR, seria incoherente aceptar la hora
// sin ningun control. El criterio es: se respeta la hora del dispositivo, y todo
// lo que no cuadra queda registrado como anomalia para que un supervisor lo vea.
// No se bloquea al tecnico en terreno por un reloj mal configurado.

// Un reloj adelantado mas de esto no se acepta: no se puede haber terminado un
// servicio en el futuro. Cubre desincronizacion normal sin permitir abuso.
const MAX_FUTURE_SECONDS = 5 * 60

// Sincronizaciones mas viejas que esto son legitimas pero valen la pena revisar.
const LATE_SYNC_SECONDS = 24 * 60 * 60

export type DeviceTimeResult = {
  /** Hora que se guarda como started_at / completed_at. */
  effective: string
  /** Hora del servidor al recibir. */
  syncedAt: string
  /** syncedAt - effective, en segundos. */
  driftSeconds: number
  /** Motivo de anomalia, o null si todo cuadra. */
  anomaly: { type: string; severity: string; description: string } | null
}

/**
 * Decide que hora guardar a partir de la que reporta el dispositivo.
 *
 * @param deviceIso  hora del dispositivo (ISO). Si falta o es invalida, se usa
 *                   la del servidor: es el caso de un cliente viejo que todavia
 *                   no envia el dato.
 * @param notBefore  hora que el resultado no puede anteceder (el inicio del
 *                   servicio, al validar la finalizacion).
 */
export function resolveDeviceTime(deviceIso: unknown, notBefore?: string | null): DeviceTimeResult {
  const now = new Date()
  const syncedAt = now.toISOString()

  const parsed = typeof deviceIso === "string" ? new Date(deviceIso) : null
  if (!parsed || Number.isNaN(parsed.getTime())) {
    return { effective: syncedAt, syncedAt, driftSeconds: 0, anomaly: null }
  }

  const driftSeconds = Math.round((now.getTime() - parsed.getTime()) / 1000)

  // Reloj adelantado: el dispositivo dice haber terminado en el futuro.
  if (driftSeconds < -MAX_FUTURE_SECONDS) {
    return {
      effective: syncedAt,
      syncedAt,
      driftSeconds,
      anomaly: {
        type: "clock_ahead",
        severity: "high",
        description: `El dispositivo reportó una hora ${Math.abs(driftSeconds)} segundos en el futuro (${deviceIso}). Se usó la hora del servidor.`,
      },
    }
  }

  // Anterior al inicio del servicio: imposible, la duracion saldria negativa.
  if (notBefore) {
    const start = new Date(notBefore)
    if (!Number.isNaN(start.getTime()) && parsed.getTime() < start.getTime()) {
      return {
        effective: syncedAt,
        syncedAt,
        driftSeconds,
        anomaly: {
          type: "invalid_duration",
          severity: "high",
          description: `El dispositivo reportó una finalización (${deviceIso}) anterior al inicio del servicio (${notBefore}). Se usó la hora del servidor.`,
        },
      }
    }
  }

  // Sincronizacion muy tardia: legitima si el tecnico estuvo sin señal, pero se
  // deja registro para que alguien la mire.
  if (driftSeconds > LATE_SYNC_SECONDS) {
    return {
      effective: parsed.toISOString(),
      syncedAt,
      driftSeconds,
      anomaly: {
        type: "late_sync",
        severity: "low",
        description: `El servicio se sincronizó ${Math.round(driftSeconds / 3600)} horas después de finalizado. Verifica que la fecha registrada sea correcta.`,
      },
    }
  }

  return { effective: parsed.toISOString(), syncedAt, driftSeconds, anomaly: null }
}

export function durationMinutes(startIso: string | null, endIso: string): number | null {
  if (!startIso) return null
  const start = new Date(startIso), end = new Date(endIso)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null
  const mins = Math.round((end.getTime() - start.getTime()) / 60000)
  return mins >= 0 ? mins : null
}
