"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Badge } from "@/components/ui/badge"
import { PlusIcon, Loader2Icon, CheckIcon, ChevronsUpDownIcon, UsersIcon, ShieldCheckIcon, WrenchIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { createClient } from "@/lib/supabase/client"

interface Company { id: string; name: string; rut: string; status: string }
interface PlanLimits { maxAdmins: number | null; maxTechnicians: number | null; planName: string | null }

interface CreateUserDialogProps {
  companies: Company[]
  onCreateUser: (formData: FormData) => Promise<void>
  isCreating: boolean
}

export function CreateUserDialog({ companies, onCreateUser, isCreating }: CreateUserDialogProps) {
  const [open, setOpen] = useState(false)
  const [role, setRole] = useState("")
  const [companyId, setCompanyId] = useState("")
  const [companyOpen, setCompanyOpen] = useState(false)
  const [companySearch, setCompanySearch] = useState("")
  const [planLimits, setPlanLimits] = useState<PlanLimits | null>(null)
  const [loadingLimits, setLoadingLimits] = useState(false)
  const [companiesList, setCompaniesList] = useState<Company[]>([])
  const [loadingCompanies, setLoadingCompanies] = useState(false)

  useEffect(() => { if (open) loadCompanies() }, [open])

  const loadCompanies = async () => {
    setLoadingCompanies(true)
    try {
      const supabase = await createClient()
      const { data } = await supabase.from("companies").select("id, name, rut, status").eq("status", "active").order("name")
      setCompaniesList(data || [])
    } catch {} finally { setLoadingCompanies(false) }
  }

  const fetchPlanLimits = async (cId: string) => {
    setLoadingLimits(true)
    try {
      const supabase = await createClient()
      const { data: sub } = await supabase
        .from("company_subscriptions").select("plan:plan_id(name, limits)")
        .eq("company_id", cId).eq("status", "active").single()
      const limits = sub?.plan?.limits as { max_admins: number | null; max_technicians: number | null } | null
      setPlanLimits({
        maxAdmins: limits?.max_admins ?? 2,
        maxTechnicians: limits?.max_technicians ?? 3,
        planName: sub?.plan?.name ?? null,
      })
    } catch { setPlanLimits({ maxAdmins: 2, maxTechnicians: 3, planName: null }) }
    finally { setLoadingLimits(false) }
  }

  useEffect(() => { if (companyId && (role === "company_admin" || role === "technician")) fetchPlanLimits(companyId) }, [companyId, role])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    if (companyId) formData.set("company_id", companyId)
    await onCreateUser(formData)
    setOpen(false); setRole(""); setCompanyId(""); setCompanySearch(""); setPlanLimits(null)
  }

  const showCompanySelect = role === "company_admin" || role === "technician"
  const selectedCompany = companiesList.find((c) => c.id === companyId)
  const filteredCompanies = companiesList.filter((c) => c.name.toLowerCase().includes(companySearch.toLowerCase()) || c.rut.toLowerCase().includes(companySearch.toLowerCase()))

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setRole(""); setCompanyId(""); setPlanLimits(null) } }}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white" size="sm">
          <PlusIcon className="h-4 w-4 mr-2" /> Crear Usuario
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <form onSubmit={handleSubmit}>
          <DialogHeader className="pb-4 border-b border-border">
            <DialogTitle className="text-lg font-bold">Nuevo Usuario</DialogTitle>
            <DialogDescription className="text-sm">Completa los datos para crear un nuevo usuario</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label className="text-xs font-medium">Email *</Label>
              <Input name="email" type="email" placeholder="usuario@ejemplo.com" required className="h-9" />
            </div>
            <div className="grid gap-2">
              <Label className="text-xs font-medium">Contraseña *</Label>
              <Input name="password" type="password" placeholder="Mínimo 6 caracteres" required minLength={6} className="h-9" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label className="text-xs font-medium">Nombre Completo</Label>
                <Input name="full_name" placeholder="Juan Pérez" className="h-9" />
              </div>
              <div className="grid gap-2">
                <Label className="text-xs font-medium">Teléfono</Label>
                <Input name="phone" type="tel" placeholder="+56 9 1234 5678" className="h-9" />
              </div>
            </div>
            <div className="grid gap-2">
              <Label className="text-xs font-medium">Rol *</Label>
              <Select name="role" value={role} onValueChange={setRole} required>
                <SelectTrigger className="h-9"><SelectValue placeholder="Selecciona un rol" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="global_admin">Global Admin</SelectItem>
                  <SelectItem value="company_admin">Admin Empresa</SelectItem>
                  <SelectItem value="technician">Técnico</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {showCompanySelect && (
              <div className="grid gap-2">
                <Label className="text-xs font-medium">Empresa *</Label>
                <Popover open={companyOpen} onOpenChange={setCompanyOpen} modal={true}>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="outline" role="combobox" className="w-full justify-between h-9" disabled={loadingCompanies}>
                      {loadingCompanies ? <><Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> Cargando...</> :
                        selectedCompany ? <span className="truncate">{selectedCompany.name}</span> : "Buscar empresa..."}
                      <ChevronsUpDownIcon className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[400px] p-0" align="start" style={{ zIndex: 9999 }}>
                    <Command shouldFilter={false}>
                      <CommandInput placeholder="Buscar por nombre o RUT..." className="h-9" value={companySearch} onValueChange={setCompanySearch} />
                      <CommandList>
                        <CommandEmpty>{companiesList.length === 0 ? "No hay empresas activas" : "No se encontraron empresas"}</CommandEmpty>
                        <CommandGroup>
                          {filteredCompanies.map((c) => (
                            <CommandItem key={c.id} value={c.id} onSelect={() => { setCompanyId(c.id); setCompanyOpen(false); setCompanySearch("") }} className="cursor-pointer">
                              <div className="flex items-center justify-between w-full">
                                <div><p className="font-medium text-sm">{c.name}</p><p className="text-xs text-muted-foreground">RUT: {c.rut}</p></div>
                                <CheckIcon className={cn("ml-2 h-4 w-4", companyId === c.id ? "opacity-100" : "opacity-0")} />
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                {companiesList.length === 0 && !loadingCompanies && (
                  <p className="text-xs text-muted-foreground">No hay empresas activas. Crea una empresa primero.</p>
                )}
              </div>
            )}

            {/* Plan Limits */}
            {showCompanySelect && companyId && (
              <div className="p-3 bg-muted/50 rounded-lg border">
                {loadingLimits ? (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2Icon className="h-3 w-3 animate-spin" /> Cargando límites del plan...
                  </div>
                ) : planLimits ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-medium">Plan: {planLimits.planName || "Sin plan"}</p>
                    </div>
                    <div className="flex gap-3">
                      <div className="flex items-center gap-1.5 text-xs">
                        <ShieldCheckIcon className="h-3 w-3 text-purple-600" />
                        <span className="text-muted-foreground">Admins:</span>
                        <Badge variant="outline" className="text-[10px] px-1 py-0">{planLimits.maxAdmins ?? "∞"}</Badge>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs">
                        <WrenchIcon className="h-3 w-3 text-green-600" />
                        <span className="text-muted-foreground">Técnicos:</span>
                        <Badge variant="outline" className="text-[10px] px-1 py-0">{planLimits.maxTechnicians ?? "∞"}</Badge>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} size="sm">Cancelar</Button>
            <Button type="submit" disabled={isCreating || (showCompanySelect && !companyId)} size="sm" className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white">
              {isCreating ? <><Loader2Icon className="h-4 w-4 mr-2 animate-spin" /> Creando...</> : "Crear Usuario"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
