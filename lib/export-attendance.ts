import ExcelJS from "exceljs"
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

export async function exportAttendanceToExcel(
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

  const wb = new ExcelJS.Workbook()

  const ws = wb.addWorksheet("Asistencia")
  ws.columns = [
    { header: "Técnico", key: "Técnico", width: 20 },
    { header: "Fecha", key: "Fecha", width: 12 },
    { header: "Entrada", key: "Entrada", width: 10 },
    { header: "Salida", key: "Salida", width: 10 },
    { header: "Colación Inicio", key: "Colación Inicio", width: 14 },
    { header: "Colación Fin", key: "Colación Fin", width: 12 },
    { header: "Horas Ordinarias", key: "Horas Ordinarias", width: 16 },
    { header: "Horas Extras", key: "Horas Extras", width: 12 },
    { header: "Retraso (min)", key: "Retraso (min)", width: 14 },
    { header: "Salida Anticipada (min)", key: "Salida Anticipada (min)", width: 18 },
    { header: "Estado", key: "Estado", width: 12 },
    { header: "Permiso", key: "Permiso", width: 14 },
  ]
  ws.addRows(rows)

  const summaryRows = data.map((item) => ({
    Técnico: item.technician.full_name,
    "Total Horas": item.summary.total_hours,
    "Horas Ordinarias": item.summary.work_hours,
    "Horas Extras": item.summary.overtime_hours,
    Retrasos: item.summary.late_minutes > 0 ? `${item.summary.late_minutes} min` : "-",
    Estado: item.summary.status === "present" ? "Presente" : item.summary.status === "absent" ? "Ausente" : "Permiso",
  }))

  const wsSummary = wb.addWorksheet("Resumen")
  wsSummary.columns = [
    { header: "Técnico", key: "Técnico", width: 20 },
    { header: "Total Horas", key: "Total Horas", width: 12 },
    { header: "Horas Ordinarias", key: "Horas Ordinarias", width: 16 },
    { header: "Horas Extras", key: "Horas Extras", width: 12 },
    { header: "Retrasos", key: "Retrasos", width: 14 },
    { header: "Estado", key: "Estado", width: 12 },
  ]
  wsSummary.addRows(summaryRows)

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `${filename}.xlsx`
  a.click()
  URL.revokeObjectURL(url)
}
