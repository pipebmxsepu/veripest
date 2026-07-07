import { getTechnicians } from "@/actions/users"
import {
  getTechnicianSpecialties,
  getTechnicianCertifications,
  getTechnicianAvailability,
  getTechnicianAbsences,
  getTechnicianPerformance,
} from "@/actions/technicians"
import { TechnicianProfile } from "../components/technician-profile"
import { redirect } from "next/navigation"

export const dynamic = "force-dynamic"
export const revalidate = 0

export default async function TechnicianDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const techniciansResult = await getTechnicians()
  const technicians = techniciansResult.success ? techniciansResult.data : []
  const technician = technicians.find((t: any) => t.id === id)

  if (!technician) {
    redirect("/dashboard/technicians")
  }

  const [specialtiesResult, certificationsResult, availabilityResult, absencesResult, performanceResult] =
    await Promise.all([
      getTechnicianSpecialties(params.id),
      getTechnicianCertifications(params.id),
      getTechnicianAvailability(params.id),
      getTechnicianAbsences(params.id),
      getTechnicianPerformance(params.id),
    ])

  return (
    <TechnicianProfile
      technician={technician}
      specialties={specialtiesResult.success ? specialtiesResult.data : []}
      certifications={certificationsResult.success ? certificationsResult.data : []}
      availability={availabilityResult.success ? availabilityResult.data : []}
      absences={absencesResult.success ? absencesResult.data : []}
      performance={performanceResult.success ? performanceResult.data : null}
    />
  )
}
