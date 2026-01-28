"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { MoreHorizontal, Mail, Phone, Edit, Trash2 } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { EditTechnicianDialog } from "./edit-technician-dialog"
import { deleteTechnician } from "@/actions/users"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

interface TechniciansTableProps {
  technicians: any[]
}

export function TechniciansTable({ technicians }: TechniciansTableProps) {
  const router = useRouter()
  const [selectedTechnician, setSelectedTechnician] = useState<any>(null)
  const [editDialogOpen, setEditDialogOpen] = useState(false)

  const handleDelete = async (technicianId: string) => {
    if (!confirm("¿Estás seguro de eliminar este técnico?")) return

    const result = await deleteTechnician(technicianId)
    if (result.success) {
      toast.success("Técnico eliminado correctamente")
      router.refresh()
    } else {
      toast.error(result.error || "Error al eliminar técnico")
    }
  }

  return (
    <>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/50 border-b">
              <tr>
                <th className="text-left p-4 font-semibold">Nombre</th>
                <th className="text-left p-4 font-semibold">Email</th>
                <th className="text-left p-4 font-semibold">Teléfono</th>
                <th className="text-left p-4 font-semibold">Estado</th>
                <th className="text-right p-4 font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {technicians.map((technician) => (
                <tr
                  key={technician.id}
                  className="border-b hover:bg-muted/30 transition-colors cursor-pointer"
                  onClick={() => router.push(`/dashboard/technicians/${technician.id}`)}
                >
                  <td className="p-4">
                    <div className="font-medium">{technician.full_name}</div>
                    <div className="text-sm text-muted-foreground">{technician.role}</div>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2 text-sm">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      {technician.email}
                    </div>
                  </td>
                  <td className="p-4">
                    {technician.phone && (
                      <div className="flex items-center gap-2 text-sm">
                        <Phone className="h-4 w-4 text-muted-foreground" />
                        {technician.phone}
                      </div>
                    )}
                  </td>
                  <td className="p-4">
                    <Badge variant={technician.is_active ? "default" : "secondary"}>
                      {technician.is_active ? "Activo" : "Inactivo"}
                    </Badge>
                  </td>
                  <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => {
                            setSelectedTechnician(technician)
                            setEditDialogOpen(true)
                          }}
                        >
                          <Edit className="h-4 w-4 mr-2" />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleDelete(technician.id)} className="text-destructive">
                          <Trash2 className="h-4 w-4 mr-2" />
                          Eliminar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {selectedTechnician && (
        <EditTechnicianDialog technician={selectedTechnician} open={editDialogOpen} onOpenChange={setEditDialogOpen} />
      )}
    </>
  )
}
