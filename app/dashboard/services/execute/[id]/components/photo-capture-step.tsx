"use client"

import type React from "react"

import { useState, useRef } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Camera, X, ImageIcon, CheckCircle2 } from "lucide-react"
import { toast } from "sonner"

interface PhotoCaptureStepProps {
  executionId: string
  onComplete: () => void
}

type PhotoType = "before" | "during" | "after"

interface PhotoSet {
  before: string[]
  during: string[]
  after: string[]
}

export function PhotoCaptureStep({ executionId, onComplete }: PhotoCaptureStepProps) {
  const [photos, setPhotos] = useState<PhotoSet>({
    before: [],
    during: [],
    after: [],
  })
  const [activeTab, setActiveTab] = useState<PhotoType>("before")
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    setUploading(true)

    for (const file of Array.from(files)) {
      // In production, you would upload to Supabase Storage or similar
      // For now, we'll create a local URL
      const url = URL.createObjectURL(file)

      // Add to local state
      setPhotos((prev) => ({
        ...prev,
        [activeTab]: [...prev[activeTab], url],
      }))

      // In production:
      // const result = await uploadExecutionPhoto(executionId, activeTab, uploadedUrl)
    }

    setUploading(false)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
    toast.success(`${files.length} foto(s) agregada(s)`)
  }

  const removePhoto = (type: PhotoType, index: number) => {
    setPhotos((prev) => ({
      ...prev,
      [type]: prev[type].filter((_, i) => i !== index),
    }))
  }

  const totalPhotos = photos.before.length + photos.during.length + photos.after.length

  const tabConfig: { value: PhotoType; label: string; description: string }[] = [
    { value: "before", label: "Antes", description: "Estado inicial" },
    { value: "during", label: "Durante", description: "Proceso de trabajo" },
    { value: "after", label: "Después", description: "Resultado final" },
  ]

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
        <div>
          <p className="font-medium">Evidencia Fotográfica</p>
          <p className="text-sm text-muted-foreground">{totalPhotos} foto(s) capturada(s)</p>
        </div>
        <div className="flex gap-2">
          {tabConfig.map((tab) => (
            <Badge
              key={tab.value}
              variant={photos[tab.value].length > 0 ? "default" : "outline"}
              className={photos[tab.value].length > 0 ? "bg-emerald-500" : ""}
            >
              {tab.label}: {photos[tab.value].length}
            </Badge>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as PhotoType)}>
        <TabsList className="grid w-full grid-cols-3">
          {tabConfig.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="relative">
              {tab.label}
              {photos[tab.value].length > 0 && (
                <CheckCircle2 className="h-3 w-3 text-emerald-500 absolute -top-1 -right-1" />
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        {tabConfig.map((tab) => (
          <TabsContent key={tab.value} value={tab.value} className="mt-4">
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">{tab.description}</p>

              {/* Photo Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {photos[tab.value].map((photo, index) => (
                  <div key={index} className="relative group aspect-square rounded-lg overflow-hidden border">
                    <img
                      src={photo || "/placeholder.svg"}
                      alt={`Foto ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      onClick={() => removePhoto(tab.value, index)}
                      className="absolute top-2 right-2 p-1 rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}

                {/* Upload Button */}
                <label className="aspect-square rounded-lg border-2 border-dashed flex flex-col items-center justify-center cursor-pointer hover:bg-muted/50 transition-colors">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    capture="environment"
                    onChange={handleFileSelect}
                    className="hidden"
                    disabled={uploading}
                  />
                  {uploading ? (
                    <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
                  ) : (
                    <>
                      <Camera className="h-8 w-8 text-muted-foreground mb-2" />
                      <span className="text-xs text-muted-foreground">Agregar foto</span>
                    </>
                  )}
                </label>
              </div>
            </div>
          </TabsContent>
        ))}
      </Tabs>

      {/* Info */}
      <Card className="border-blue-500/30 bg-blue-500/5">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <ImageIcon className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-blue-600">Recomendaciones</p>
              <ul className="text-muted-foreground mt-1 space-y-1">
                <li>• Capture fotos claras y bien iluminadas</li>
                <li>• Incluya fotos de áreas problemáticas</li>
                <li>• Documente el trabajo realizado</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Complete Button */}
      <div className="flex justify-end pt-4 border-t">
        <Button onClick={onComplete}>{totalPhotos === 0 ? "Continuar sin fotos" : "Continuar"}</Button>
      </div>
    </div>
  )
}
