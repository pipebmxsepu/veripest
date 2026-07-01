import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function GET(request: Request, { params }: { params: Promise<{ locationId: string }> }) {
  try {
    const { locationId } = await params
    const supabase = await createClient()

    // Get configured services for this location
    const { data: configuredServices } = await supabase
      .from("client_location_services")
      .select("service_category")
      .eq("location_id", locationId)
      .eq("is_active", true)

    if (!configuredServices || configuredServices.length === 0) {
      return NextResponse.json({ incompleteServices: [] })
    }

    const incompleteServices: string[] = []

    for (const service of configuredServices) {
      const category = service.service_category

      if (category === "desratizacion" || category === "desinsectacion") {
        // Check if there are devices for this service
        const { data: devices } = await supabase
          .from("client_location_devices")
          .select("id")
          .eq("location_id", locationId)
          .eq("is_active", true)
          .limit(1)

        if (!devices || devices.length === 0) {
          incompleteServices.push(category)
        }
      } else {
        // Check if there are zones registered for this service
        const { data: zones } = await supabase
          .from("client_location_services")
          .select("location_zones(id)")
          .eq("location_id", locationId)
          .eq("service_category", category)
          .eq("is_active", true)
          .limit(1)

        if (!zones || zones.length === 0) {
          incompleteServices.push(category)
        }
      }
    }

    return NextResponse.json({ incompleteServices })
  } catch (error) {
    console.error("Error checking incomplete services:", error)
    return NextResponse.json({ incompleteServices: [] }, { status: 500 })
  }
}
