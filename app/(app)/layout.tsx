"use client"

import type React from "react"
import { useState, useEffect, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { useRouter, usePathname } from "next/navigation"
import { CollapsibleSidebar } from "@/components/collapsible-sidebar"
import { BottomNav } from "@/components/bottom-nav"
import { AppHeader } from "@/components/app-header"
import { useSidebarState } from "@/components/sidebar-context"
import { SidebarProvider } from "@/components/sidebar-context"
import { GlobalModalProvider } from "@/components/global-modal-context"
import { MissingDataModal } from "@/components/day/missing-data-modal"
import { checkMissingDataAlert, getModalStatus } from "@/lib/missing-data-checker"

function AppLayoutContent({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [userName, setUserName] = useState<string | undefined>()
  const [isLoading, setIsLoading] = useState(true)
  const { isCollapsed } = useSidebarState()
  const [missingDataAlert, setMissingDataAlert] = useState<any>(null)
  const [showMissingModal, setShowMissingModal] = useState(false)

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

  // Check for missing data on all logged-in pages
  const checkAndShowMissingDataModal = useCallback(async () => {
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      
      if (!user) return

      const alert = await checkMissingDataAlert(user.id)

      if (alert) {
        const status = getModalStatus(alert.date)
        
        // Don't show modal if:
        // 1. Skip cooldown is still active (within 5 minutes)
        // 2. Remind later time hasn't passed yet
        // Note: Modal CAN show on day page - user can dismiss it after clicking Fill Data
        
        const isSkipped = status.skipped && status.skipUntil && Date.now() < status.skipUntil
        const isRemindActive = status.remindAt && Date.now() < status.remindAt
        
        const shouldShow = !isSkipped && !isRemindActive
        
        if (shouldShow) {
          setMissingDataAlert(alert)
          setShowMissingModal(true)
        } else {
          setShowMissingModal(false)
        }
      } else {
        setShowMissingModal(false)
      }
    } catch (error) {
      console.error("[v0] Error checking missing data:", error)
    }
  }, [pathname])

  useEffect(() => {
    // Only check when user is loaded
    if (!isLoading) {
      checkAndShowMissingDataModal()
      
      // Re-check periodically (every 5 minutes) to catch time-based changes
      const interval = setInterval(() => {
        checkAndShowMissingDataModal()
      }, 5 * 60 * 1000)

      return () => clearInterval(interval)
    }
  }, [isLoading, checkAndShowMissingDataModal])

  // Re-check when route changes (user navigates between pages)
  useEffect(() => {
    if (!isLoading) {
      const timeoutId = setTimeout(() => {
        checkAndShowMissingDataModal()
      }, 500) // Small delay to ensure page has loaded

      return () => clearTimeout(timeoutId)
    }
  }, [pathname, isLoading, checkAndShowMissingDataModal])

  // Re-check when modal closes (in case user filled data)
  const handleModalClose = useCallback(() => {
    setShowMissingModal(false)
    
    // Don't immediately re-check after closing on day page when Fill Data was clicked
    // Give user time to actually fill the data
    if (pathname === "/day") {
      // Wait longer before re-checking on day page to avoid immediate popup
      setTimeout(() => {
        checkAndShowMissingDataModal()
      }, 5000) // 5 seconds delay on day page
    } else {
      // Re-check after a short delay on other pages
      setTimeout(() => {
        checkAndShowMissingDataModal()
      }, 1000)
    }
  }, [checkAndShowMissingDataModal, pathname])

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
      <MissingDataModal 
        alert={missingDataAlert} 
        isOpen={showMissingModal} 
        onClose={handleModalClose} 
      />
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
