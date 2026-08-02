"use client"

import { useState, useRef } from "react"
import { InventoryAlertsPanel } from "./inventory-alerts-panel"
import { TransfersDialog } from "./transfers-dialog"
import type { InventoryProduct } from "@/types/operational"

interface InventoryAlertsWithTransferProps {
  products: InventoryProduct[]
}

export function InventoryAlertsWithTransfer({ products }: InventoryAlertsWithTransferProps) {
  const [transferOpen, setTransferOpen] = useState(false)

  const handleTransferRequest = (productId: string) => {
    // The transfers dialog doesn't support pre-filling yet, so we just open it
    // TODO: Add pre-selected product support to TransfersDialog
    setTransferOpen(true)
  }

  return (
    <div>
      <InventoryAlertsPanel onTransferRequest={handleTransferRequest} />
      <TransfersDialog products={products} trigger={false} openExternally={transferOpen} onOpenChange={setTransferOpen} />
    </div>
  )
}
