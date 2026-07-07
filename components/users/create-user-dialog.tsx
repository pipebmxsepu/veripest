"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { PlusIcon, Loader2Icon, CheckIcon, ChevronsUpDownIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { createClient } from "@/lib/supabase/client"

interface Company {
  id: string
  name: string
  rut: string
  status: string
}

interface CreateUserDialogProps {
  onCreateUser: (formData: FormData) => Promise<void>
  isCreating: boolean
}

export function CreateUserDialog({ onCreateUser, isCreating }: CreateUserDialogProps) {
  const [open, setOpen] = useState(false)
  const [role, setRole] = useState<string>("")
  const [companyId, setCompanyId] = useState<string>("")
  const [companyOpen, setCompanyOpen] = useState(false)
  const [companySearch, setCompanySearch] = useState("")

  const [companies, setCompanies] = useState<Company[]>([])
  const [loadingCompanies, setLoadingCompanies] = useState(false)

  useEffect(() => {
    if (open) {
      loadCompanies()
    }
  }, [open])

  const loadCompanies = async () => {
    setLoadingCompanies(true)
    try {
      const supabase = await createClient()
      const { data, error } = await supabase
        .from("companies")
        .select("id, name, rut, status")
        .eq("status", "active")
        .order("name")

      if (error) {
        console.error("[v0] Error loading companies:", error)
        return
      }

      console.log("[v0] Loaded companies:", data?.length || 0)
      setCompanies(data || [])
    } catch (error) {
      console.error("[v0] Unexpected error loading companies:", error)
    } finally {
      setLoadingCompanies(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)

    if (companyId) {
      formData.set("company_id", companyId)
    }

    await onCreateUser(formData)
    setOpen(false)
    setRole("")
    setCompanyId("")
    setCompanySearch("")
  }

  const showCompanySelect = role === "company_admin" || role === "technician"

  const selectedCompany = companies.find((c) => c.id === companyId)

  const filteredCompanies = companies.filter((company) => {
    const searchLower = companySearch.toLowerCase()
    return company.name.toLowerCase().includes(searchLower) || company.rut.toLowerCase().includes(searchLower)
  })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl w-full sm:w-auto">
          <PlusIcon className="mr-2 h-4 w-4" />
          Crear Usuario
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px] rounded-2xl">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Crear Nuevo Usuario</DialogTitle>
            <DialogDescription>Completa los datos del nuevo usuario del sistema</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="usuario@ejemplo.com"
                required
                className="rounded-xl"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="password">Contraseña *</Label>
              <Input
                id="password"
                name="password"
                type="password"
                placeholder="••••••••"
                required
                minLength={6}
                className="rounded-xl"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="full_name">Nombre Completo</Label>
              <Input id="full_name" name="full_name" placeholder="Juan Pérez" className="rounded-xl" />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="phone">Teléfono</Label>
              <Input id="phone" name="phone" type="tel" placeholder="+56 9 1234 5678" className="rounded-xl" />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="role">Rol *</Label>
              <Select name="role" value={role} onValueChange={setRole} required>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Selecciona un rol" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="global_admin">Global Admin</SelectItem>
                  <SelectItem value="company_admin">Admin Empresa</SelectItem>
                  <SelectItem value="technician">Técnico</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {showCompanySelect && (
              <div className="grid gap-2">
                <Label htmlFor="company_id">Empresa *</Label>
                <Popover open={companyOpen} onOpenChange={setCompanyOpen} modal={true}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      role="combobox"
                      aria-expanded={companyOpen}
                      className="w-full justify-between rounded-xl bg-transparent"
                      disabled={loadingCompanies}
                    >
                      {loadingCompanies ? (
                        <>
                          <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                          Cargando empresas...
                        </>
                      ) : selectedCompany ? (
                        <span className="truncate">{selectedCompany.name}</span>
                      ) : (
                        "Buscar empresa..."
                      )}
                      <ChevronsUpDownIcon className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    className="w-[460px] p-0 rounded-xl"
                    align="start"
                    onInteractOutside={(e) => {
                      const target = e.target as HTMLElement
                      if (target.closest('[role="combobox"]') || target.closest("[cmdk-root]")) {
                        e.preventDefault()
                      }
                    }}
                    style={{ zIndex: 9999 }}
                  >
                    <Command shouldFilter={false}>
                      <CommandInput
                        placeholder="Buscar por nombre o RUT..."
                        className="h-9"
                        value={companySearch}
                        onValueChange={setCompanySearch}
                      />
                      <CommandList>
                        <CommandEmpty>
                          {companies.length === 0 ? "No hay empresas registradas" : "No se encontraron empresas"}
                        </CommandEmpty>
                        <CommandGroup>
                          {filteredCompanies.map((company) => (
                            <CommandItem
                              key={company.id}
                              value={company.id}
                              onSelect={() => {
                                setCompanyId(company.id)
                                setCompanyOpen(false)
                                setCompanySearch("")
                              }}
                              className="cursor-pointer"
                            >
                              <div className="flex items-center justify-between w-full">
                                <div className="flex flex-col">
                                  <span className="font-medium">{company.name}</span>
                                  <span className="text-xs text-muted-foreground">RUT: {company.rut}</span>
                                </div>
                                <CheckIcon
                                  className={cn(
                                    "ml-2 h-4 w-4 flex-shrink-0",
                                    companyId === company.id ? "opacity-100" : "opacity-0",
                                  )}
                                />
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                {companies.length === 0 && !loadingCompanies && (
                  <p className="text-xs text-muted-foreground">No hay empresas activas. Crea una empresa primero.</p>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="rounded-xl">
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isCreating || (showCompanySelect && !companyId)}
              className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-xl"
            >
              {isCreating ? (
                <>
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                  Creando...
                </>
              ) : (
                "Crear Usuario"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
