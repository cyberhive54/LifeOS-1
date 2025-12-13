"use client"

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
  Monitor,
  Laptop,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar"

const navItems = [
  {
    name: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Daily Log",
    href: "/day",
    icon: Calendar,
  },
  {
    name: "Analytics",
    href: "/analytics",
    icon: BarChart3,
  },
  {
    name: "Journal",
    href: "/journal",
    icon: BookOpen,
  },
  {
    name: "To-Dos",
    href: "/todos",
    icon: CheckSquare,
  },
  {
    name: "Health",
    href: "/health",
    icon: Heart,
  },
  {
    name: "App Management",
    href: "/apps",
    icon: Smartphone,
  },
  {
    name: "PC App Management",
    href: "/pc-apps",
    icon: Laptop,
  },
  {
    name: "Track Usage",
    href: "/track-usage",
    icon: Edit3,
  },
  {
    name: "Track Usage PC",
    href: "/track-usage-pc",
    icon: Monitor,
  },
  {
    name: "Import Data",
    href: "/import",
    icon: Upload,
  },
  {
    name: "Settings",
    href: "/settings",
    icon: Settings,
  },
]

function SidebarNavContent() {
  const pathname = usePathname()

  return (
    <Sidebar collapsible="icon" className="border-r border-border">
      <SidebarHeader className="border-b border-border">
        <div className="flex items-center gap-2 px-1">
          <Activity className="h-6 w-6 text-primary flex-shrink-0" />
          <span className="text-xl font-bold group-data-[collapsible=icon]:hidden">LifeOS</span>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`)
                const Icon = item.icon

                return (
                  <SidebarMenuItem key={item.name}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={item.name}
                      className={cn(isActive && "bg-primary text-primary-foreground")}
                    >
                      <Link href={item.href} className="flex items-center gap-3">
                        <Icon className="h-5 w-5" />
                        <span className="group-data-[collapsible=icon]:hidden">{item.name}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  )
}

export function SidebarNav() {
  return (
    <SidebarProvider>
      <div className="hidden md:flex h-screen w-full">
        <SidebarNavContent />
      </div>
    </SidebarProvider>
  )
}
