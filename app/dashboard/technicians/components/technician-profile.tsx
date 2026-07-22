"use client"

import { Card } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Mail, Phone, Award, Calendar, TrendingUp, BarChart3, Pencil, Clock } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { SpecialtiesSection } from "./specialties-section"
import { CertificationsSection } from "./certifications-section"
import { AvailabilitySection } from "./availability-section"
import { AbsencesSection } from "./absences-section"
import { PerformanceSection } from "./performance-section"
import { AnalyticsTab } from "./analytics-tab"
import { EditTechnicianDialog } from "./edit-technician-dialog"

interface TechnicianProfileProps {
  technician: any
  specialties: any[]
  certifications: any[]
  availability: any[]
  absences: any[]
  performance: any
}

export function TechnicianProfile({
  technician,
  specialties,
  certifications,
  availability,
  absences,
  performance,
}: TechnicianProfileProps) {
  const router = useRouter()
  const [editDialogOpen, setEditDialogOpen] = useState(false)

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{technician.full_name}</h1>
          <p className="text-muted-foreground">{technician.role}</p>
        </div>
        <Button variant="outline" onClick={() => setEditDialogOpen(true)}>
          <Pencil className="h-4 w-4 mr-2" />
          Editar Información
        </Button>
        <Badge variant={technician.is_active ? "default" : "secondary"}>
          {technician.is_active ? "Activo" : "Inactivo"}
        </Badge>
      </div>

      <Card className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="flex items-center gap-3">
            <Mail className="h-5 w-5 text-muted-foreground" />
            <div>
              <p className="text-sm text-muted-foreground">Email</p>
              <p className="font-medium">{technician.email}</p>
            </div>
          </div>
          {technician.phone && (
            <div className="flex items-center gap-3">
              <Phone className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm text-muted-foreground">Teléfono</p>
                <p className="font-medium">{technician.phone}</p>
              </div>
            </div>
          )}
          <div className="flex items-center gap-3">
            <Award className="h-5 w-5 text-muted-foreground" />
            <div>
              <p className="text-sm text-muted-foreground">Especialidades</p>
              <p className="font-medium">{specialties.length}</p>
            </div>
          </div>
          {technician.max_daily_minutes && (
            <div className="flex items-center gap-3">
              <Clock className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm text-muted-foreground">Jornada Máxima</p>
                <p className="font-medium">
                  {Math.floor(technician.max_daily_minutes / 60)}h {technician.max_daily_minutes % 60}m
                </p>
              </div>
            </div>
          )}
        </div>
      </Card>

      <Tabs defaultValue="performance" className="space-y-4">
        <TabsList>
          <TabsTrigger value="performance">
            <TrendingUp className="h-4 w-4 mr-2" />
            Desempeño
          </TabsTrigger>
          <TabsTrigger value="analytics">
            <BarChart3 className="h-4 w-4 mr-2" />
            Analytics
          </TabsTrigger>
          <TabsTrigger value="specialties">
            <Award className="h-4 w-4 mr-2" />
            Especialidades
          </TabsTrigger>
          <TabsTrigger value="certifications">Certificaciones</TabsTrigger>
          <TabsTrigger value="availability">
            <Calendar className="h-4 w-4 mr-2" />
            Disponibilidad
          </TabsTrigger>
          <TabsTrigger value="absences">Ausencias</TabsTrigger>
        </TabsList>

        <TabsContent value="performance">
          <PerformanceSection technicianId={technician.id} performance={performance} />
        </TabsContent>

        <TabsContent value="analytics">
          <AnalyticsTab technicianId={technician.id} />
        </TabsContent>

        <TabsContent value="specialties">
          <SpecialtiesSection technicianId={technician.id} specialties={specialties} />
        </TabsContent>

        <TabsContent value="certifications">
          <CertificationsSection technicianId={technician.id} certifications={certifications} />
        </TabsContent>

        <TabsContent value="availability">
          <AvailabilitySection technicianId={technician.id} availability={availability} />
        </TabsContent>

        <TabsContent value="absences">
          <AbsencesSection technicianId={technician.id} absences={absences} />
        </TabsContent>
      </Tabs>

      <EditTechnicianDialog technician={technician} open={editDialogOpen} onOpenChange={setEditDialogOpen} />
    </div>
  )
}
