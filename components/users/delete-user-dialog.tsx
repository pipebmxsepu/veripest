"use client"

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { TrashIcon, AlertTriangleIcon, Loader2Icon } from "lucide-react"
import type { UserWithDetails } from "@/types/users"

interface DeleteUserDialogProps {
  user: UserWithDetails | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDelete: (user: UserWithDetails) => void
}

export function DeleteUserDialog({ user, open, onOpenChange, onDelete }: DeleteUserDialogProps) {
  if (!user) return null

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-full bg-destructive/10">
              <AlertTriangleIcon className="h-5 w-5 text-destructive" />
            </div>
            <AlertDialogTitle className="text-lg">Eliminar Usuario</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-sm">
            ¿Estás seguro de eliminar a <span className="font-bold text-foreground">{user.full_name || user.email}</span>?
            Esta acción no se puede deshacer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row gap-2">
          <AlertDialogCancel asChild>
            <Button variant="outline" className="flex-1">Cancelar</Button>
          </AlertDialogCancel>
          <AlertDialogAction asChild>
            <Button variant="destructive" className="flex-1" onClick={() => onDelete(user)}>
              <TrashIcon className="h-4 w-4 mr-2" /> Eliminar
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
