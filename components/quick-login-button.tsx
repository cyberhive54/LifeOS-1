"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"

export function QuickLoginButton() {
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleQuickLogin = async () => {
    setIsLoading(true)
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.signInWithPassword({
        email: "example@demo.com",
        password: "Password",
      })

      if (error) {
        console.error("Quick login error:", error)
        alert("Quick login failed: " + error.message)
      } else {
        router.push("/dashboard")
        router.refresh()
      }
    } catch (err) {
      console.error("Unexpected error:", err)
      alert("An unexpected error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Button onClick={handleQuickLogin} disabled={isLoading} variant="secondary" size="lg" className="w-full sm:w-auto">
      {isLoading ? "Logging in..." : "Quick Login (Dev)"}
    </Button>
  )
}
