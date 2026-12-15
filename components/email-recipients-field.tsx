"use client"

import { useId } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function EmailRecipientsField({ label, value, onChange, disabled }: {
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="text"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        aria-describedby={`${id}-hint`}
        placeholder="nombre@empresa.cl"
        maxLength={4000}
        value={value}
        onChange={event => onChange(event.target.value)}
        disabled={disabled}
      />
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">Separa varios correos con comas.</p>
    </div>
  )
}
