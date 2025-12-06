export interface AnalyticsCompleto {
  finanzas: {
    ingresosMensuales: {
      actual: number
      anterior: number
      crecimiento: number
    }
    ingresosAnuales: {
      actual: number
      anterior: number
      crecimiento: number
    }
    valorPromedioMensual: number
    valorPromedioAnual: number
  }
  empresas: {
    activas: number
    prueba: number
    canceladas: number
    nuevasEsteMes: number
    canceladasEsteMes: number
    tasaCancelacion: number
  }
  ultimaActualizacion: string
}

export interface DatosTendencia {
  mes: string
  ingresos: number
  empresasActivas: number
}

export interface RankingEmpresa {
  id: string
  nombre: string
  plan: string
  estado: string
  ingresoMensual: number
  tecnicosActivos: number
  serviciosRealizados: number
  ultimaActividad: string
}
