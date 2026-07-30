"use client"

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { KeyIcon, AlertTriangleIcon, MailIcon } from "lucide-react"
import type { UserWithDetails } from "@/types/users"

interface ResetPasswordDialogProps {
  user: UserWithDetails | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onReset: (user: UserWithDetails) => void
}

export function ResetPasswordDialog({ user, open, onOpenChange, onReset }: ResetPasswordDialogProps) {
  if (!user) return null

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-full bg-blue-100 dark:bg-blue-900/30">
              <KeyIcon className="h-5 w-5 text-blue-600" />
            </div>
            <AlertDialogTitle className="text-lg">Resetear Contraseña</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-sm">
            Se enviará un email de recuperación a <span className="font-bold text-foreground">{user.email}</span> con instrucciones para crear una nueva contraseña.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row gap-2">
          <AlertDialogCancel asChild>
            <Button variant="outline" className="flex-1">Cancelar</Button>
          </AlertDialogCancel>
          <AlertDialogAction asChild>
            <Button className="flex-1 bg-blue-600 hover:bg-blue-700 text-white" onClick={() => onReset(user)}>
              <MailIcon className="h-4 w-4 mr-2" /> Enviar Email
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
