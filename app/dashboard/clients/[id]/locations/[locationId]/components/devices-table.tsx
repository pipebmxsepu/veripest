"use client"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Edit, Trash2 } from "lucide-react"
import Link from "next/link"
import { MapPin } from "lucide-react" // Import MapPin here

interface DevicesTableProps {
  devices: any[]
  selectedDevices: string[]
  clientId: string
  locationId: string
  onEdit?: (device: any) => void
  onDelete?: (device: any) => void
  onSelectionChange?: (deviceIds: string[]) => void
}

export function DevicesTable({
  devices,
  selectedDevices,
  clientId,
  locationId,
  onEdit,
  onDelete,
  onSelectionChange,
}: DevicesTableProps) {
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      onSelectionChange?.(devices.map((d) => d.id))
    } else {
      onSelectionChange?.([])
    }
  }

  const handleSelectDevice = (deviceId: string, checked: boolean) => {
    if (checked) {
      onSelectionChange?.([...selectedDevices, deviceId])
    } else {
      onSelectionChange?.(selectedDevices.filter((id) => id !== deviceId))
    }
  }

  const allSelected = devices.length > 0 && selectedDevices.length === devices.length
  const someSelected = selectedDevices.length > 0 && selectedDevices.length < devices.length

  const formatDeviceNumber = (number: string | number): string => {
    if (typeof number === "number") {
      return number.toString().padStart(3, "0")
    }
    if (number.includes("-") || number.length > 3) {
      return number
    }
    return number.padStart(3, "0")
  }

  const formatCategory = (category: string): string => {
    if (!category) return "N/A"
    const categoryMap: Record<string, string> = {
      desratizacion: "Desratización",
      desinsectacion: "Desinsectación",
      control_aves: "Control de Aves",
      higienizado: "Higienizado",
      sanitizacion: "Sanitización",
      exclusion_plagas: "Exclusión de Plagas",
    }
    return categoryMap[category.toLowerCase()] || category
  }

  if (devices.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground border rounded-lg">
        <MapPin className="h-12 w-12 mx-auto mb-2 opacity-50" />
        <p>No hay dispositivos registrados</p>
        <p className="text-sm">Agrega dispositivos para comenzar a registrar servicios</p>
      </div>
    )
  }

  return (
    <div className="border rounded-lg overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12">
              <Checkbox
                checked={allSelected}
                onCheckedChange={handleSelectAll}
                aria-label="Seleccionar todos"
                className={someSelected ? "data-[state=checked]:bg-primary/50" : ""}
              />
            </TableHead>
            <TableHead>N° Unidad</TableHead>
            <TableHead>Tipo de Dispositivo</TableHead>
            <TableHead>Zona</TableHead>
            <TableHead>Piso</TableHead>
            <TableHead>Categoría</TableHead>
            <TableHead className="text-right">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {devices.map((device) => (
            <TableRow key={device.id} className="group">
              <TableCell onClick={(e) => e.stopPropagation()}>
                <Checkbox
                  checked={selectedDevices.includes(device.id)}
                  onCheckedChange={(checked) => handleSelectDevice(device.id, checked as boolean)}
                  aria-label={`Seleccionar dispositivo ${device.device_number}`}
                />
              </TableCell>
              <TableCell className="font-medium">
                <Link
                  href={`/dashboard/clients/${clientId}/locations/${locationId}/devices/${device.id}`}
                  className="hover:text-primary transition-colors"
                >
                  {formatDeviceNumber(device.device_number)}
                </Link>
              </TableCell>
              <TableCell>
                <Link
                  href={`/dashboard/clients/${clientId}/locations/${locationId}/devices/${device.id}`}
                  className="hover:text-primary transition-colors"
                >
                  {device.device_types?.name || "Sin tipo"}
                </Link>
              </TableCell>
              <TableCell>
                <Link
                  href={`/dashboard/clients/${clientId}/locations/${locationId}/devices/${device.id}`}
                  className="hover:text-primary transition-colors"
                >
                  {device.location_zones?.name || device.zone || "-"}
                </Link>
              </TableCell>
              <TableCell>
                <Link
                  href={`/dashboard/clients/${clientId}/locations/${locationId}/devices/${device.id}`}
                  className="hover:text-primary transition-colors"
                >
                  {device.floor_level || "-"}
                </Link>
              </TableCell>
              <TableCell>
                <Badge variant="outline">{formatCategory(device.device_types?.service_category)}</Badge>
              </TableCell>
              <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button variant="ghost" size="sm" onClick={() => onEdit?.(device)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete?.(device)}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
