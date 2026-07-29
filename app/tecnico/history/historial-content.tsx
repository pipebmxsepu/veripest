"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { ChevronRight, ChevronLeft, Clock, MapPin, Search } from "lucide-react"

const STATUS_MAP: Record<string, { label: string; dot: string }> = {
  completed: { label: "Completado", dot: "bg-[#52b788]" },
  cancelled: { label: "Cancelado", dot: "bg-red-400" },
  pending_validation: { label: "Pendiente validación", dot: "bg-amber-400" },
}

export function HistorialContent({ services }: { services: any[] }) {
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")

  const filtered = useMemo(() => {
    return services.filter((s) => {
      const matchesSearch = !search ||
        s.client?.client_name?.toLowerCase().includes(search.toLowerCase()) ||
        s.location?.location_name?.toLowerCase().includes(search.toLowerCase())
      const matchesStatus = statusFilter === "all" || s.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [services, search, statusFilter])

  return (
    <div className="min-h-screen bg-[#f5f5f0] pb-20">
      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        <div className="flex items-center gap-3">
          <Link href="/tecnico" className="p-2 -ml-2 rounded-lg hover:bg-[#1b263b]/5 transition-colors">
            <ChevronLeft className="h-5 w-5 text-[#1b263b]" />
          </Link>
          <h1 className="text-[#1b263b] font-semibold text-lg">Historial de servicios</h1>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#1b263b]/30" />
          <input
            type="text"
            placeholder="Buscar por cliente o ubicación..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white rounded-xl pl-10 pr-4 py-3 text-sm border border-[#1b263b]/10 focus:outline-none focus:border-[#1b263b]/30"
          />
        </div>

        {/* Status filter */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            { value: "all", label: "Todos" },
            { value: "completed", label: "Completados" },
            { value: "cancelled", label: "Cancelados" },
            { value: "pending_validation", label: "Pendientes" },
          ].map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                statusFilter === f.value
                  ? "bg-[#1b263b] text-white"
                  : "bg-white text-[#1b263b]/60 border border-[#1b263b]/10"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Results */}
        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl px-4 py-12 text-center shadow-sm">
            <p className="text-sm text-[#1b263b]/50">Sin servicios en el historial</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((service) => {
              const cfg = STATUS_MAP[service.status] ?? STATUS_MAP.completed
              return (
                <Link key={service.id} href={`/tecnico/service/${service.id}`}>
                  <div className="bg-white rounded-2xl px-4 py-3 flex items-center gap-3 shadow-sm active:scale-[0.98] transition-transform">
                    <span className={`flex-shrink-0 h-2.5 w-2.5 rounded-full ${cfg.dot}`} />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-[#1b263b] text-sm truncate">
                        {service.client?.client_name}
                      </p>
                      <p className="text-xs text-[#1b263b]/50 truncate">{service.location?.location_name}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="flex items-center gap-1 text-[10px] text-[#1b263b]/40">
                          <Clock className="h-3 w-3" />
                          {new Date(service.scheduled_date + "T12:00:00").toLocaleDateString("es-CL", { day: "numeric", month: "short" })}
                          {service.scheduled_time && ` ${service.scheduled_time}`}
                        </span>
                        {service.location?.address && (
                          <span className="flex items-center gap-1 text-[10px] text-[#1b263b]/40 truncate">
                            <MapPin className="h-3 w-3 flex-shrink-0" />
                            <span className="truncate">{service.location.address}</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex-shrink-0 text-right">
                      <span className="inline-block text-[10px] font-medium text-[#1b263b]/50 bg-[#1b263b]/5 rounded-full px-2 py-0.5">
                        {cfg.label}
                      </span>
                      <ChevronRight className="h-4 w-4 text-[#1b263b]/30 mt-1 ml-auto" />
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
