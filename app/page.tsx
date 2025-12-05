import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Activity, BarChart3, Calendar, Heart } from "lucide-react"
import { QuickLoginButton } from "@/components/quick-login-button"

export default async function HomePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) {
    redirect("/dashboard")
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <Activity className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold">LifeOS</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/auth/login">
              <Button variant="ghost">Log in</Button>
            </Link>
            <Link href="/auth/sign-up">
              <Button>Sign up</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="container mx-auto px-4 py-20 md:py-32">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-balance text-4xl font-bold tracking-tight md:text-6xl">
              Track Your Life, Optimize Your Future
            </h1>
            <p className="mt-6 text-pretty text-lg text-muted-foreground md:text-xl">
              LifeOS is your comprehensive life tracking system. Monitor physical habits, digital usage, health
              episodes, and productivity - all in one place.
            </p>
            <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:justify-center">
              <Link href="/auth/sign-up">
                <Button size="lg" className="w-full sm:w-auto">
                  Get Started Free
                </Button>
              </Link>
              <Link href="/auth/login">
                <Button size="lg" variant="outline" className="w-full sm:w-auto bg-transparent">
                  Log in
                </Button>
              </Link>
              <QuickLoginButton />
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-muted/50 py-20">
          <div className="container mx-auto px-4">
            <div className="mx-auto max-w-5xl">
              <h2 className="text-balance text-center text-3xl font-bold md:text-4xl">
                Everything You Need to Track Your Life
              </h2>
              <div className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
                <div className="flex flex-col items-center text-center">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                    <Heart className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="mb-2 font-semibold">Physical Tracking</h3>
                  <p className="text-sm text-muted-foreground">Sleep, exercise, meals, hygiene, and daily habits</p>
                </div>
                <div className="flex flex-col items-center text-center">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                    <Activity className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="mb-2 font-semibold">Digital Life</h3>
                  <p className="text-sm text-muted-foreground">Track Android & PC usage with detailed analytics</p>
                </div>
                <div className="flex flex-col items-center text-center">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                    <Calendar className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="mb-2 font-semibold">Journal & To-dos</h3>
                  <p className="text-sm text-muted-foreground">Daily reflections, photos, and task management</p>
                </div>
                <div className="flex flex-col items-center text-center">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                    <BarChart3 className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="mb-2 font-semibold">Analytics & Scores</h3>
                  <p className="text-sm text-muted-foreground">Comprehensive life scores and visual insights</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>&copy; 2025 LifeOS. Track smarter, live better.</p>
        </div>
      </footer>
    </div>
  )
}
