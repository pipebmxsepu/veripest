"use client"

import type React from "react"

import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Upload, Pen, Trash2 } from "lucide-react"
import Image from "next/image"

interface SignatureInputProps {
  value: string | null
  onChange: (file: File | null) => void
  label?: string
}

export function SignatureInput({ value, onChange, label = "Firma Digital" }: SignatureInputProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(value)
  const [isDrawing, setIsDrawing] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Validate file type
      if (!file.type.startsWith("image/")) {
        alert("Por favor selecciona una imagen válida (PNG o JPG)")
        return
      }

      // Validate file size (max 2MB)
      if (file.size > 2 * 1024 * 1024) {
        alert("La imagen no debe superar los 2MB")
        return
      }

      const reader = new FileReader()
      reader.onloadend = () => {
        setPreviewUrl(reader.result as string)
      }
      reader.readAsDataURL(file)
      onChange(file)
    }
  }

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    setIsDrawing(true)
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const rect = canvas.getBoundingClientRect()
    const x = "touches" in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left
    const y = "touches" in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top

    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return

    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const rect = canvas.getBoundingClientRect()
    const x = "touches" in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left
    const y = "touches" in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top

    ctx.lineTo(x, y)
    ctx.strokeStyle = "#000"
    ctx.lineWidth = 2
    ctx.lineCap = "round"
    ctx.stroke()
  }

  const stopDrawing = () => {
    setIsDrawing(false)
  }

  const clearCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setPreviewUrl(null)
    onChange(null)
  }

  const saveCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas) return

    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], "signature.png", { type: "image/png" })
        const reader = new FileReader()
        reader.onloadend = () => {
          setPreviewUrl(reader.result as string)
        }
        reader.readAsDataURL(file)
        onChange(file)
      }
    })
  }

  const clearSignature = () => {
    setPreviewUrl(null)
    onChange(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  return (
    <div className="space-y-2">
      <Label>{label}</Label>

      {previewUrl ? (
        <div className="space-y-2">
          <div className="relative w-full h-32 border rounded-lg overflow-hidden bg-white">
            <Image src={previewUrl || "/placeholder.svg"} alt="Firma" fill className="object-contain" />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={clearSignature} className="w-full bg-transparent">
            <Trash2 className="h-4 w-4 mr-2" />
            Eliminar Firma
          </Button>
        </div>
      ) : (
        <Tabs defaultValue="upload" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="upload">
              <Upload className="h-4 w-4 mr-2" />
              Subir Imagen
            </TabsTrigger>
            <TabsTrigger value="draw">
              <Pen className="h-4 w-4 mr-2" />
              Dibujar
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/jpg"
              onChange={handleFileUpload}
              className="hidden"
              id="signature-upload"
            />
            <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} className="w-full">
              <Upload className="h-4 w-4 mr-2" />
              Seleccionar Imagen
            </Button>
            <p className="text-xs text-muted-foreground text-center">PNG o JPG, máximo 2MB</p>
          </TabsContent>

          <TabsContent value="draw" className="space-y-2">
            <canvas
              ref={canvasRef}
              width={400}
              height={150}
              className="w-full border rounded-lg bg-white cursor-crosshair touch-none"
              onMouseDown={startDrawing}
              onMouseMove={draw}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              onTouchStart={startDrawing}
              onTouchMove={draw}
              onTouchEnd={stopDrawing}
            />
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={clearCanvas} className="flex-1 bg-transparent">
                <Trash2 className="h-4 w-4 mr-2" />
                Limpiar
              </Button>
              <Button type="button" onClick={saveCanvas} className="flex-1">
                Guardar Firma
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}
