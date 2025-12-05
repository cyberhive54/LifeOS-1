import { SidebarProvider } from "@/components/sidebar-context"

// Define the default export
export default function Page() {
  return (
    <SidebarProvider>
      {/* Wrap layout with SidebarProvider */}
      {/* ** rest of code here ** */}
    </SidebarProvider>
  )
}

// Need to update the root layout file instead
