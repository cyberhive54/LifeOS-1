"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Plus, BookOpen, Calendar, Heart, Tag } from "lucide-react"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import Image from "next/image"

type JournalEntry = {
  id: string
  life_day_id: string
  text: string | null
  created_at: string
  life_day: {
    date: string
    day_rating: number | null
    mood_tag: string | null
    day_tags: string[] | null
  }
  journal_photos: { id: string; storage_path: string }[]
}

export default function JournalPage() {
  const [entries, setEntries] = useState<JournalEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [viewingEntry, setViewingEntry] = useState<JournalEntry | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [editedRating, setEditedRating] = useState<number>(5)
  const [editedMood, setEditedMood] = useState<string>("")
  const [editedTags, setEditedTags] = useState<string[]>([])
  const [editedText, setEditedText] = useState<string>("")
  const [isSaving, setIsSaving] = useState(false)
  const [photoUrls, setPhotoUrls] = useState<{ id: string; url: string }[]>([])
  const { toast } = useToast()
  const supabase = createBrowserClient()

  useEffect(() => {
    loadEntries()
  }, [])

  useEffect(() => {
    if (viewingEntry && viewingEntry.journal_photos.length > 0) {
      const urls = viewingEntry.journal_photos.map((photo) => {
        const { data } = supabase.storage.from("journal-photos").getPublicUrl(photo.storage_path)
        return { id: photo.id, url: data.publicUrl }
      })
      setPhotoUrls(urls)
    }
  }, [viewingEntry])

  const loadEntries = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("journal_entries")
        .select(`
          id,
          life_day_id,
          text,
          created_at,
          life_day:life_days (
            date,
            day_rating,
            mood_tag,
            day_tags
          ),
          journal_photos (
            id,
            storage_path
          )
        `)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })

      if (error) throw error
      setEntries(data || [])
    } catch (error) {
      console.error("[v0] Error loading journal entries:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load journal entries",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const startEditing = () => {
    if (viewingEntry) {
      setEditedRating(viewingEntry.life_day.day_rating || 5)
      setEditedMood(viewingEntry.life_day.mood_tag || "")
      setEditedTags(viewingEntry.life_day.day_tags || [])
      setEditedText(viewingEntry.text || "")
      setIsEditing(true)
    }
  }

  const saveEdit = async () => {
    if (!viewingEntry) return

    setIsSaving(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const { error: lifeDayError } = await supabase
        .from("life_days")
        .update({
          day_rating: editedRating,
          mood_tag: editedMood || null,
          day_tags: editedTags.length > 0 ? editedTags : null,
        })
        .eq("id", viewingEntry.life_day_id)
        .eq("user_id", user.id)

      if (lifeDayError) throw lifeDayError

      const { error: entryError } = await supabase
        .from("journal_entries")
        .update({
          text: editedText || null,
        })
        .eq("id", viewingEntry.id)
        .eq("user_id", user.id)

      if (entryError) throw entryError

      toast({
        title: "Success",
        description: "Journal entry updated successfully",
      })

      setIsEditing(false)
      loadEntries()
      setViewingEntry(null)
    } catch (error) {
      console.error("[v0] Error saving journal entry:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to save journal entry",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const toggleTag = (tag: string) => {
    setEditedTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]))
  }

  const moodOptions = [
    "happy",
    "sad",
    "anxious",
    "excited",
    "tired",
    "energetic",
    "stressed",
    "calm",
    "frustrated",
    "content",
    "motivated",
    "overwhelmed",
    "grateful",
    "angry",
    "peaceful",
  ]

  const dayTagOptions = [
    "productive",
    "lazy",
    "social",
    "focus",
    "sick",
    "exercise",
    "travel",
    "family",
    "work",
    "study",
    "fun",
    "rest",
  ]

  return (
    <div className="container mx-auto max-w-4xl p-4 md:p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Journal</h1>
          <p className="text-muted-foreground">Reflect on your day with text and photos</p>
        </div>
        <Link href="/journal/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New Entry
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : entries.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <BookOpen className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">No journal entries yet</h3>
            <p className="mb-4 text-center text-sm text-muted-foreground">
              Start documenting your life journey with your first journal entry
            </p>
            <Link href="/journal/new">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Create First Entry
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {entries.map((entry) => (
            <Card
              key={entry.id}
              className="transition-colors hover:bg-muted/50 cursor-pointer"
              onClick={() => setViewingEntry(entry)}
            >
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-lg">
                      {new Date(entry.life_day.date).toLocaleDateString("en-US", {
                        weekday: "long",
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </CardTitle>
                    <CardDescription>
                      {new Date(entry.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </CardDescription>
                  </div>
                  {entry.life_day.day_rating && <Badge variant="secondary">{entry.life_day.day_rating}/10</Badge>}
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {entry.life_day.mood_tag && (
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="capitalize">
                        {entry.life_day.mood_tag}
                      </Badge>
                      {entry.life_day.day_tags?.map((tag) => (
                        <Badge key={tag} variant="outline" className="capitalize">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                  {entry.text && <p className="line-clamp-3 text-sm text-muted-foreground">{entry.text}</p>}
                  {entry.journal_photos.length > 0 && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span>{entry.journal_photos.length} photo(s)</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={!!viewingEntry}
        onOpenChange={() => {
          setViewingEntry(null)
          setIsEditing(false)
        }}
      >
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-muted-foreground" />
                <span>
                  {viewingEntry?.life_day.date
                    ? new Date(viewingEntry.life_day.date).toLocaleDateString("en-US", {
                        weekday: "long",
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })
                    : "Journal Entry"}
                </span>
              </div>
              {!isEditing ? (
                <Button variant="outline" size="sm" onClick={startEditing}>
                  Edit
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setIsEditing(false)} disabled={isSaving}>
                    Cancel
                  </Button>
                  <Button size="sm" onClick={saveEdit} disabled={isSaving}>
                    {isSaving ? "Saving..." : "Save"}
                  </Button>
                </div>
              )}
            </DialogTitle>
          </DialogHeader>

          {viewingEntry && (
            <div className="space-y-6 pt-4">
              {isEditing ? (
                <>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium mb-2 block">Day Rating: {editedRating}/10</label>
                      <input
                        type="range"
                        min="1"
                        max="10"
                        value={editedRating}
                        onChange={(e) => setEditedRating(Number(e.target.value))}
                        className="w-full"
                      />
                    </div>

                    <div>
                      <label className="text-sm font-medium mb-2 block">Mood</label>
                      <select
                        value={editedMood}
                        onChange={(e) => setEditedMood(e.target.value)}
                        className="w-full rounded-md border border-input bg-background px-3 py-2"
                      >
                        <option value="">Select mood</option>
                        {moodOptions.map((mood) => (
                          <option key={mood} value={mood} className="capitalize">
                            {mood}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-sm font-medium mb-2 block">Tags</label>
                      <div className="flex flex-wrap gap-2">
                        {dayTagOptions.map((tag) => (
                          <Badge
                            key={tag}
                            variant={editedTags.includes(tag) ? "default" : "outline"}
                            className="cursor-pointer capitalize"
                            onClick={() => toggleTag(tag)}
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium mb-2 block">Entry Text</label>
                      <textarea
                        value={editedText}
                        onChange={(e) => setEditedText(e.target.value)}
                        rows={8}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 resize-none"
                        placeholder="Write about your day..."
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-4">
                    {viewingEntry.life_day.day_rating && (
                      <div className="flex items-center gap-2">
                        <Heart className="h-4 w-4" />
                        <span className="font-medium">{viewingEntry.life_day.day_rating}/10</span>
                      </div>
                    )}
                    {viewingEntry.life_day.mood_tag && (
                      <Badge variant="secondary" className="capitalize">
                        {viewingEntry.life_day.mood_tag}
                      </Badge>
                    )}
                  </div>

                  {viewingEntry.life_day.day_tags && viewingEntry.life_day.day_tags.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <Tag className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">Tags</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {viewingEntry.life_day.day_tags.map((tag) => (
                          <Badge key={tag} variant="outline" className="capitalize">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {viewingEntry.text && (
                    <>
                      <Separator />
                      <div>
                        <h3 className="text-sm font-medium mb-2">Entry</h3>
                        <p className="whitespace-pre-wrap text-muted-foreground leading-relaxed">{viewingEntry.text}</p>
                      </div>
                    </>
                  )}

                  {photoUrls.length > 0 && (
                    <>
                      <Separator />
                      <div>
                        <h3 className="text-sm font-medium mb-3">Photos</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {photoUrls.map((photo) => (
                            <div key={photo.id} className="relative aspect-video rounded-lg overflow-hidden border">
                              <Image
                                src={photo.url || "/placeholder.svg"}
                                alt="Journal photo"
                                fill
                                className="object-cover"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  <Separator />
                  <p className="text-xs text-muted-foreground">
                    Created on {new Date(viewingEntry.created_at).toLocaleString()}
                  </p>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
