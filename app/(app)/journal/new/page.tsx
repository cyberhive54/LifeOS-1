"use client"

import type React from "react"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { X, Upload, Loader2 } from "lucide-react"

const MOOD_OPTIONS = [
  "happy",
  "content",
  "excited",
  "grateful",
  "peaceful",
  "tired",
  "stressed",
  "anxious",
  "sad",
  "frustrated",
  "angry",
  "bored",
  "lonely",
  "motivated",
  "inspired",
]

const DAY_TAG_OPTIONS = [
  "productive",
  "lazy",
  "focus",
  "distracted",
  "healthy",
  "sick",
  "social",
  "alone",
  "creative",
  "routine",
  "adventure",
  "rest",
  "learning",
  "exercise",
  "indulgent",
]

export default function NewJournalPage() {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0])
  const [rating, setRating] = useState("5")
  const [moodTag, setMoodTag] = useState("")
  const [dayTags, setDayTags] = useState<string[]>([])
  const [text, setText] = useState("")
  const [photos, setPhotos] = useState<File[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const { toast } = useToast()
  const router = useRouter()
  const supabase = createClient()

  const toggleDayTag = (tag: string) => {
    setDayTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]))
  }

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setPhotos((prev) => [...prev, ...Array.from(e.target.files!)])
    }
  }

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSave = async () => {
    if (!moodTag) {
      toast({
        variant: "destructive",
        title: "Missing mood",
        description: "Please select a mood for your day",
      })
      return
    }

    if (dayTags.length === 0) {
      toast({
        variant: "destructive",
        title: "Missing tags",
        description: "Please select at least one day tag",
      })
      return
    }

    setIsSaving(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      // Create or get life_day
      let lifeDayId: string
      const { data: existingDay } = await supabase
        .from("life_days")
        .select("id")
        .eq("user_id", user.id)
        .eq("date", selectedDate)
        .single()

      if (existingDay) {
        lifeDayId = existingDay.id
        // Update life_day with journal data
        await supabase
          .from("life_days")
          .update({
            day_rating: Number.parseInt(rating),
            mood_tag: moodTag,
            day_tags: dayTags,
          })
          .eq("id", lifeDayId)
      } else {
        const { data: newDay, error: dayError } = await supabase
          .from("life_days")
          .insert({
            user_id: user.id,
            date: selectedDate,
            day_rating: Number.parseInt(rating),
            mood_tag: moodTag,
            day_tags: dayTags,
          })
          .select()
          .single()

        if (dayError) throw dayError
        lifeDayId = newDay.id
      }

      // Create journal entry
      const { data: journalEntry, error: journalError } = await supabase
        .from("journal_entries")
        .insert({
          user_id: user.id,
          life_day_id: lifeDayId,
          text: text || null,
        })
        .select()
        .single()

      if (journalError) throw journalError

      // Upload photos
      if (photos.length > 0) {
        for (const photo of photos) {
          const fileExt = photo.name.split(".").pop()
          const fileName = `${user.id}/${lifeDayId}/${Date.now()}.${fileExt}`

          const { error: uploadError } = await supabase.storage.from("journal-photos").upload(fileName, photo)

          if (uploadError) {
            console.error("[v0] Upload error:", uploadError)
            continue
          }

          await supabase.from("journal_photos").insert({
            user_id: user.id,
            journal_entry_id: journalEntry.id,
            storage_path: fileName,
          })
        }
      }

      toast({
        title: "Journal saved",
        description: "Your journal entry has been saved successfully",
      })

      router.push("/journal")
    } catch (error) {
      console.error("[v0] Error saving journal:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to save journal entry",
      })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="container mx-auto max-w-4xl p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">New Journal Entry</h1>
          <p className="text-muted-foreground">Reflect on your day</p>
        </div>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Day Rating & Mood</CardTitle>
          <CardDescription>How was your day overall?</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="rating">Rating (1-10)</Label>
            <div className="flex items-center gap-4">
              <Input
                id="rating"
                type="range"
                min="1"
                max="10"
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className="flex-1"
              />
              <Badge variant="secondary" className="min-w-12 justify-center">
                {rating}/10
              </Badge>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="mood">Mood</Label>
            <Select value={moodTag} onValueChange={setMoodTag}>
              <SelectTrigger id="mood">
                <SelectValue placeholder="Select your mood" />
              </SelectTrigger>
              <SelectContent>
                {MOOD_OPTIONS.map((mood) => (
                  <SelectItem key={mood} value={mood} className="capitalize">
                    {mood}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Day Tags (select at least one)</Label>
            <div className="flex flex-wrap gap-2">
              {DAY_TAG_OPTIONS.map((tag) => (
                <Badge
                  key={tag}
                  variant={dayTags.includes(tag) ? "default" : "outline"}
                  className="cursor-pointer capitalize"
                  onClick={() => toggleDayTag(tag)}
                >
                  {tag}
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Journal Text</CardTitle>
          <CardDescription>Write about your day (optional)</CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            placeholder="What happened today? How did you feel? What did you learn?"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={8}
            className="resize-none"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Photos</CardTitle>
          <CardDescription>Add photos from your day (optional)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {photos.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
              {photos.map((photo, index) => (
                <div key={index} className="relative aspect-square overflow-hidden rounded-lg border border-border">
                  <img
                    src={URL.createObjectURL(photo) || "/placeholder.svg"}
                    alt={`Preview ${index + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <Button
                    variant="destructive"
                    size="icon"
                    className="absolute right-2 top-2 h-8 w-8"
                    onClick={() => removePhoto(index)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
          <div>
            <Input
              type="file"
              accept="image/*"
              multiple
              onChange={handlePhotoChange}
              className="hidden"
              id="photo-upload"
            />
            <Label htmlFor="photo-upload">
              <div className="flex cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-border p-6 transition-colors hover:border-primary">
                <div className="text-center">
                  <Upload className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                  <p className="text-sm font-medium">Click to upload photos</p>
                  <p className="text-xs text-muted-foreground">PNG, JPG, WEBP up to 10MB</p>
                </div>
              </div>
            </Label>
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-4">
        <Button variant="outline" className="flex-1 bg-transparent" onClick={() => router.back()} disabled={isSaving}>
          Cancel
        </Button>
        <Button className="flex-1" onClick={handleSave} disabled={isSaving}>
          {isSaving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            "Save Entry"
          )}
        </Button>
      </div>
    </div>
  )
}
