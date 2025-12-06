console.log("DEBUG Server: lib/supabase/server.ts module loaded.")

import { createServerClient as supabaseCreateServerClient, type CookieOptions } from "@supabase/ssr"
import { cookies as nextCookies } from "next/headers"

export { supabaseCreateServerClient as createServerClient }

export function createClient() {
  const cookieStore = nextCookies()

  console.log("DEBUG Server: Acquired cookieStore. Type:", typeof cookieStore, "Is null:", cookieStore === null)

  if (typeof cookieStore !== "object" || cookieStore === null || typeof (cookieStore as any).get !== "function") {
    console.error("CRITICAL ERROR: cookieStore.get is NOT a function! This is the root cause.", {
      typeOfCookieStore: typeof cookieStore,
      cookieStoreKeys: Object.keys(cookieStore || {}),
      hasGetMethod: typeof (cookieStore as any)?.get === "function",
    })
    throw new Error("Invalid cookieStore object from next/headers.cookies().")
  }
  console.log("DEBUG Server: cookieStore acquired successfully. Type of .get:", typeof (cookieStore as any).get)

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

  if (!supabaseUrl || !supabaseAnonKey) {
    console.error("ERROR: Supabase URL or Anon Key are missing in server-side createClient.")
    throw new Error("Missing Supabase environment variables on server.")
  }

  const client = supabaseCreateServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      get(name: string) {
        if (!cookieStore || typeof (cookieStore as any).get !== "function") {
          console.error(`ERROR: cookieStore is invalid in get() for cookie ${name} inside createServerClient options.`)
          return undefined
        }
        const value = (cookieStore as any).get(name)?.value
        return value
      },
      set(name: string, value: string, options: CookieOptions) {
        if (!cookieStore || typeof (cookieStore as any).set !== "function") {
          console.error(`ERROR: cookieStore is invalid in set() for cookie ${name} inside createServerClient options.`)
          return
        }
        try {
          ;(cookieStore as any).set({ name, value, ...options })
        } catch (error) {
          console.error(`Error setting server cookie ${name}:`, error)
        }
      },
      remove(name: string, options: CookieOptions) {
        if (!cookieStore || typeof (cookieStore as any).set !== "function") {
          console.error(
            `ERROR: cookieStore is invalid in remove() for cookie ${name} inside createServerClient options.`,
          )
          return
        }
        try {
          ;(cookieStore as any).set({ name, value: "", ...options })
        } catch (error) {
          console.error(`Error removing server cookie ${name}:`, error)
        }
      },
    },
  })

  return client
}
