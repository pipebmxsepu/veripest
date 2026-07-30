"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import { CreateDeviceTypeDialog } from "./create-device-type-dialog"

export function CreateDeviceTypeButton() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <Button onClick={() => setIsOpen(true)} className="bg-gradient-to-r from-violet-500 to-violet-600 hover:from-violet-600 hover:to-violet-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl">
        <Plus className="mr-2 h-4 w-4" />
        <span className="hidden sm:inline">Crear Tipo</span>
        <span className="sm:hidden">Nuevo</span>
      </Button>

      <CreateDeviceTypeDialog open={isOpen} onOpenChange={setIsOpen} onSuccess={() => window.location.reload()} />
    </>
  )
}
