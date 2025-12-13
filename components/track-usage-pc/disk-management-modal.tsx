"use client"

import { useState, useEffect } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { Loader2, Plus, X, Trash2, Edit2, Check } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

interface Disk {
  id: string
  disk_letter: string
  disk_name: string
  disk_type: "os" | "data"
  is_active: boolean
}

interface DiskCategory {
  id: string
  disk_id: string
  category_name: string
  display_order: number
}

interface DiskManagementModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDisksUpdated?: () => void
}

export function PCWeeklyStorageDiskManagementModal({
  open,
  onOpenChange,
  onDisksUpdated,
}: DiskManagementModalProps) {
  const [disks, setDisks] = useState<Disk[]>([])
  const [diskCategories, setDiskCategories] = useState<Map<string, DiskCategory[]>>(new Map())
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [editingDiskId, setEditingDiskId] = useState<string | null>(null)
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [diskToDelete, setDiskToDelete] = useState<Disk | null>(null)
  const [selectedDiskId, setSelectedDiskId] = useState<string | null>(null)
  const [newCategoryName, setNewCategoryName] = useState("")
  const supabase = createBrowserClient()
  const { toast } = useToast()

  const [newDisk, setNewDisk] = useState({
    disk_letter: "",
    disk_name: "",
    disk_type: "data" as "os" | "data",
  })

  const [editDisk, setEditDisk] = useState({
    disk_letter: "",
    disk_name: "",
    disk_type: "data" as "os" | "data",
  })

  useEffect(() => {
    if (open) {
      loadDisks()
    } else {
      setDisks([])
      setDiskCategories(new Map())
      setEditingDiskId(null)
      setEditingCategoryId(null)
      setSelectedDiskId(null)
      setNewCategoryName("")
      setNewDisk({ disk_letter: "", disk_name: "", disk_type: "data" })
    }
  }, [open])

  const loadDisks = async () => {
    setIsLoading(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data: disksData, error: disksError } = await supabase
        .from("pc_disks")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("disk_letter")

      if (disksError) throw disksError

      setDisks(disksData || [])

      // Load categories for data disks
      const categoriesMap = new Map<string, DiskCategory[]>()
      for (const disk of disksData || []) {
        if (disk.disk_type === "data") {
          const { data: categoriesData, error: categoriesError } = await supabase
            .from("pc_disk_categories")
            .select("*")
            .eq("disk_id", disk.id)
            .order("display_order")

          if (!categoriesError && categoriesData) {
            categoriesMap.set(disk.id, categoriesData)
          }
        }
      }
      setDiskCategories(categoriesMap)
    } catch (error) {
      console.error("Error loading disks:", error)
      toast({
        title: "Error",
        description: "Failed to load disks",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleAddDisk = async () => {
    if (!newDisk.disk_letter.trim() || !newDisk.disk_name.trim()) {
      toast({
        title: "Error",
        description: "Disk letter and name are required",
        variant: "destructive",
      })
      return
    }

    setIsSaving(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from("pc_disks")
        .insert({
          user_id: user.id,
          disk_letter: newDisk.disk_letter.trim().toUpperCase(),
          disk_name: newDisk.disk_name.trim(),
          disk_type: newDisk.disk_type,
          is_active: true,
        })
        .select()
        .single()

      if (error) throw error

      // Initialize default categories for data disks
      if (newDisk.disk_type === "data") {
        const defaultCategories = ["Root", "Web Series", "Movies", "Music videos", "Audios", "Others"]
        await supabase.from("pc_disk_categories").insert(
          defaultCategories.map((cat, idx) => ({
            user_id: user.id,
            disk_id: data.id,
            category_name: cat,
            display_order: idx,
          })),
        )
      }

      toast({
        title: "Success",
        description: "Disk added successfully",
      })

      setNewDisk({ disk_letter: "", disk_name: "", disk_type: "data" })
      await loadDisks()
      onDisksUpdated?.()
    } catch (error: any) {
      console.error("Error adding disk:", error)
      toast({
        title: "Error",
        description: error.message.includes("duplicate") ? "Disk letter already exists" : "Failed to add disk",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleUpdateDisk = async (diskId: string) => {
    if (!editDisk.disk_letter.trim() || !editDisk.disk_name.trim()) {
      toast({
        title: "Error",
        description: "Disk letter and name are required",
        variant: "destructive",
      })
      return
    }

    setIsSaving(true)
    try {
      const { error } = await supabase
        .from("pc_disks")
        .update({
          disk_letter: editDisk.disk_letter.trim().toUpperCase(),
          disk_name: editDisk.disk_name.trim(),
          disk_type: editDisk.disk_type,
        })
        .eq("id", diskId)

      if (error) throw error

      toast({
        title: "Success",
        description: "Disk updated successfully",
      })

      setEditingDiskId(null)
      await loadDisks()
      onDisksUpdated?.()
    } catch (error: any) {
      console.error("Error updating disk:", error)
      toast({
        title: "Error",
        description: "Failed to update disk",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteDisk = async () => {
    if (!diskToDelete) return

    setIsSaving(true)
    try {
      const { error } = await supabase.from("pc_disks").update({ is_active: false }).eq("id", diskToDelete.id)

      if (error) throw error

      toast({
        title: "Success",
        description: "Disk deleted successfully",
      })

      setShowDeleteDialog(false)
      setDiskToDelete(null)
      await loadDisks()
      onDisksUpdated?.()
    } catch (error) {
      console.error("Error deleting disk:", error)
      toast({
        title: "Error",
        description: "Failed to delete disk",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const startEditDisk = (disk: Disk) => {
    setEditingDiskId(disk.id)
    setEditDisk({
      disk_letter: disk.disk_letter,
      disk_name: disk.disk_name,
      disk_type: disk.disk_type,
    })
  }

  const handleAddCategoryWithDisk = async (diskId: string) => {
    if (!diskId || !newCategoryName.trim()) {
      toast({
        title: "Error",
        description: "Please enter a category name",
        variant: "destructive",
      })
      return
    }

    setIsSaving(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const existingCategories = diskCategories.get(diskId) || []
      const maxOrder = existingCategories.reduce((max, cat) => Math.max(max, cat.display_order), -1)

      const { error } = await supabase.from("pc_disk_categories").insert({
        user_id: user.id,
        disk_id: diskId,
        category_name: newCategoryName.trim(),
        display_order: maxOrder + 1,
      })

      if (error) throw error

      toast({
        title: "Success",
        description: "Category added successfully",
      })

      setNewCategoryName("")
      await loadDisks()
    } catch (error: any) {
      console.error("Error adding category:", error)
      toast({
        title: "Error",
        description: error.message.includes("duplicate") ? "Category already exists" : "Failed to add category",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleAddCategory = async () => {
    if (!selectedDiskId || !newCategoryName.trim()) {
      toast({
        title: "Error",
        description: "Please select a disk and enter a category name",
        variant: "destructive",
      })
      return
    }

    setIsSaving(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const existingCategories = diskCategories.get(selectedDiskId) || []
      const maxOrder = existingCategories.reduce((max, cat) => Math.max(max, cat.display_order), -1)

      const { error } = await supabase.from("pc_disk_categories").insert({
        user_id: user.id,
        disk_id: selectedDiskId,
        category_name: newCategoryName.trim(),
        display_order: maxOrder + 1,
      })

      if (error) throw error

      toast({
        title: "Success",
        description: "Category added successfully",
      })

      setNewCategoryName("")
      await loadDisks()
    } catch (error: any) {
      console.error("Error adding category:", error)
      toast({
        title: "Error",
        description: error.message.includes("duplicate") ? "Category already exists" : "Failed to add category",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleUpdateCategory = async (categoryId: string, newName: string) => {
    if (!newName.trim()) {
      toast({
        title: "Error",
        description: "Category name is required",
        variant: "destructive",
      })
      return
    }

    setIsSaving(true)
    try {
      const { error } = await supabase
        .from("pc_disk_categories")
        .update({ category_name: newName.trim() })
        .eq("id", categoryId)

      if (error) throw error

      toast({
        title: "Success",
        description: "Category updated successfully",
      })

      setEditingCategoryId(null)
      await loadDisks()
    } catch (error: any) {
      console.error("Error updating category:", error)
      toast({
        title: "Error",
        description: "Failed to update category",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteCategory = async (categoryId: string) => {
    setIsSaving(true)
    try {
      const { error } = await supabase.from("pc_disk_categories").delete().eq("id", categoryId)

      if (error) throw error

      toast({
        title: "Success",
        description: "Category deleted successfully",
      })

      await loadDisks()
    } catch (error) {
      console.error("Error deleting category:", error)
      toast({
        title: "Error",
        description: "Failed to delete category",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Manage Disks</DialogTitle>
            <DialogDescription>Add, edit, or remove disks and their categories</DialogDescription>
          </DialogHeader>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : (
            <div className="space-y-6 py-4">
              {/* Add New Disk */}
              <div className="space-y-4 p-4 border rounded-lg">
                <Label className="text-base font-semibold">Add New Disk</Label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Disk Letter</Label>
                    <Input
                      value={newDisk.disk_letter}
                      onChange={(e) => setNewDisk({ ...newDisk, disk_letter: e.target.value.toUpperCase() })}
                      placeholder="E"
                      maxLength={1}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Disk Name</Label>
                    <Input
                      value={newDisk.disk_name}
                      onChange={(e) => setNewDisk({ ...newDisk, disk_name: e.target.value })}
                      placeholder="External"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Disk Type</Label>
                    <Select
                      value={newDisk.disk_type}
                      onValueChange={(value: "os" | "data") => setNewDisk({ ...newDisk, disk_type: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="os">OS (Fixed Categories)</SelectItem>
                        <SelectItem value="data">Data (Customizable Categories)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button onClick={handleAddDisk} disabled={isSaving} className="w-full">
                  <Plus className="mr-2 h-4 w-4" />
                  Add Disk
                </Button>
              </div>

              {/* Existing Disks */}
              <div className="space-y-4">
                <Label className="text-base font-semibold">Existing Disks</Label>
                {disks.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No disks configured</p>
                ) : (
                  <div className="space-y-3">
                    {disks.map((disk) => (
                      <div key={disk.id} className="p-4 border rounded-lg space-y-3">
                        {editingDiskId === disk.id ? (
                          <div className="space-y-3">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <div className="space-y-2">
                                <Label>Disk Letter</Label>
                                <Input
                                  value={editDisk.disk_letter}
                                  onChange={(e) =>
                                    setEditDisk({ ...editDisk, disk_letter: e.target.value.toUpperCase() })
                                  }
                                  maxLength={1}
                                />
                              </div>
                              <div className="space-y-2">
                                <Label>Disk Name</Label>
                                <Input
                                  value={editDisk.disk_name}
                                  onChange={(e) => setEditDisk({ ...editDisk, disk_name: e.target.value })}
                                />
                              </div>
                              <div className="space-y-2">
                                <Label>Disk Type</Label>
                                <Select
                                  value={editDisk.disk_type}
                                  onValueChange={(value: "os" | "data") =>
                                    setEditDisk({ ...editDisk, disk_type: value })
                                  }
                                >
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="os">OS</SelectItem>
                                    <SelectItem value="data">Data</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <Button onClick={() => handleUpdateDisk(disk.id)} disabled={isSaving} size="sm">
                                <Check className="mr-2 h-4 w-4" />
                                Save
                              </Button>
                              <Button
                                onClick={() => setEditingDiskId(null)}
                                variant="outline"
                                size="sm"
                                disabled={isSaving}
                              >
                                <X className="mr-2 h-4 w-4" />
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-medium">
                                {disk.disk_letter}: {disk.disk_name}
                              </div>
                              <div className="text-sm text-muted-foreground">
                                Type: {disk.disk_type === "os" ? "OS (Fixed Categories)" : "Data (Customizable)"}
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <Button onClick={() => startEditDisk(disk)} variant="ghost" size="sm">
                                <Edit2 className="h-4 w-4" />
                              </Button>
                              <Button
                                onClick={() => {
                                  setDiskToDelete(disk)
                                  setShowDeleteDialog(true)
                                }}
                                variant="ghost"
                                size="sm"
                                className="text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        )}

                        {/* Categories for Data Disks */}
                        {disk.disk_type === "data" && (
                          <div className="mt-4 space-y-3 pl-4 border-l-2">
                            <Label className="text-sm font-semibold">Categories</Label>
                            <div className="space-y-2">
                              {(diskCategories.get(disk.id) || []).map((category) => (
                                <div key={category.id} className="flex items-center justify-between p-2 border rounded">
                                  {editingCategoryId === category.id ? (
                                    <div className="flex items-center gap-2 flex-1">
                                      <Input
                                        defaultValue={category.category_name}
                                        onBlur={(e) => {
                                          if (e.target.value !== category.category_name) {
                                            handleUpdateCategory(category.id, e.target.value)
                                          }
                                          setEditingCategoryId(null)
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter") {
                                            e.currentTarget.blur()
                                          }
                                          if (e.key === "Escape") {
                                            setEditingCategoryId(null)
                                          }
                                        }}
                                        autoFocus
                                        className="flex-1"
                                      />
                                    </div>
                                  ) : (
                                    <>
                                      <span className="text-sm">{category.category_name}</span>
                                      <div className="flex gap-2">
                                        <Button
                                          onClick={() => setEditingCategoryId(category.id)}
                                          variant="ghost"
                                          size="sm"
                                        >
                                          <Edit2 className="h-3 w-3" />
                                        </Button>
                                        <Button
                                          onClick={() => handleDeleteCategory(category.id)}
                                          variant="ghost"
                                          size="sm"
                                          className="text-destructive"
                                        >
                                          <Trash2 className="h-3 w-3" />
                                        </Button>
                                      </div>
                                    </>
                                  )}
                                </div>
                              ))}
                            </div>
                            <div className="flex gap-2">
                              <Input
                                value={newCategoryName}
                                onChange={(e) => setNewCategoryName(e.target.value)}
                                placeholder="New category name"
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    handleAddCategoryWithDisk(disk.id)
                                  }
                                }}
                                className="flex-1"
                              />
                              <Button
                                onClick={() => {
                                  const currentDiskId = disk.id
                                  setSelectedDiskId(currentDiskId)
                                  // Use a small delay to ensure state is set
                                  setTimeout(() => {
                                    if (newCategoryName.trim()) {
                                      handleAddCategoryWithDisk(currentDiskId)
                                    }
                                  }, 0)
                                }}
                                size="sm"
                                disabled={!newCategoryName.trim()}
                              >
                                <Plus className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Disk</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete disk <strong>{diskToDelete?.disk_letter}: {diskToDelete?.disk_name}</strong>?
              This will also delete all associated storage data and categories.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDiskToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteDisk}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
