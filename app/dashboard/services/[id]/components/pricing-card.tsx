"use client"

import { Card } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { DollarSign } from "lucide-react"

interface PricingCardProps {
  servicePrice: number | null
  additionalCosts: number | null
}

export function PricingCard({ servicePrice, additionalCosts }: PricingCardProps) {
  if (!servicePrice && !additionalCosts) return null

  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4 flex items-center gap-2">
        <DollarSign className="h-4 w-4" />
        Precios
      </h2>
      <div className="space-y-3">
        {!!servicePrice && (
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Precio del servicio</span>
            <span className="font-semibold text-lg">${Number(servicePrice).toLocaleString("es-CL")}</span>
          </div>
        )}
        {!!additionalCosts && (
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Costos adicionales</span>
            <span className="font-medium">${Number(additionalCosts).toLocaleString("es-CL")}</span>
          </div>
        )}
        {!!(servicePrice && additionalCosts) && (
          <>
            <Separator />
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Total</span>
              <span className="font-bold text-xl text-[#2c3e50]">
                ${(Number(servicePrice) + Number(additionalCosts)).toLocaleString("es-CL")}
              </span>
            </div>
          </>
        )}
      </div>
    </Card>
  )
}
