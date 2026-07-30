"use client"

import { useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent } from "@/components/ui/card"
import {
  LayoutDashboard,
  FileCheck,
  CalendarClock,
  Pencil,
  BarChart3,
  Clock,
} from "lucide-react"
import { AttendanceDashboard } from "./attendance-dashboard"
import { PermissionRequests } from "./permission-requests"
import { SchedulesPage } from "./schedules-page"
import { CorrectionsPage } from "./corrections-page"
import { ReportsPage } from "./reports-page"

interface AttendancePageClientProps {
  companyId: string
  today: string
}

export function AttendancePageClient({ companyId, today }: AttendancePageClientProps) {
  const [activeTab, setActiveTab] = useState("dashboard")

  return (
    <div className="w-full min-h-screen">
      <div className="w-full max-w-none p-4 lg:p-6 space-y-4 lg:space-y-6">
        {/* Header */}
        <div className="w-full">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="p-2.5 lg:p-3 rounded-xl bg-gradient-to-br from-clock-500 to-clock-600 bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg relative flex-shrink-0">
              <Clock className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">
                <span className="truncate">Control de Asistencia</span>
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base lg:text-lg mt-1">
                Jornada laboral, permisos y horarios
              </p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full max-w-2xl grid-cols-5 h-auto p-1 bg-muted/50">
            <TabsTrigger value="dashboard" className="flex items-center gap-1.5 text-xs py-2">
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dashboard</span>
            </TabsTrigger>
            <TabsTrigger value="permissions" className="flex items-center gap-1.5 text-xs py-2">
              <FileCheck className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Permisos</span>
            </TabsTrigger>
            <TabsTrigger value="schedules" className="flex items-center gap-1.5 text-xs py-2">
              <CalendarClock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Horarios</span>
            </TabsTrigger>
            <TabsTrigger value="corrections" className="flex items-center gap-1.5 text-xs py-2">
              <Pencil className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Correcciones</span>
            </TabsTrigger>
            <TabsTrigger value="reports" className="flex items-center gap-1.5 text-xs py-2">
              <BarChart3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reportes</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="mt-4">
            <AttendanceDashboard companyId={companyId} date={today} />
          </TabsContent>

          <TabsContent value="permissions" className="mt-4">
            <PermissionRequests companyId={companyId} />
          </TabsContent>

          <TabsContent value="schedules" className="mt-4">
            <SchedulesPage companyId={companyId} />
          </TabsContent>

          <TabsContent value="corrections" className="mt-4">
            <CorrectionsPage companyId={companyId} />
          </TabsContent>

          <TabsContent value="reports" className="mt-4">
            <ReportsPage companyId={companyId} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
