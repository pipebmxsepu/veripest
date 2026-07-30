"use client"

import { useState } from "react"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Loader2Icon, Trash2Icon, AlertTriangleIcon } from "lucide-react"
import { deleteCompany } from "@/actions/company"
import { useToast } from "@/components/ui/use-toast"
import type { Company } from "@/types/company"

interface DeleteCompanyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  company: Company | null
  onSuccess: () => void
}

export function DeleteCompanyDialog({ open, onOpenChange, company, onSuccess }: DeleteCompanyDialogProps) {
  const { toast } = useToast()
  const [isDeleting, setIsDeleting] = useState(false)

  const handleDelete = async () => {
    if (!company) return
    setIsDeleting(true)

    const formData = new FormData()
    formData.append("id", company.id)

    try {
      const result = await deleteCompany(formData)
      if (result.success) {
        onOpenChange(false)
        toast({ title: "Empresa eliminada", description: `${company.name} ha sido removida del sistema.` })
        onSuccess()
      } else {
        toast({ title: "Error al eliminar", description: result.message || "No se pudo eliminar.", variant: "destructive" })
      }
    } catch {
      toast({ title: "Error", description: "No se pudo conectar con el servidor.", variant: "destructive" })
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-full bg-destructive/10">
              <AlertTriangleIcon className="h-5 w-5 text-destructive" />
            </div>
            <AlertDialogTitle className="text-lg">Eliminar Empresa</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-sm">
            ¿Estás seguro de eliminar <span className="font-bold text-foreground">{company?.name}</span>?
            Esta acción no se puede deshacer y eliminará todos los datos asociados.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row gap-2">
          <AlertDialogCancel asChild>
            <Button variant="outline" className="flex-1" disabled={isDeleting}>Cancelar</Button>
          </AlertDialogCancel>
          <AlertDialogAction asChild>
            <Button variant="destructive" className="flex-1" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? <><Loader2Icon className="h-4 w-4 mr-2 animate-spin" /> Eliminando...</> : <><Trash2Icon className="h-4 w-4 mr-2" /> Eliminar</>}
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
