"use client"

import { useEffect, useRef } from "react"
import QRCode from "qrcode"

interface QRCodeGeneratorProps {
  value: string
  size?: number
  deviceNumber?: string
  deviceType?: string
  showLabel?: boolean
}

export function QRCodeGenerator({
  value,
  size = 150,
  deviceNumber,
  deviceType,
  showLabel = true,
}: QRCodeGeneratorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (canvasRef.current && value) {
      QRCode.toCanvas(canvasRef.current, value, {
        width: size,
        margin: 2,
        color: {
          dark: "#000000",
          light: "#ffffff",
        },
      })
    }
  }, [value, size])

  return (
    <div className="flex flex-col items-center gap-2 p-4 bg-white rounded-lg">
      <canvas ref={canvasRef} />
      {showLabel && (
        <div className="text-center">
          <p className="font-bold text-black text-lg">#{deviceNumber}</p>
          {deviceType && <p className="text-sm text-gray-600">{deviceType}</p>}
          <p className="text-xs text-gray-400 mt-1 font-mono">{value}</p>
        </div>
      )}
    </div>
  )
}
