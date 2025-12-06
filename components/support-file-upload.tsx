"use client"

import React, { useCallback, useState } from "react"
import { useDropzone } from "react-dropzone"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Upload, X, File, FileText, FileImage, FileVideo, FileAudio, AlertCircle, CheckCircle2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { toast } from "@/hooks/use-toast"

interface FileWithPreview extends File {
  preview?: string
  id: string
  uploadProgress?: number
  uploadStatus?: "pending" | "uploading" | "success" | "error"
  error?: string
}

interface SupportFileUploadProps {
  onFilesChange: (files: FileWithPreview[]) => void
  maxFiles?: number
  maxSize?: number // en bytes
  acceptedTypes?: string[]
  className?: string
}

const ACCEPTED_FILE_TYPES = {
  "image/*": [".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg"],
  "application/pdf": [".pdf"],
  "application/msword": [".doc"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "application/vnd.ms-excel": [".xls"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
  "text/plain": [".txt"],
  "text/csv": [".csv"],
  "application/zip": [".zip"],
  "application/x-rar-compressed": [".rar"],
  "application/x-7z-compressed": [".7z"],
}

const getFileIcon = (file: File) => {
  const type = file.type.toLowerCase()

  if (type.startsWith("image/")) return FileImage
  if (type.startsWith("video/")) return FileVideo
  if (type.startsWith("audio/")) return FileAudio
  if (type.includes("pdf") || type.includes("document") || type.includes("text")) return FileText

  return File
}

const formatFileSize = (bytes: number) => {
  if (bytes === 0) return "0 Bytes"
  const k = 1024
  const sizes = ["Bytes", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
}

export function SupportFileUpload({
  onFilesChange,
  maxFiles = 5,
  maxSize = 10 * 1024 * 1024, // 10MB por defecto
  acceptedTypes = Object.keys(ACCEPTED_FILE_TYPES),
  className,
}: SupportFileUploadProps) {
  const [files, setFiles] = useState<FileWithPreview[]>([])
  const [isDragActive, setIsDragActive] = useState(false)

  const onDrop = useCallback(
    (acceptedFiles: File[], rejectedFiles: any[]) => {
      // Procesar archivos rechazados
      if (rejectedFiles.length > 0) {
        rejectedFiles.forEach(({ file, errors }) => {
          errors.forEach((error: any) => {
            let message = "Error al procesar archivo"

            switch (error.code) {
              case "file-too-large":
                message = `${file.name} es muy grande. Máximo ${formatFileSize(maxSize)}`
                break
              case "file-invalid-type":
                message = `${file.name} no es un tipo de archivo válido`
                break
              case "too-many-files":
                message = `Máximo ${maxFiles} archivos permitidos`
                break
              default:
                message = `Error con ${file.name}: ${error.message}`
            }

            toast({
              title: "Error de archivo",
              description: message,
              variant: "destructive",
            })
          })
        })
      }

      // Procesar archivos aceptados
      const newFiles: FileWithPreview[] = acceptedFiles.map((file) => {
        const fileWithPreview = Object.assign(file, {
          id: Math.random().toString(36).substring(2),
          uploadProgress: 0,
          uploadStatus: "pending" as const,
        })

        // Crear preview para imágenes
        if (file.type.startsWith("image/")) {
          fileWithPreview.preview = URL.createObjectURL(file)
        }

        return fileWithPreview
      })

      const updatedFiles = [...files, ...newFiles].slice(0, maxFiles)
      setFiles(updatedFiles)
      onFilesChange(updatedFiles)

      // Simular upload para cada archivo nuevo
      newFiles.forEach((file) => {
        simulateUpload(file.id)
      })
    },
    [files, maxFiles, maxSize, onFilesChange],
  )

  const simulateUpload = (fileId: string) => {
    setFiles((prev) =>
      prev.map((file) =>
        file.id === fileId ? { ...file, uploadStatus: "uploading" as const, uploadProgress: 0 } : file,
      ),
    )

    // Simular progreso de upload
    const interval = setInterval(() => {
      setFiles((prev) => {
        const file = prev.find((f) => f.id === fileId)
        if (!file || file.uploadProgress === undefined) {
          clearInterval(interval)
          return prev
        }

        const newProgress = Math.min(file.uploadProgress + Math.random() * 30, 100)

        if (newProgress >= 100) {
          clearInterval(interval)
          return prev.map((f) =>
            f.id === fileId ? { ...f, uploadProgress: 100, uploadStatus: "success" as const } : f,
          )
        }

        return prev.map((f) => (f.id === fileId ? { ...f, uploadProgress: newProgress } : f))
      })
    }, 200)
  }

  const removeFile = (fileId: string) => {
    setFiles((prev) => {
      const file = prev.find((f) => f.id === fileId)
      if (file?.preview) {
        URL.revokeObjectURL(file.preview)
      }
      const updatedFiles = prev.filter((f) => f.id !== fileId)
      onFilesChange(updatedFiles)
      return updatedFiles
    })
  }

  const {
    getRootProps,
    getInputProps,
    isDragActive: dropzoneActive,
  } = useDropzone({
    onDrop,
    accept: acceptedTypes.reduce(
      (acc, type) => {
        acc[type] = ACCEPTED_FILE_TYPES[type as keyof typeof ACCEPTED_FILE_TYPES] || []
        return acc
      },
      {} as Record<string, string[]>,
    ),
    maxSize,
    maxFiles: maxFiles - files.length,
    onDragEnter: () => setIsDragActive(true),
    onDragLeave: () => setIsDragActive(false),
    onDropAccepted: () => setIsDragActive(false),
    onDropRejected: () => setIsDragActive(false),
  })

  // Cleanup previews on unmount
  React.useEffect(() => {
    return () => {
      files.forEach((file) => {
        if (file.preview) {
          URL.revokeObjectURL(file.preview)
        }
      })
    }
  }, [])

  return (
    <div className={cn("space-y-2", className)}>
      {/* Dropzone - Ultra compacto para laptops */}
      <Card
        className={cn(
          "border-2 border-dashed transition-colors cursor-pointer",
          isDragActive || dropzoneActive
            ? "border-primary bg-primary/5"
            : "border-muted-foreground/25 hover:border-muted-foreground/50",
        )}
      >
        <CardContent className="p-3">
          <div {...getRootProps()} className="text-center">
            <input {...getInputProps()} />
            <Upload className="mx-auto h-6 w-6 text-muted-foreground mb-2" />
            <div className="space-y-1">
              <p className="text-sm font-medium">
                {isDragActive || dropzoneActive ? "Suelta los archivos aquí..." : "Arrastra archivos o haz clic"}
              </p>
              <p className="text-xs text-muted-foreground">
                Máx {maxFiles} archivos, {formatFileSize(maxSize)} c/u
              </p>
              <p className="text-xs text-muted-foreground hidden sm:block">PDF, Word, Excel, imágenes, ZIP</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Lista de archivos - Grid responsivo */}
      {files.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-medium">
            Archivos ({files.length}/{maxFiles})
          </h4>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {files.map((file) => {
              const FileIcon = getFileIcon(file)

              return (
                <Card key={file.id} className="p-2">
                  <div className="flex items-center gap-2">
                    {/* Preview o icono - Más pequeño */}
                    <div className="flex-shrink-0">
                      {file.preview ? (
                        <img
                          src={file.preview || "/placeholder.svg"}
                          alt={file.name}
                          className="h-8 w-8 rounded object-cover"
                        />
                      ) : (
                        <div className="h-8 w-8 rounded bg-muted flex items-center justify-center">
                          <FileIcon className="h-4 w-4 text-muted-foreground" />
                        </div>
                      )}
                    </div>

                    {/* Información del archivo - Compacta */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1 mb-0.5">
                        <p className="text-xs font-medium truncate max-w-[120px] sm:max-w-[150px]">{file.name}</p>
                        <Badge variant="secondary" className="text-xs px-1 py-0 h-4">
                          {formatFileSize(file.size)}
                        </Badge>
                        {file.uploadStatus === "success" && <CheckCircle2 className="h-3 w-3 text-green-500" />}
                        {file.uploadStatus === "error" && <AlertCircle className="h-3 w-3 text-red-500" />}
                      </div>

                      {/* Barra de progreso - Más compacta */}
                      {file.uploadStatus === "uploading" && file.uploadProgress !== undefined && (
                        <div className="space-y-0.5">
                          <Progress value={file.uploadProgress} className="h-1" />
                          <p className="text-xs text-muted-foreground">{Math.round(file.uploadProgress)}%</p>
                        </div>
                      )}

                      {file.uploadStatus === "success" && <p className="text-xs text-green-600">Subido</p>}

                      {file.uploadStatus === "error" && (
                        <p className="text-xs text-red-600 truncate max-w-[100px]">
                          Error: {file.error || "Desconocido"}
                        </p>
                      )}
                    </div>

                    {/* Botón eliminar - Más pequeño */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeFile(file.id)}
                      className="flex-shrink-0 h-6 w-6 p-0"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                </Card>
              )
            })}
          </div>
        </div>
      )}

      {/* Información adicional - Más compacta */}
      {files.length >= maxFiles && <p className="text-xs text-amber-600">Límite de {maxFiles} archivos alcanzado.</p>}
    </div>
  )
}
