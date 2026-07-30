"use client"

import { useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import {
  Users,
  Clock,
  FileCheck,
  BarChart3,
  Briefcase,
  Lock,
  ArrowUpRight,
} from "lucide-react"
import Link from "next/link"
import { TeamTab } from "./team-tab"
import { AttendanceDashboard } from "@/app/admin/attendance/components/attendance-dashboard"
import { PermissionRequests } from "@/app/admin/attendance/components/permission-requests"
import { ReportsPage } from "@/app/admin/attendance/components/reports-page"

interface DashboardHRPageClientProps {
  companyId: string
  today: string
  attendanceEnabled?: boolean
}

export function DashboardHRPageClient({ companyId, today, attendanceEnabled = false }: DashboardHRPageClientProps) {
  const [activeTab, setActiveTab] = useState("team")

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="w-full">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg relative flex-shrink-0">
              <Users className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">
                <span className="truncate">Recursos Humanos</span>
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                Equipo, asistencia y permisos
              </p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full max-w-lg grid-cols-4 h-auto p-1 bg-muted/50">
            <TabsTrigger value="team" className="flex items-center gap-1.5 text-xs py-2">
              <Briefcase className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Equipo</span>
            </TabsTrigger>
            <TabsTrigger value="attendance" className="flex items-center gap-1.5 text-xs py-2" disabled={!attendanceEnabled}>
              <Clock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Asistencia</span>
              {!attendanceEnabled && <Lock className="h-3 w-3 ml-0.5" />}
            </TabsTrigger>
            <TabsTrigger value="permissions" className="flex items-center gap-1.5 text-xs py-2" disabled={!attendanceEnabled}>
              <FileCheck className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Permisos</span>
              {!attendanceEnabled && <Lock className="h-3 w-3 ml-0.5" />}
            </TabsTrigger>
            <TabsTrigger value="reports" className="flex items-center gap-1.5 text-xs py-2">
              <BarChart3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reportes</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="team" className="mt-4">
            <TeamTab companyId={companyId} />
          </TabsContent>

          <TabsContent value="attendance" className="mt-4">
            {attendanceEnabled ? (
              <AttendanceDashboard companyId={companyId} date={today} />
            ) : (
              <UpgradePrompt feature="Asistencia y control de jornada" />
            )}
          </TabsContent>

          <TabsContent value="permissions" className="mt-4">
            {attendanceEnabled ? (
              <PermissionRequests companyId={companyId} />
            ) : (
              <UpgradePrompt feature="Gestión de permisos" />
            )}
          </TabsContent>

          <TabsContent value="reports" className="mt-4">
            <ReportsPage companyId={companyId} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}

function UpgradePrompt({ feature }: { feature: string }) {
  return (
    <div className="rounded-2xl border border-border p-12 text-center">
      <div className="mx-auto h-12 w-12 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center mb-4">
        <Lock className="h-6 w-6 text-white" />
      </div>
      <h3 className="text-lg font-semibold mb-2">{feature} no disponible</h3>
      <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">
        Esta función está disponible en los planes <strong>Operación</strong> y <strong>Corporativo</strong>.
        Actualiza tu plan para acceder a control de asistencia, permisos y reportes de attendance.
      </p>
      <Link href="/dashboard/settings">
        <Button className="rounded-xl">
          <ArrowUpRight className="h-4 w-4 mr-2" />
          Ver Planes
        </Button>
      </Link>
    </div>
  )
}
