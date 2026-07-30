import { getTechnicianById } from "@/actions/users"
import {
  getTechnicianSpecialties,
  getTechnicianCertifications,
  getTechnicianAbsences,
  getTechnicianPerformance,
} from "@/actions/technicians"
import { TechnicianProfile } from "../components/technician-profile"
import { redirect } from "next/navigation"

export const dynamic = "force-dynamic"
export const revalidate = 0

export default async function TechnicianDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const techResult = await getTechnicianById(id)

  if (!techResult.success || !techResult.data) {
    redirect("/dashboard/technicians")
  }

  const technician = techResult.data

  const [specialtiesResult, certificationsResult, absencesResult, performanceResult] =
    await Promise.all([
      getTechnicianSpecialties(id),
      getTechnicianCertifications(id),
      getTechnicianAbsences(id),
      getTechnicianPerformance(id),
    ])

  return (
    <TechnicianProfile
      technician={technician}
      specialties={specialtiesResult.success ? specialtiesResult.data : []}
      certifications={certificationsResult.success ? certificationsResult.data : []}
      absences={absencesResult.success ? absencesResult.data : []}
      performance={performanceResult.success ? performanceResult.data : null}
    />
  )
}
