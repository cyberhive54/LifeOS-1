"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"
import { CollapsibleSidebar } from "@/components/collapsible-sidebar"
import { BottomNav } from "@/components/bottom-nav"
import { AppHeader } from "@/components/app-header"
import { useSidebarState } from "@/components/sidebar-context"
import { SidebarProvider } from "@/components/sidebar-context"
import { GlobalModalProvider } from "@/components/global-modal-context"
import { GlobalMissingDataModal } from "@/components/global-missing-data-modal"

function AppLayoutContent({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const [userName, setUserName] = useState<string | undefined>()
  const [isLoading, setIsLoading] = useState(true)
  const { isCollapsed } = useSidebarState()

  useEffect(() => {
    const fetchUser = async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.push("/auth/login")
        return
      }

      const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).single()

      setUserName(profile?.full_name || user.email || undefined)
      setIsLoading(false)
    }

    fetchUser()
  }, [router])

  if (isLoading) {
    return null
  }

  return (
    <div className="flex w-screen h-screen overflow-hidden">
      <CollapsibleSidebar />

      <main
        className="flex-1 flex flex-col h-screen transition-all duration-300 ease-in-out overflow-hidden"
        style={{ marginLeft: isCollapsed ? "80px" : "256px" }}
      >
        <div className="flex items-center gap-2 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60 h-16 px-4 flex-shrink-0">
          <div className="flex-1" />
          <AppHeader userName={userName} />
        </div>

        <div className="flex-1 overflow-y-auto overflow-x-hidden pb-20 md:pb-6">{children}</div>
      </main>

      <BottomNav />
      <GlobalMissingDataModal />
    </div>
  )
}

export default function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <SidebarProvider>
      <GlobalModalProvider>
        <AppLayoutContent>{children}</AppLayoutContent>
      </GlobalModalProvider>
    </SidebarProvider>
  )
}
