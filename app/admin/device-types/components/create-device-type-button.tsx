"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import { CreateDeviceTypeDialog } from "./create-device-type-dialog"

export function CreateDeviceTypeButton() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <Button onClick={() => setIsOpen(true)}>
        <Plus className="mr-2 h-4 w-4" />
        Crear Tipo de Dispositivo
      </Button>

      <CreateDeviceTypeDialog open={isOpen} onOpenChange={setIsOpen} onSuccess={() => window.location.reload()} />
    </>
  )
}
