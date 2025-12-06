"use client"

import type React from "react"

import { useState, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useToast } from "@/components/ui/use-toast"
import { uploadInvoicePDF } from "@/actions/upload"
import { UploadIcon, FileIcon, XIcon, Loader2Icon, CheckCircleIcon } from "lucide-react"

interface UploadPDFDialogProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  invoiceId: string
  invoiceNumber: string | null
  companyName: string
  onUploadComplete: () => void
}

export function UploadPDFDialog({
  isOpen,
  onOpenChange,
  invoiceId,
  invoiceNumber,
  companyName,
  onUploadComplete,
}: UploadPDFDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string>("")
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()

  const handleFileSelect = useCallback((file: File) => {
    setUploadError("")

    if (file.type !== "application/pdf") {
      setUploadError(`El archivo "${file.name}" no es un PDF válido. Solo se permiten archivos con extensión .pdf`)
      return
    }

    const fileSizeMB = file.size / 1024 / 1024
    if (fileSizeMB > 10) {
      setUploadError(
        `El archivo "${file.name}" pesa ${fileSizeMB.toFixed(2)}MB. El tamaño máximo permitido es 10MB. Por favor, comprime el archivo o selecciona uno más pequeño.`,
      )
      return
    }

    setSelectedFile(file)
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(false)
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setDragActive(false)

      const files = Array.from(e.dataTransfer.files)
      if (files.length > 0) {
        handleFileSelect(files[0])
      }
    },
    [handleFileSelect],
  )

  const clearSelectedFile = useCallback(() => {
    setSelectedFile(null)
    setDragActive(false)
    setUploadError("")
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }, [])

  const handleUpload = async () => {
    if (!selectedFile) return

    setIsUploading(true)
    setUploadError("")

    try {
      const formData = new FormData()
      formData.append("invoice_id", invoiceId)
      formData.append("pdf_file", selectedFile)

      const result = await uploadInvoicePDF(formData)

      if (result.success) {
        toast({
          title: "PDF subido exitosamente",
          description: result.message,
          variant: "success",
        })
        onUploadComplete()
        onOpenChange(false)
        clearSelectedFile()
      } else {
        setUploadError(result.message || "Error al subir el archivo")
      }
    } catch (error) {
      console.error("Error uploading PDF:", error)
      setUploadError("Error inesperado al subir el archivo")
    } finally {
      setIsUploading(false)
    }
  }

  const handleDialogClose = (open: boolean) => {
    if (!isUploading) {
      onOpenChange(open)
      if (!open) {
        clearSelectedFile()
      }
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleDialogClose}>
      <DialogContent className="max-w-2xl bg-white/95 backdrop-blur-xl border-0 shadow-2xl rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-[#212121]">Subir PDF de Factura</DialogTitle>
          <DialogDescription>
            Sube el PDF de la factura {invoiceNumber || "sin número"} de {companyName}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Error message */}
          {uploadError && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl">
              <div className="flex items-start">
                <XIcon className="h-5 w-5 text-red-600 mr-2 mt-0.5 flex-shrink-0" />
                <p className="text-red-800 text-sm">{uploadError}</p>
              </div>
            </div>
          )}

          {/* File upload area */}
          <div
            className={`
              border-2 border-dashed rounded-xl p-8 text-center transition-all duration-300 cursor-pointer
              ${
                dragActive
                  ? "border-blue-500 bg-blue-50 scale-105"
                  : selectedFile
                    ? "border-green-500 bg-green-50"
                    : uploadError
                      ? "border-red-300 bg-red-50"
                      : "border-slate-300 hover:border-slate-400 bg-slate-50 hover:bg-slate-100"
              }
            `}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => {
              if (!isUploading && !selectedFile) {
                fileInputRef.current?.click()
              }
            }}
          >
            {selectedFile ? (
              <div className="space-y-4">
                <div className="flex items-center justify-center">
                  <div className="p-4 rounded-xl bg-green-500/20">
                    <FileIcon className="h-8 w-8 text-green-600" />
                  </div>
                </div>
                <div>
                  <p className="font-medium text-green-900 text-lg">{selectedFile.name}</p>
                  <p className="text-sm text-green-600">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation()
                    clearSelectedFile()
                  }}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg px-3 py-1 text-xs"
                  disabled={isUploading}
                >
                  <XIcon className="h-4 w-4 mr-1" />
                  Quitar archivo
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-center">
                  <div
                    className={`p-4 rounded-xl transition-colors ${
                      dragActive ? "bg-blue-500/20" : uploadError ? "bg-red-200" : "bg-slate-200"
                    }`}
                  >
                    <UploadIcon
                      className={`h-8 w-8 transition-colors ${
                        dragActive ? "text-blue-600" : uploadError ? "text-red-600" : "text-slate-600"
                      }`}
                    />
                  </div>
                </div>
                <div>
                  <p className="font-medium text-slate-900 text-lg">
                    {dragActive ? "¡Suelta el archivo aquí!" : "Arrastra tu PDF aquí"}
                  </p>
                  <p className="text-sm text-slate-600 mt-1">o haz clic para seleccionar desde tu computadora</p>
                  <p className="text-xs text-slate-500 mt-2">Solo archivos PDF • Máximo 10MB</p>
                </div>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) handleFileSelect(file)
            }}
            disabled={isUploading}
          />

          {/* Action buttons */}
          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleDialogClose(false)}
              className="flex-1 rounded-xl"
              disabled={isUploading}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleUpload}
              disabled={!selectedFile || isUploading}
              className="flex-1 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white rounded-xl"
            >
              {isUploading ? (
                <>
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                  Subiendo...
                </>
              ) : (
                <>
                  <CheckCircleIcon className="mr-2 h-4 w-4" />
                  Subir PDF
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
