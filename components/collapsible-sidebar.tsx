"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  Calendar,
  BarChart3,
  BookOpen,
  Settings,
  Heart,
  CheckSquare,
  Upload,
  Activity,
  Smartphone,
  Edit3,
  ChevronLeft,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useSidebarState } from "./sidebar-context"

const navItems = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Daily Log", href: "/day", icon: Calendar },
  { name: "Analytics", href: "/analytics", icon: BarChart3 },
  { name: "Journal", href: "/journal", icon: BookOpen },
  { name: "To-Dos", href: "/todos", icon: CheckSquare },
  { name: "Health", href: "/health", icon: Heart },
  { name: "App Management", href: "/apps", icon: Smartphone },
  { name: "Track Usage", href: "/track-usage", icon: Edit3 },
  { name: "Import Data", href: "/import", icon: Upload },
  { name: "Settings", href: "/settings", icon: Settings },
]

export function CollapsibleSidebar() {
  const [isHovered, setIsHovered] = useState(false)
  const pathname = usePathname()
  const { isCollapsed, setIsCollapsed } = useSidebarState()
  const isActuallyExpanded = !isCollapsed || isHovered

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 h-screen border-r border-border bg-card transition-all duration-300 ease-in-out flex flex-col overflow-x-hidden overflow-y-hidden z-50",
        isCollapsed && !isHovered ? "w-20" : "w-64",
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false)
        // Always collapse when mouse leaves, even if manually expanded
        setIsCollapsed(true)
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-4">
        <div
          className={cn(
            "flex items-center gap-2 transition-all duration-300",
            !isActuallyExpanded && "justify-center w-full",
          )}
        >
          <Activity className="h-6 w-6 text-primary flex-shrink-0" />
          {isActuallyExpanded && <span className="text-xl font-bold whitespace-nowrap">LifeOS</span>}
        </div>

        {isCollapsed && !isHovered && (
          <button
            onClick={() => setIsCollapsed(false)}
            className="absolute right-2 top-4 p-1 hover:bg-muted rounded"
            title="Expand sidebar"
          >
            <ChevronLeft className="h-4 w-4 rotate-180" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 px-2 overflow-y-auto overflow-x-hidden">
        <div className="space-y-2">
          {navItems.map((item) => {
            const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`)
            const Icon = item.icon

            return (
              <Link
                key={item.name}
                href={item.href}
                title={!isActuallyExpanded ? item.name : undefined}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-lg transition-colors duration-200",
                  "hover:bg-muted",
                  isActive && "bg-primary text-primary-foreground hover:bg-primary/90",
                  !isActuallyExpanded && "justify-center",
                )}
              >
                <Icon className="h-5 w-5 flex-shrink-0" />
                {isActuallyExpanded && <span className="text-sm whitespace-nowrap">{item.name}</span>}
              </Link>
            )
          })}
        </div>
      </nav>

      {isActuallyExpanded && (
        <div className="border-t border-border p-2">
          <button
            onClick={() => setIsCollapsed(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted transition-colors"
            title="Collapse sidebar"
          >
            <ChevronLeft className="h-5 w-5 flex-shrink-0" />
            <span className="text-sm">Collapse</span>
          </button>
        </div>
      )}
    </aside>
  )
}
