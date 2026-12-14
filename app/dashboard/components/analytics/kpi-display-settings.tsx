"use client"

import { useEffect, useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"

interface Indicator {
  id: string
  label: string
  card: ReactNode
}

export function KpiDisplaySettings({ scope, indicators }: { scope: string; indicators: Indicator[] }) {
  const key = `veripest.dashboard.kpi.${scope}`
  const [hidden, setHidden] = useState<string[]>([])
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]")
      setHidden(Array.isArray(saved) ? saved.filter((value): value is string => typeof value === "string") : [])
    } catch {
      setHidden([])
    }
    setEditing(false)
  }, [key])

  function save(next: string[]) {
    setHidden(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      // The current view remains usable when browser storage is unavailable.
    }
  }

  return (
    <section className="space-y-3" aria-label="Indicadores del panel">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-muted-foreground">Indicadores del mes</h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={editing}
          aria-controls="dashboard-kpi-settings"
          onClick={() => setEditing(!editing)}
        >
          {editing ? "Cerrar edición" : "Elegir indicadores"}
        </Button>
      </div>
      {editing && (
        <fieldset id="dashboard-kpi-settings" className="space-y-3 rounded-xl border bg-card p-4">
          <legend className="sr-only">Indicadores visibles</legend>
          <p className="text-sm text-muted-foreground">Tu selección se guarda en este navegador.</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {indicators.map(({ id, label }) => (
              <label key={id} className="inline-flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={!hidden.includes(id)}
                  onChange={(event) => save(event.target.checked ? hidden.filter((item) => item !== id) : [...hidden, id])}
                />
                {label}
              </label>
            ))}
          </div>
          {hidden.length > 0 && (
            <Button type="button" variant="ghost" size="sm" onClick={() => save([])}>Restablecer indicadores</Button>
          )}
        </fieldset>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 [&>*]:min-w-0">
        {indicators.filter(({ id }) => !hidden.includes(id)).map(({ id, card }) => (
          <div key={id} className="[&>*]:h-full">{card}</div>
        ))}
      </div>
    </section>
  )
}
