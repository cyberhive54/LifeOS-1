"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Shield } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

type LifeDay = {
  no_fap_success: boolean | null
}

export function NoFapSection({
  data,
  onSave,
  isSaving,
}: {
  data: LifeDay | null
  onSave: (updates: Partial<LifeDay>) => Promise<void>
  isSaving: boolean
}) {
  const [success, setSuccess] = useState<string>("")
  const [editCount, setEditCount] = useState(0)
  const { toast } = useToast()

  useEffect(() => {
    if (data?.no_fap_success !== null && data?.no_fap_success !== undefined) {
      setSuccess(data.no_fap_success ? "yes" : "no")
    }
  }, [data])

  const handleSave = async () => {
    if (editCount >= 2) {
      toast({
        variant: "destructive",
        title: "Limit Reached",
        description: "No-fap can only be registered or edited twice per day",
      })
      return
    }

    await onSave({
      no_fap_success: success === "yes" ? true : success === "no" ? false : null,
    })

    setEditCount((prev) => prev + 1)
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" />
          <CardTitle>No-Fap</CardTitle>
        </div>
        <CardDescription>Track your self-control discipline (max 2 edits per day)</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <RadioGroup value={success} onValueChange={setSuccess}>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="yes" id="nofap-yes" />
            <Label htmlFor="nofap-yes" className="font-normal">
              Success - Maintained discipline
            </Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="no" id="nofap-no" />
            <Label htmlFor="nofap-no" className="font-normal">
              Failed - Broke streak
            </Label>
          </div>
        </RadioGroup>
        <Button onClick={handleSave} disabled={isSaving || editCount >= 2} className="w-full">
          {isSaving ? "Saving..." : editCount >= 2 ? "Edit Limit Reached" : "Save No-Fap Status"}
        </Button>
      </CardContent>
    </Card>
  )
}
