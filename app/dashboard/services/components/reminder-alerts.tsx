"use client"

import { Bell } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { ReminderList } from "./reminder-list"

interface ReminderAlertsProps {
  count: number
}

export function ReminderAlerts({ count }: ReminderAlertsProps) {
  if (count === 0) return null

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="relative bg-transparent">
          <Bell className="h-4 w-4" />
          <Badge
            variant="destructive"
            className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs"
          >
            {count}
          </Badge>
        </Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Coordinaciones Pendientes</SheetTitle>
          <SheetDescription>
            Servicios proximos que requieren coordinar con el cliente antes de la visita. Marca cada uno
            cuando hayas avisado o cuando el cliente confirme.
          </SheetDescription>
        </SheetHeader>
        <div className="mt-6">
          <ReminderList />
        </div>
      </SheetContent>
    </Sheet>
  )
}
