import { getTechnicianById } from "@/actions/users"
import {
  getTechnicianSpecialties,
  getTechnicianCertifications,
  getTechnicianAbsences,
  getTechnicianPerformance,
} from "@/actions/technicians"
import { getCompanySchedules } from "@/actions/work-schedules"
import { TechnicianProfile } from "../components/technician-profile"
import { redirect } from "next/navigation"
import { isAttendanceEnabled } from "@/lib/plan-features"

export const dynamic = "force-dynamic"
export const revalidate = 0

export default async function TechnicianDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const techResult = await getTechnicianById(id)

  if (!techResult.success || !techResult.data) {
    redirect("/dashboard/technicians")
  }

  const technician = techResult.data

  const [specialtiesResult, certificationsResult, absencesResult, performanceResult, schedulesResult, attendanceEnabled] =
    await Promise.all([
      getTechnicianSpecialties(id),
      getTechnicianCertifications(id),
      getTechnicianAbsences(id),
      getTechnicianPerformance(id),
      getCompanySchedules(),
      technician.company_id ? isAttendanceEnabled(technician.company_id) : Promise.resolve(false),
    ])

  const schedule = schedulesResult.success && schedulesResult.data
    ? schedulesResult.data.find((s) => s.technician.id === id)?.schedule || null
    : null

  return (
    <TechnicianProfile
      technician={technician}
      specialties={specialtiesResult.success ? specialtiesResult.data : []}
      certifications={certificationsResult.success ? certificationsResult.data : []}
      absences={absencesResult.success ? absencesResult.data : []}
      performance={performanceResult.success ? performanceResult.data : null}
      schedule={schedule}
      attendanceEnabled={attendanceEnabled}
    />
  )
}
