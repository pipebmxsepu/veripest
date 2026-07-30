import * as XLSX from "xlsx"
import type { DailyAttendanceSummary } from "@/types/attendance"

interface ExportRow {
  Técnico: string
  Fecha: string
  "Entrada": string
  "Salida": string
  "Colación Inicio": string
  "Colación Fin": string
  "Horas Ordinarias": number
  "Horas Extras": number
  "Retraso (min)": number
  "Salida Anticipada (min)": number
  "Estado": string
  "Permiso": string
}

export function exportAttendanceToExcel(
  data: { technician: { full_name: string }; summary: DailyAttendanceSummary }[],
  filename: string
) {
  const rows: ExportRow[] = data.map((item) => ({
    Técnico: item.technician.full_name,
    Fecha: item.summary.date,
    Entrada: item.summary.work_start
      ? new Date(item.summary.work_start).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })
      : "-",
    Salida: item.summary.work_end
      ? new Date(item.summary.work_end).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })
      : "-",
    "Colación Inicio": item.summary.lunch_start
      ? new Date(item.summary.lunch_start).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })
      : "-",
    "Colación Fin": item.summary.lunch_end
      ? new Date(item.summary.lunch_end).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })
      : "-",
    "Horas Ordinarias": item.summary.work_hours,
    "Horas Extras": item.summary.overtime_hours,
    "Retraso (min)": item.summary.late_minutes,
    "Salida Anticipada (min)": item.summary.early_departure_minutes,
    Estado: item.summary.status === "present" ? "Presente" : item.summary.status === "absent" ? "Ausente" : "Permiso",
    Permiso: item.summary.permission_type
      ? item.summary.permission_type === "half_day"
        ? "Medio día"
        : item.summary.permission_type === "full_day"
        ? "Día completo"
        : "Vacaciones"
      : "-",
  }))

  const ws = XLSX.utils.json_to_sheet(rows)

  ws["!cols"] = [
    { wch: 20 }, // Técnico
    { wch: 12 }, // Fecha
    { wch: 10 }, // Entrada
    { wch: 10 }, // Salida
    { wch: 14 }, // Colación Inicio
    { wch: 12 }, // Colación Fin
    { wch: 16 }, // Horas Ordinarias
    { wch: 12 }, // Horas Extras
    { wch: 14 }, // Retraso
    { wch: 18 }, // Salida Anticipada
    { wch: 12 }, // Estado
    { wch: 14 }, // Permiso
  ]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, "Asistencia")

  const summaryRows = data.map((item) => ({
    Técnico: item.technician.full_name,
    "Total Horas": item.summary.total_hours,
    "Horas Ordinarias": item.summary.work_hours,
    "Horas Extras": item.summary.overtime_hours,
    Retrasos: item.summary.late_minutes > 0 ? `${item.summary.late_minutes} min` : "-",
    Estado: item.summary.status === "present" ? "Presente" : item.summary.status === "absent" ? "Ausente" : "Permiso",
  }))

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows)
  wsSummary["!cols"] = [
    { wch: 20 },
    { wch: 12 },
    { wch: 16 },
    { wch: 12 },
    { wch: 14 },
    { wch: 12 },
  ]
  XLSX.utils.book_append_sheet(wb, wsSummary, "Resumen")

  XLSX.writeFile(wb, `${filename}.xlsx`)
}
