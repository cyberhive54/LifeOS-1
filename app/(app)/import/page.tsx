"use client"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Smartphone, Monitor, Battery } from "lucide-react"
import { AndroidUsageImport } from "@/components/import/android-usage-import"
import { AndroidBatteryImport } from "@/components/import/android-battery-import"
import { PCImport } from "@/components/import/pc-import"

export default function ImportPage() {
  return (
    <div className="container mx-auto max-w-5xl p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Import Data</h1>
        <p className="text-muted-foreground">Import Android and PC usage data from JSON files</p>
      </div>

      <Tabs defaultValue="android" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="android">
            <Smartphone className="mr-2 h-4 w-4" />
            Android
          </TabsTrigger>
          <TabsTrigger value="battery">
            <Battery className="mr-2 h-4 w-4" />
            Battery
          </TabsTrigger>
          <TabsTrigger value="pc">
            <Monitor className="mr-2 h-4 w-4" />
            PC
          </TabsTrigger>
        </TabsList>

        <TabsContent value="android">
          <AndroidUsageImport />
        </TabsContent>

        <TabsContent value="battery">
          <AndroidBatteryImport />
        </TabsContent>

        <TabsContent value="pc">
          <PCImport />
        </TabsContent>
      </Tabs>
    </div>
  )
}
