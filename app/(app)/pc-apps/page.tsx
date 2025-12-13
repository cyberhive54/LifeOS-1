"use client"

import type React from "react"

import { useEffect, useState, useCallback, Suspense, useRef } from "react"
import { useSearchParams, useRouter, usePathname } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Trash2, Plus, Edit2, Check, X, Monitor, Star, Upload, Link2, Search, Package } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import {
  PC_APP_CATEGORIES,
  getPCCategoryDisplayName,
  validateOrDefaultPCCategory,
  isBrowserCategory,
  getPCDefaultCategory,
} from "@/lib/pc-app-category-config"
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
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

// Categories are now imported from config file

type PCApp = {
  id: string
  app_name: string
  package_name: string | null
  category: string | null
  icon_url: string | null
  is_website: boolean
  browser_name: string | null
  is_default_tracking: boolean
  is_active: boolean
  created_at: string
}

type Package = {
  id: string
  app_id: string
  package_name: string
  description: string | null
}

type BulkAppInput = {
  app_name: string
  package_name: string
  category: string
  icon_url: string
  is_website: boolean
  browser_name: string
  is_default_tracking: boolean
  icon_file?: File | null
}

function PCAppsPageContent() {
  const [apps, setApps] = useState<PCApp[]>([])
  const [packages, setPackages] = useState<Map<string, Package[]>>(new Map())
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [showBulkAdd, setShowBulkAdd] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [appToDelete, setAppToDelete] = useState<PCApp | null>(null)
  const [showPackagesDialog, setShowPackagesDialog] = useState(false)
  const [selectedAppForPackages, setSelectedAppForPackages] = useState<PCApp | null>(null)
  const [packageName, setPackageName] = useState("")
  const [packageDescription, setPackageDescription] = useState("")

  const [uploadingIcon, setUploadingIcon] = useState(false)
  const [iconFile, setIconFile] = useState<File | null>(null)
  const [iconPreview, setIconPreview] = useState<string | null>(null)
  const [editIconFile, setEditIconFile] = useState<File | null>(null)
  const [editIconPreview, setEditIconPreview] = useState<string | null>(null)

  const [bulkIconPreviews, setBulkIconPreviews] = useState<{ [key: number]: string | null }>({})

  const [newApp, setNewApp] = useState({
    app_name: "",
    package_name: "",
    category: getPCDefaultCategory(),
    icon_url: "",
    is_website: false,
    browser_name: "",
    is_default_tracking: false,
  })

  const [editData, setEditData] = useState({
    app_name: "",
    package_name: "",
    category: getPCDefaultCategory(),
    icon_url: "",
    is_website: false,
    browser_name: "",
    is_default_tracking: false,
  })

  const [bulkApps, setBulkApps] = useState<BulkAppInput[]>([
    {
      app_name: "",
      package_name: "",
      category: getPCDefaultCategory(),
      icon_url: "",
      is_website: false,
      browser_name: "",
      is_default_tracking: false,
    },
  ])

  const { toast } = useToast()
  const supabase = createBrowserClient()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  // Search, filter, and sort state
  const [searchQuery, setSearchQuery] = useState("")
  const [categoryFilter, setCategoryFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [sortBy, setSortBy] = useState<string>("name-asc")

  // Update URL when filters change
  const updateURLParams = useCallback(
    (updates: { search?: string; category?: string; status?: string; sort?: string }) => {
      const params = new URLSearchParams(searchParams.toString())

      if (updates.search !== undefined) {
        if (updates.search) {
          params.set("search", updates.search)
        } else {
          params.delete("search")
        }
      }

      if (updates.category !== undefined) {
        if (updates.category && updates.category !== "all") {
          params.set("category", updates.category)
        } else {
          params.delete("category")
        }
      }

      if (updates.status !== undefined) {
        if (updates.status && updates.status !== "all") {
          params.set("status", updates.status)
        } else {
          params.delete("status")
        }
      }

      if (updates.sort !== undefined) {
        if (updates.sort && updates.sort !== "name-asc") {
          params.set("sort", updates.sort)
        } else {
          params.delete("sort")
        }
      }

      const newUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname
      router.replace(newUrl, { scroll: false })
    },
    [searchParams, pathname, router],
  )

  const isUpdatingURL = useRef(false)

  useEffect(() => {
    if (isUpdatingURL.current) {
      isUpdatingURL.current = false
      return
    }

    const search = searchParams.get("search") || ""
    const category = searchParams.get("category") || "all"
    const status = searchParams.get("status") || "all"
    const sort = searchParams.get("sort") || "name-asc"

    setSearchQuery(search)
    setCategoryFilter(category)
    setStatusFilter(status)
    setSortBy(sort)
  }, [searchParams])

  const updateURLParamsWithFlag = useCallback(
    (updates: { search?: string; category?: string; status?: string; sort?: string }) => {
      isUpdatingURL.current = true
      updateURLParams(updates)
    },
    [updateURLParams],
  )

  const searchDebounceTimer = useRef<NodeJS.Timeout | null>(null)

  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchQuery(value)

      if (searchDebounceTimer.current) {
        clearTimeout(searchDebounceTimer.current)
      }

      searchDebounceTimer.current = setTimeout(() => {
        updateURLParamsWithFlag({ search: value })
      }, 500)
    },
    [updateURLParamsWithFlag],
  )

  useEffect(() => {
    return () => {
      if (searchDebounceTimer.current) {
        clearTimeout(searchDebounceTimer.current)
      }
    }
  }, [])

  const handleCategoryFilterChange = useCallback(
    (value: string) => {
      setCategoryFilter(value)
      updateURLParamsWithFlag({ category: value })
    },
    [updateURLParamsWithFlag],
  )

  const handleStatusFilterChange = useCallback(
    (value: string) => {
      setStatusFilter(value)
      updateURLParamsWithFlag({ status: value })
    },
    [updateURLParamsWithFlag],
  )

  const handleSortChange = useCallback(
    (value: string) => {
      setSortBy(value)
      updateURLParamsWithFlag({ sort: value })
    },
    [updateURLParamsWithFlag],
  )

  useEffect(() => {
    fetchApps()
  }, [])

  async function fetchApps() {
    try {
      setLoading(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { data: appsData, error: appsError } = await supabase
        .from("pc_apps")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })

      if (appsError) throw appsError

      // Validate and auto-fix invalid categories
      const appsToUpdate: Array<{ id: string; category: string }> = []
      const validatedApps = (appsData || []).map((app) => {
        const validatedCategory = validateOrDefaultPCCategory(app.category)
        
        // If category was invalid and needs to be changed
        if (app.category !== validatedCategory) {
          appsToUpdate.push({ id: app.id, category: validatedCategory })
          return { ...app, category: validatedCategory }
        }
        
        return app
      })

      // Update apps with invalid categories in database
      if (appsToUpdate.length > 0) {
        await Promise.all(
          appsToUpdate.map(({ id, category }) =>
            supabase
              .from("pc_apps")
              .update({ category })
              .eq("id", id)
          )
        )

        toast({
          title: "Categories Updated",
          description: `${appsToUpdate.length} app(s) automatically reassigned to default category`,
        })
      }

      setApps(validatedApps)

      // Fetch packages for all apps
      const { data: packagesData, error: packagesError } = await supabase
        .from("pc_app_packages")
        .select("*")
        .eq("user_id", user.id)

      if (!packagesError && packagesData) {
        const packagesMap = new Map<string, Package[]>()
        packagesData.forEach((pkg) => {
          if (!packagesMap.has(pkg.app_id)) {
            packagesMap.set(pkg.app_id, [])
          }
          packagesMap.get(pkg.app_id)!.push(pkg)
        })
        setPackages(packagesMap)
      }
    } catch (error) {
      console.error("Error fetching apps:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load tracked apps",
      })
    } finally {
      setLoading(false)
    }
  }

  const existingAppCategories = Array.from(new Set(apps.map((app) => app.category).filter(Boolean)))
  const allCategories = [
    ...new Set([...PC_APP_CATEGORIES.map((cat) => cat as string), ...existingAppCategories]),
  ] as string[]
  const categories = ["all", ...allCategories]

  // Get browser apps for dropdown
  const browserApps = apps.filter((app) => isBrowserCategory(app.category) && app.is_active)

  const filteredAndSortedApps = (() => {
    let filtered = [...apps]

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim()
      filtered = filtered.filter(
        (app) =>
          app.app_name.toLowerCase().includes(query) ||
          (app.package_name && app.package_name.toLowerCase().includes(query)),
      )
    }

    if (categoryFilter !== "all") {
      filtered = filtered.filter((app) => app.category === categoryFilter)
    }

    if (statusFilter === "active") {
      filtered = filtered.filter((app) => app.is_active)
    } else if (statusFilter === "inactive") {
      filtered = filtered.filter((app) => !app.is_active)
    } else if (statusFilter === "default") {
      filtered = filtered.filter((app) => app.is_default_tracking)
    } else if (statusFilter === "not-default") {
      filtered = filtered.filter((app) => !app.is_default_tracking)
    } else if (statusFilter === "website") {
      filtered = filtered.filter((app) => app.is_website)
    } else if (statusFilter === "app") {
      filtered = filtered.filter((app) => !app.is_website)
    }

    const sorted = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "name-asc":
          return a.app_name.localeCompare(b.app_name)
        case "name-desc":
          return b.app_name.localeCompare(a.app_name)
        case "latest":
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        case "oldest":
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        default:
          return 0
      }
    })

    return sorted
  })()

  async function uploadIconFile(file: File): Promise<string | null> {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const fileExt = file.name.split(".").pop()
      const fileName = `${user.id}/${Date.now()}.${fileExt}`

      const { error: uploadError } = await supabase.storage.from("app-icons").upload(fileName, file, {
        cacheControl: "3600",
        upsert: false,
      })

      if (uploadError) throw uploadError

      const {
        data: { publicUrl },
      } = supabase.storage.from("app-icons").getPublicUrl(fileName)

      return publicUrl
    } catch (error) {
      console.error("Error uploading icon:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to upload icon",
      })
      return null
    }
  }

  async function deleteOldIcon(iconUrl: string) {
    try {
      if (!iconUrl || !iconUrl.includes("app-icons")) return

      const path = iconUrl.split("app-icons/")[1]
      if (!path) return

      await supabase.storage.from("app-icons").remove([path])
    } catch (error) {
      console.error("Error deleting old icon:", error)
    }
  }

  async function addApp() {
    if (!newApp.app_name.trim()) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "App name is required",
      })
      return
    }

    if (newApp.is_website && !newApp.browser_name?.trim()) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Please select a browser for the website",
      })
      return
    }

    try {
      setUploadingIcon(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      let finalIconUrl = newApp.icon_url.trim() || null

      if (iconFile) {
        const uploadedUrl = await uploadIconFile(iconFile)
        if (uploadedUrl) {
          finalIconUrl = uploadedUrl
        }
      }

      // Validate category before saving
      const validatedCategory = validateOrDefaultPCCategory(newApp.category)

      const { error } = await supabase.from("pc_apps").insert({
        user_id: user.id,
        app_name: newApp.app_name.trim(),
        package_name: newApp.package_name.trim() || null,
        category: validatedCategory,
        icon_url: finalIconUrl,
        is_website: newApp.is_website,
        browser_name: newApp.is_website ? newApp.browser_name.trim() : null,
        is_active: true,
        is_default_tracking: newApp.is_default_tracking,
      })

      if (error) throw error

      toast({
        title: "Success",
        description: "App added successfully",
      })

      setNewApp({
        app_name: "",
        package_name: "",
        category: getPCDefaultCategory(),
        icon_url: "",
        is_website: false,
        browser_name: "",
        is_default_tracking: false,
      })
      setIconFile(null)
      setIconPreview(null)
      setShowAddForm(false)
      fetchApps()
    } catch (error: any) {
      console.error("Error adding app:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message.includes("duplicate") ? "App already exists" : "Failed to add app",
      })
    } finally {
      setUploadingIcon(false)
    }
  }

  async function addBulkApps() {
    const validApps = bulkApps.filter((app) => app.app_name.trim())

    if (validApps.length === 0) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "At least one app name is required",
      })
      return
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const appsToInsert = (await Promise.all(
        validApps.map(async (app, index) => {
          let iconUrl = app.icon_url.trim() || null

          if (app.icon_file) {
            const fileExt = app.icon_file.name.split(".").pop()
            const uniqueId = `${Date.now()}-${index}-${Math.random().toString(36).substring(7)}`
            const fileName = `${user.id}/${uniqueId}.${fileExt}`

            const { error: uploadError, data } = await supabase.storage
              .from("app-icons")
              .upload(fileName, app.icon_file)

            if (uploadError) {
              console.error("Error uploading icon:", uploadError)
            } else {
              const {
                data: { publicUrl },
              } = supabase.storage.from("app-icons").getPublicUrl(fileName)
              iconUrl = publicUrl
            }
          }

          // Validate category before saving
          const validatedCategory = validateOrDefaultPCCategory(app.category)

          // Validate: If is_website is true, browser_name must be selected
          if (app.is_website && !app.browser_name?.trim()) {
            console.warn(`App ${app.app_name} is a website but has no browser selected, skipping`)
            return null
          }

          return {
            user_id: user.id,
            app_name: app.app_name.trim(),
            package_name: app.package_name.trim() || null,
            category: validatedCategory,
            icon_url: iconUrl,
            is_website: app.is_website,
            browser_name: app.is_website ? app.browser_name.trim() : null,
            is_active: true,
            is_default_tracking: app.is_default_tracking,
          }
        }),
      )).filter((app) => app !== null) // Filter out null entries

      if (appsToInsert.length === 0) {
        toast({
          variant: "destructive",
          title: "Error",
          description: "No valid apps to add. Please ensure websites have a browser selected.",
        })
        return
      }

      const { error } = await supabase.from("pc_apps").insert(appsToInsert)

      if (error) throw error

      toast({
        title: "Success",
        description: `${validApps.length} app(s) added successfully`,
      })

      setBulkApps([
        {
          app_name: "",
          package_name: "",
          category: getPCDefaultCategory(),
          icon_url: "",
          is_website: false,
          browser_name: "",
          is_default_tracking: false,
        },
      ])
      setBulkIconPreviews({})
      setShowBulkAdd(false)
      fetchApps()
    } catch (error) {
      console.error("Error adding apps:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to add apps",
      })
    }
  }

  async function updateApp(id: string) {
    try {
      setUploadingIcon(true)
      let finalIconUrl = editData.icon_url.trim() || null

      if (editIconFile) {
        const uploadedUrl = await uploadIconFile(editIconFile)
        if (uploadedUrl) {
          const oldApp = apps.find((app) => app.id === id)
          if (oldApp?.icon_url) {
            await deleteOldIcon(oldApp.icon_url)
          }
          finalIconUrl = uploadedUrl
        }
      }

      if (editData.is_website && !editData.browser_name?.trim()) {
        toast({
          variant: "destructive",
          title: "Error",
          description: "Please select a browser for the website",
        })
        setUploadingIcon(false)
        return
      }

      // Validate category before updating
      const validatedCategory = validateOrDefaultPCCategory(editData.category)

      const { error } = await supabase
        .from("pc_apps")
        .update({
          app_name: editData.app_name.trim(),
          package_name: editData.package_name.trim() || null,
          category: validatedCategory,
          icon_url: finalIconUrl,
          is_website: editData.is_website,
          browser_name: editData.is_website ? editData.browser_name.trim() : null,
          is_default_tracking: editData.is_default_tracking,
        })
        .eq("id", id)

      if (error) throw error

      toast({
        title: "Success",
        description: "App updated successfully",
      })

      setEditingId(null)
      setEditIconFile(null)
      setEditIconPreview(null)
      fetchApps()
    } catch (error) {
      console.error("Error updating app:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to update app",
      })
    } finally {
      setUploadingIcon(false)
    }
  }

  async function toggleActive(id: string, currentStatus: boolean) {
    try {
      const { error } = await supabase.from("pc_apps").update({ is_active: !currentStatus }).eq("id", id)

      if (error) throw error

      toast({
        title: "Success",
        description: currentStatus ? "App deactivated" : "App activated",
      })

      fetchApps()
    } catch (error) {
      console.error("Error toggling app status:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update app status",
        variant: "destructive",
      })
    }
  }

  function confirmDelete(app: PCApp) {
    setAppToDelete(app)
    setDeleteDialogOpen(true)
  }

  async function deleteApp() {
    if (!appToDelete) return

    try {
      if (appToDelete.icon_url) {
        await deleteOldIcon(appToDelete.icon_url)
      }

      const { error } = await supabase.from("pc_apps").delete().eq("id", appToDelete.id)

      if (error) throw error

      toast({
        title: "Success",
        description: "App deleted successfully",
      })

      setDeleteDialogOpen(false)
      setAppToDelete(null)
      fetchApps()
    } catch (error) {
      console.error("Error deleting app:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete app",
        variant: "destructive",
      })
    }
  }

  function startEdit(app: PCApp) {
    setEditingId(app.id)
    setEditData({
      app_name: app.app_name,
      package_name: app.package_name || "",
      category: app.category || getPCDefaultCategory(),
      icon_url: app.icon_url || "",
      is_website: app.is_website,
      browser_name: app.browser_name || "",
      is_default_tracking: app.is_default_tracking,
    })
    setEditIconPreview(app.icon_url)
  }

  function addBulkRow() {
    setBulkApps([
      ...bulkApps,
      {
        app_name: "",
        package_name: "",
        category: getPCDefaultCategory(),
        icon_url: "",
        is_website: false,
        browser_name: "",
        is_default_tracking: false,
      },
    ])
  }

  function removeBulkRow(index: number) {
    setBulkApps(bulkApps.filter((_, i) => i !== index))
    const newPreviews = { ...bulkIconPreviews }
    delete newPreviews[index]
    setBulkIconPreviews(newPreviews)
  }

  function updateBulkRow(index: number, field: keyof BulkAppInput, value: string | boolean) {
    const updated = [...bulkApps]
    updated[index] = { ...updated[index], [field]: value }
    setBulkApps(updated)
  }

  function handleIconFileChange(e: React.ChangeEvent<HTMLInputElement>, isEdit = false) {
    const file = e.target.files?.[0]
    if (!file) return

    const validTypes = ["image/png", "image/jpg", "image/jpeg", "image/webp", "image/x-icon"]
    if (!validTypes.includes(file.type)) {
      toast({
        variant: "destructive",
        title: "Invalid file type",
        description: "Please upload a PNG, JPG, JPEG, WEBP, or ICO file",
      })
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      toast({
        variant: "destructive",
        title: "File too large",
        description: "Icon file must be less than 2MB",
      })
      return
    }

    if (isEdit) {
      setEditIconFile(file)
      setEditIconPreview(URL.createObjectURL(file))
      setEditData({ ...editData, icon_url: "" })
    } else {
      setIconFile(file)
      setIconPreview(URL.createObjectURL(file))
      setNewApp({ ...newApp, icon_url: "" })
    }
  }

  function clearIconSelection(isEdit = false) {
    if (isEdit) {
      setEditIconFile(null)
      setEditIconPreview(null)
    } else {
      setIconFile(null)
      setIconPreview(null)
    }
  }

  function handleBulkIconFile(index: number, file: File | null) {
    if (file) {
      const validTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/x-icon"]
      if (!validTypes.includes(file.type)) {
        toast({
          variant: "destructive",
          title: "Invalid file type",
          description: "Please upload PNG, JPG, JPEG, WEBP, or ICO files only",
        })
        return
      }

      if (file.size > 2 * 1024 * 1024) {
        toast({
          variant: "destructive",
          title: "File too large",
          description: "Please upload files smaller than 2MB",
        })
        return
      }

      const reader = new FileReader()
      reader.onloadend = () => {
        setBulkIconPreviews((prev) => ({ ...prev, [index]: reader.result as string }))
      }
      reader.readAsDataURL(file)

      const updated = [...bulkApps]
      updated[index] = { ...updated[index], icon_file: file, icon_url: "" }
      setBulkApps(updated)
    } else {
      setBulkIconPreviews((prev) => {
        const newPreviews = { ...prev }
        delete newPreviews[index]
        return newPreviews
      })
      const updated = [...bulkApps]
      updated[index] = { ...updated[index], icon_file: null }
      setBulkApps(updated)
    }
  }

  // Package management functions
  function openPackagesDialog(app: PCApp) {
    setSelectedAppForPackages(app)
    setShowPackagesDialog(true)
    setPackageName("")
    setPackageDescription("")
    // Refresh packages when opening dialog
    fetchApps()
  }

  async function addPackage() {
    if (!selectedAppForPackages || !packageName.trim()) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Package name is required",
      })
      return
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      const { error } = await supabase.from("pc_app_packages").insert({
        user_id: user.id,
        app_id: selectedAppForPackages.id,
        package_name: packageName.trim(),
        description: packageDescription.trim() || null,
      })

      if (error) throw error

      toast({
        title: "Success",
        description: "Package added successfully",
      })

      setPackageName("")
      setPackageDescription("")
      fetchApps()
    } catch (error: any) {
      console.error("Error adding package:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message.includes("duplicate") ? "Package already exists" : "Failed to add package",
      })
    }
  }

  async function deletePackage(packageId: string) {
    try {
      const { error } = await supabase.from("pc_app_packages").delete().eq("id", packageId)

      if (error) throw error

      toast({
        title: "Success",
        description: "Package deleted successfully",
      })

      fetchApps()
    } catch (error) {
      console.error("Error deleting package:", error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to delete package",
      })
    }
  }

  const appPackages = selectedAppForPackages ? packages.get(selectedAppForPackages.id) || [] : []

  return (
    <div className="container mx-auto max-w-6xl p-4 md:p-6 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">PC App Management</h1>
          <p className="text-muted-foreground">Manage your tracked PC/Windows apps and websites</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setShowAddForm(!showAddForm)} variant={showAddForm ? "secondary" : "default"}>
            <Plus className="mr-2 h-4 w-4" />
            Add App
          </Button>
          <Button onClick={() => setShowBulkAdd(!showBulkAdd)} variant={showBulkAdd ? "secondary" : "outline"}>
            <Plus className="mr-2 h-4 w-4" />
            Bulk Add
          </Button>
        </div>
      </div>

      {/* Single App Add Form */}
      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle>Add New App</CardTitle>
            <CardDescription>Add a PC app or website to your tracking list</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="new-app-name">
                  App/Website Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="new-app-name"
                  placeholder="Chrome, VS Code, YouTube..."
                  value={newApp.app_name}
                  onChange={(e) => setNewApp({ ...newApp, app_name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-package-name">Package Name</Label>
                <Input
                  id="new-package-name"
                  placeholder="com.microsoft.office"
                  value={newApp.package_name}
                  onChange={(e) => setNewApp({ ...newApp, package_name: e.target.value })}
                  disabled={newApp.is_website}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-category">Category</Label>
                <Select value={newApp.category} onValueChange={(value) => setNewApp({ ...newApp, category: value })}>
                  <SelectTrigger id="new-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PC_APP_CATEGORIES.map((category) => (
                      <SelectItem key={category} value={category}>
                        {getPCCategoryDisplayName(category)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-browser-name">
                  Browser <span className="text-red-500">{newApp.is_website ? "*" : ""}</span>
                </Label>
                {newApp.is_website ? (
                  <Select
                    value={newApp.browser_name}
                    onValueChange={(value) => setNewApp({ ...newApp, browser_name: value })}
                  >
                    <SelectTrigger id="new-browser-name">
                      <SelectValue placeholder="Select a browser..." />
                    </SelectTrigger>
                    <SelectContent>
                      {browserApps.length === 0 ? (
                        <SelectItem value="" disabled>
                          No browser apps found. Add a browser app first.
                        </SelectItem>
                      ) : (
                        browserApps.map((browser) => (
                          <SelectItem key={browser.id} value={browser.app_name}>
                            <div className="flex items-center gap-2">
                              {browser.icon_url && (
                                <img
                                  src={browser.icon_url}
                                  alt={browser.app_name}
                                  className="h-4 w-4 rounded object-cover"
                                />
                              )}
                              {browser.app_name}
                            </div>
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    id="new-browser-name"
                    placeholder="N/A (not a website)"
                    value=""
                    disabled
                    className="bg-muted"
                  />
                )}
                <p className="text-xs text-muted-foreground">
                  {newApp.is_website
                    ? "Select the browser app this website runs under"
                    : "Enable 'This is a website' to select a browser"}
                </p>
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label>App Icon</Label>
                <Tabs defaultValue="url" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="url" onClick={() => clearIconSelection()}>
                      <Link2 className="mr-2 h-4 w-4" />
                      URL
                    </TabsTrigger>
                    <TabsTrigger value="upload" onClick={() => setNewApp({ ...newApp, icon_url: "" })}>
                      <Upload className="mr-2 h-4 w-4" />
                      Upload
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="url" className="space-y-2">
                    <Input
                      type="url"
                      placeholder="https://example.com/icon.png"
                      value={newApp.icon_url}
                      onChange={(e) => setNewApp({ ...newApp, icon_url: e.target.value })}
                      disabled={!!iconFile}
                    />
                    <p className="text-xs text-muted-foreground">Paste a URL to an icon image</p>
                  </TabsContent>
                  <TabsContent value="upload" className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Input
                        type="file"
                        accept="image/png,image/jpg,image/jpeg,image/webp,image/x-icon"
                        onChange={(e) => handleIconFileChange(e)}
                        disabled={!!newApp.icon_url}
                      />
                      {iconFile && (
                        <Button size="sm" variant="ghost" onClick={() => clearIconSelection()}>
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    {iconPreview && (
                      <div className="flex items-center gap-2">
                        <img
                          src={iconPreview || "/placeholder.svg"}
                          alt="Icon preview"
                          className="w-10 h-10 rounded border"
                        />
                        <span className="text-sm text-muted-foreground">{iconFile?.name}</span>
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground">Upload PNG, JPG, WEBP, or ICO (max 2MB)</p>
                  </TabsContent>
                </Tabs>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                id="new-is-website"
                checked={newApp.is_website}
                onCheckedChange={(checked) => {
                  setNewApp({
                    ...newApp,
                    is_website: checked,
                    browser_name: checked ? newApp.browser_name : "", // Clear browser when unchecked
                  })
                  if (checked && browserApps.length === 0) {
                    toast({
                      title: "No Browser Apps",
                      description: "Please add a browser app (with category 'browser') first before adding websites",
                      variant: "default",
                    })
                  }
                }}
              />
              <Label htmlFor="new-is-website" className="cursor-pointer">
                This is a website (under a browser)
              </Label>
            </div>
            {newApp.is_website && browserApps.length === 0 && (
              <div className="text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 p-3 rounded border border-amber-200 dark:border-amber-800">
                <strong>Note:</strong> No browser apps found. Please add a browser app (with category "browser") first before adding websites.
              </div>
            )}
            <div className="flex items-center space-x-2">
              <Switch
                id="new-default-tracking"
                checked={newApp.is_default_tracking}
                onCheckedChange={(checked) => setNewApp({ ...newApp, is_default_tracking: checked })}
              />
              <Label htmlFor="new-default-tracking" className="cursor-pointer">
                Set as default tracking (app will appear by default in Track Usage PC)
              </Label>
            </div>
            <Separator />
            <div className="flex gap-2">
              <Button onClick={addApp} className="flex-1" disabled={uploadingIcon}>
                <Check className="mr-2 h-4 w-4" />
                {uploadingIcon ? "Uploading..." : "Save App"}
              </Button>
              <Button variant="outline" onClick={() => setShowAddForm(false)} className="flex-1">
                <X className="mr-2 h-4 w-4" />
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Bulk Add Form - Similar structure but simplified for brevity */}
      {showBulkAdd && (
        <Card>
          <CardHeader>
            <CardTitle>Bulk Add Apps</CardTitle>
            <CardDescription>Add multiple apps at once</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {bulkApps.map((app, index) => (
                <div key={index} className="p-4 border rounded-lg space-y-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">App {index + 1}</span>
                    {bulkApps.length > 1 && (
                      <Button size="sm" variant="ghost" onClick={() => removeBulkRow(index)}>
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <Input
                      placeholder="App Name *"
                      value={app.app_name}
                      onChange={(e) => updateBulkRow(index, "app_name", e.target.value)}
                    />
                    <Input
                      placeholder="Package Name"
                      value={app.package_name}
                      onChange={(e) => updateBulkRow(index, "package_name", e.target.value)}
                      disabled={app.is_website}
                    />
                    <Select
                      value={app.category}
                      onValueChange={(value) => updateBulkRow(index, "category", value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PC_APP_CATEGORIES.map((category) => (
                          <SelectItem key={category} value={category}>
                            {getPCCategoryDisplayName(category)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {app.is_website ? (
                      <Select
                        value={app.browser_name}
                        onValueChange={(value) => updateBulkRow(index, "browser_name", value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select browser..." />
                        </SelectTrigger>
                        <SelectContent>
                          {browserApps.length === 0 ? (
                            <SelectItem value="" disabled>
                              No browser apps found
                            </SelectItem>
                          ) : (
                            browserApps.map((browser) => (
                              <SelectItem key={browser.id} value={browser.app_name}>
                                <div className="flex items-center gap-2">
                                  {browser.icon_url && (
                                    <img
                                      src={browser.icon_url}
                                      alt={browser.app_name}
                                      className="h-4 w-4 rounded object-cover"
                                    />
                                  )}
                                  {browser.app_name}
                                </div>
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input placeholder="N/A (not a website)" value="" disabled className="bg-muted" />
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">App Icon</Label>
                    <Tabs defaultValue="url" className="w-full">
                      <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="url">Icon URL</TabsTrigger>
                        <TabsTrigger value="upload">Upload File</TabsTrigger>
                      </TabsList>
                      <TabsContent value="url" className="space-y-2">
                        <Input
                          placeholder="https://example.com/icon.png"
                          value={app.icon_url}
                          onChange={(e) => {
                            updateBulkRow(index, "icon_url", e.target.value)
                            // Clear file if URL is provided
                            if (e.target.value) {
                              const updated = [...bulkApps]
                              updated[index] = { ...updated[index], icon_file: null }
                              setBulkApps(updated)
                              setBulkIconPreviews((prev) => {
                                const newPreviews = { ...prev }
                                delete newPreviews[index]
                                return newPreviews
                              })
                            }
                          }}
                        />
                        {app.icon_url && (
                          <div className="flex items-center gap-2">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={app.icon_url || "/placeholder.svg"} />
                              <AvatarFallback>{app.app_name.charAt(0)}</AvatarFallback>
                            </Avatar>
                            <span className="text-xs text-muted-foreground">Preview</span>
                          </div>
                        )}
                      </TabsContent>
                      <TabsContent value="upload" className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Input
                            id={`bulk-icon-file-${index}`}
                            type="file"
                            accept="image/png,image/jpeg,image/jpg,image/webp,image/x-icon"
                            onChange={(e) => handleBulkIconFile(index, e.target.files?.[0] || null)}
                            className="flex-1"
                          />
                          {app.icon_file && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                handleBulkIconFile(index, null)
                                const input = document.getElementById(
                                  `bulk-icon-file-${index}`,
                                ) as HTMLInputElement | null
                                if (input) input.value = ""
                              }}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                        {bulkIconPreviews[index] && (
                          <div className="flex items-center gap-2">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={bulkIconPreviews[index] || undefined} />
                              <AvatarFallback>{app.app_name.charAt(0)}</AvatarFallback>
                            </Avatar>
                            <span className="text-xs text-muted-foreground">Preview</span>
                          </div>
                        )}
                        <p className="text-xs text-muted-foreground">Max 2MB, PNG/JPG/WEBP/ICO only</p>
                      </TabsContent>
                    </Tabs>
                  </div>
                          <div className="flex items-center space-x-2">
                            <Switch
                              checked={app.is_website}
                              onCheckedChange={(checked) => {
                                updateBulkRow(index, "is_website", checked)
                                if (!checked) {
                                  updateBulkRow(index, "browser_name", "") // Clear browser when unchecked
                                }
                                if (checked && browserApps.length === 0) {
                                  toast({
                                    title: "No Browser Apps",
                                    description: "Please add a browser app (with category 'browser') first",
                                    variant: "default",
                                  })
                                }
                              }}
                            />
                            <Label className="text-sm">Is Website</Label>
                          </div>
                          {app.is_website && browserApps.length === 0 && (
                            <div className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 p-2 rounded border border-amber-200 dark:border-amber-800">
                              Add a browser app first
                            </div>
                          )}
                  <div className="flex items-center space-x-2">
                    <Switch
                      checked={app.is_default_tracking}
                      onCheckedChange={(checked) => updateBulkRow(index, "is_default_tracking", checked)}
                    />
                    <Label className="text-sm">Default tracking</Label>
                  </div>
                </div>
              ))}
            </div>
            <Button onClick={addBulkRow} variant="outline" className="w-full bg-transparent">
              <Plus className="mr-2 h-4 w-4" />
              Add Another App
            </Button>
            <Separator />
            <div className="flex gap-2">
              <Button onClick={addBulkApps} className="flex-1">
                <Check className="mr-2 h-4 w-4" />
                Save All Apps
              </Button>
              <Button variant="outline" onClick={() => setShowBulkAdd(false)} className="flex-1">
                <X className="mr-2 h-4 w-4" />
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Apps List */}
      <Card>
        <CardHeader>
          <CardTitle>Tracked Apps ({filteredAndSortedApps.length} of {apps.length})</CardTitle>
          <CardDescription>Your list of monitored PC applications and websites</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Loading apps...</div>
          ) : apps.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Monitor className="mx-auto h-12 w-12 mb-2 opacity-50" />
              <p>No apps tracked yet. Add your first app to get started.</p>
            </div>
          ) : (
            <>
              {/* Search, Filter, and Sort Controls */}
              <div className="space-y-4 mb-6">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by app name or package name..."
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    className="pl-9"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="category-filter">Filter by Category</Label>
                    <Select value={categoryFilter} onValueChange={handleCategoryFilterChange}>
                      <SelectTrigger id="category-filter">
                        <SelectValue placeholder="All Categories" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Categories</SelectItem>
                        {categories
                          .filter((cat) => cat !== "all")
                          .map((category) => (
                            <SelectItem key={category} value={category}>
                              {getPCCategoryDisplayName(category)}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="status-filter">Filter by Status</Label>
                    <Select value={statusFilter} onValueChange={handleStatusFilterChange}>
                      <SelectTrigger id="status-filter">
                        <SelectValue placeholder="All Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All</SelectItem>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                        <SelectItem value="default">Default Tracking</SelectItem>
                        <SelectItem value="not-default">Not Default Tracking</SelectItem>
                        <SelectItem value="website">Websites</SelectItem>
                        <SelectItem value="app">Apps</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="sort-by">Sort By</Label>
                    <Select value={sortBy} onValueChange={handleSortChange}>
                      <SelectTrigger id="sort-by">
                        <SelectValue placeholder="Sort by..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="name-asc">Name (A → Z)</SelectItem>
                        <SelectItem value="name-desc">Name (Z → A)</SelectItem>
                        <SelectItem value="latest">Latest Added</SelectItem>
                        <SelectItem value="oldest">Oldest Added</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Apps List */}
              {filteredAndSortedApps.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Monitor className="mx-auto h-12 w-12 mb-2 opacity-50" />
                  <p>No apps found matching your filters.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredAndSortedApps.map((app) => (
                    <div
                      key={app.id}
                      className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                    >
                      {editingId === app.id ? (
                        <div className="flex-1 space-y-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <Input
                              value={editData.app_name}
                              onChange={(e) => setEditData({ ...editData, app_name: e.target.value })}
                              placeholder="App name"
                            />
                            <Input
                              value={editData.package_name}
                              onChange={(e) => setEditData({ ...editData, package_name: e.target.value })}
                              placeholder="Package name"
                              disabled={editData.is_website}
                            />
                            <Select
                              value={editData.category}
                              onValueChange={(value) => setEditData({ ...editData, category: value })}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {PC_APP_CATEGORIES.map((category) => (
                                  <SelectItem key={category} value={category}>
                                    {getPCCategoryDisplayName(category)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {editData.is_website ? (
                              <Select
                                value={editData.browser_name}
                                onValueChange={(value) => setEditData({ ...editData, browser_name: value })}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="Select browser..." />
                                </SelectTrigger>
                                <SelectContent>
                                  {browserApps.length === 0 ? (
                                    <SelectItem value="" disabled>
                                      No browser apps found. Add a browser app first.
                                    </SelectItem>
                                  ) : (
                                    browserApps.map((browser) => (
                                      <SelectItem key={browser.id} value={browser.app_name}>
                                        <div className="flex items-center gap-2">
                                          {browser.icon_url && (
                                            <img
                                              src={browser.icon_url}
                                              alt={browser.app_name}
                                              className="h-4 w-4 rounded object-cover"
                                            />
                                          )}
                                          {browser.app_name}
                                        </div>
                                      </SelectItem>
                                    ))
                                  )}
                                </SelectContent>
                              </Select>
                            ) : (
                              <Input placeholder="N/A (not a website)" value="" disabled className="bg-muted" />
                            )}
                          </div>
                          <div className="space-y-2">
                            <Label>App Icon</Label>
                            <Tabs defaultValue={editData.icon_url ? "url" : "upload"} className="w-full">
                              <TabsList className="grid w-full grid-cols-2">
                                <TabsTrigger value="url" onClick={() => clearIconSelection(true)}>
                                  <Link2 className="mr-2 h-4 w-4" />
                                  URL
                                </TabsTrigger>
                                <TabsTrigger value="upload" onClick={() => setEditData({ ...editData, icon_url: "" })}>
                                  <Upload className="mr-2 h-4 w-4" />
                                  Upload
                                </TabsTrigger>
                              </TabsList>
                              <TabsContent value="url" className="space-y-2">
                                <Input
                                  value={editData.icon_url}
                                  onChange={(e) => setEditData({ ...editData, icon_url: e.target.value })}
                                  placeholder="Icon URL"
                                  disabled={!!editIconFile}
                                />
                                {editData.icon_url && (
                                  <div className="flex items-center gap-2">
                                    <img
                                      src={editData.icon_url || "/placeholder.svg"}
                                      alt="Icon preview"
                                      className="w-10 h-10 rounded border"
                                    />
                                    <span className="text-xs text-muted-foreground">Preview</span>
                                  </div>
                                )}
                              </TabsContent>
                              <TabsContent value="upload" className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <Input
                                    type="file"
                                    accept="image/png,image/jpeg,image/jpg,image/webp,image/x-icon"
                                    onChange={(e) => handleIconFileChange(e, true)}
                                    disabled={!!editData.icon_url}
                                  />
                                  {editIconFile && (
                                    <Button size="sm" variant="ghost" onClick={() => clearIconSelection(true)}>
                                      <X className="h-4 w-4" />
                                    </Button>
                                  )}
                                </div>
                                {editIconPreview && (
                                  <div className="flex items-center gap-2">
                                    <img
                                      src={editIconPreview || "/placeholder.svg"}
                                      alt="Icon preview"
                                      className="w-10 h-10 rounded border"
                                    />
                                    <span className="text-sm text-muted-foreground">{editIconFile?.name}</span>
                                  </div>
                                )}
                                <p className="text-xs text-muted-foreground">Upload PNG, JPG, WEBP, or ICO (max 2MB)</p>
                              </TabsContent>
                            </Tabs>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Switch
                              checked={editData.is_website}
                              onCheckedChange={(checked) => {
                                setEditData({
                                  ...editData,
                                  is_website: checked,
                                  browser_name: checked ? editData.browser_name : "", // Clear browser when unchecked
                                })
                                if (checked && browserApps.length === 0) {
                                  toast({
                                    title: "No Browser Apps",
                                    description: "Please add a browser app (with category 'browser') first",
                                    variant: "default",
                                  })
                                }
                              }}
                            />
                            <Label className="text-sm">Is Website</Label>
                          </div>
                          {editData.is_website && browserApps.length === 0 && (
                            <div className="text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 p-3 rounded border border-amber-200 dark:border-amber-800">
                              <strong>Note:</strong> No browser apps found. Please add a browser app (with category "browser") first.
                            </div>
                          )}
                          <div className="flex items-center space-x-2">
                            <Switch
                              checked={editData.is_default_tracking}
                              onCheckedChange={(checked) => setEditData({ ...editData, is_default_tracking: checked })}
                            />
                            <Label className="text-sm">Default tracking</Label>
                          </div>
                          <div className="flex gap-2">
                            <Button size="sm" onClick={() => updateApp(app.id)} className="flex-1" disabled={uploadingIcon}>
                              <Check className="h-4 w-4 mr-2" />
                              {uploadingIcon ? "Uploading..." : "Save"}
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setEditingId(null)} className="flex-1">
                              <X className="h-4 w-4 mr-2" />
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-3 flex-1">
                            {app.icon_url && (
                              <img
                                src={app.icon_url || "/placeholder.svg"}
                                alt={app.app_name}
                                className="w-10 h-10 rounded"
                              />
                            )}
                            <div className="flex flex-col">
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{app.app_name}</span>
                                {app.is_default_tracking && <Star className="h-4 w-4 fill-yellow-500 text-yellow-500" />}
                                {app.is_website && (
                                  <Badge variant="outline" className="text-xs">
                                    Website
                                  </Badge>
                                )}
                              </div>
                              {app.package_name && (
                                <span className="text-xs text-muted-foreground">{app.package_name}</span>
                              )}
                              {app.browser_name && (
                                <span className="text-xs text-muted-foreground">Browser: {app.browser_name}</span>
                              )}
                              <div className="flex gap-2 mt-1">
                                {app.category && (
                                  <Badge variant="secondary" className="text-xs">
                                    {getPCCategoryDisplayName(app.category)}
                                  </Badge>
                                )}
                                <Badge variant={app.is_active ? "default" : "outline"} className="text-xs">
                                  {app.is_active ? "Active" : "Inactive"}
                                </Badge>
                              </div>
                              {appPackages.length > 0 && (
                                <div className="flex items-center gap-1 mt-1">
                                  <Package className="h-3 w-3 text-muted-foreground" />
                                  <span className="text-xs text-muted-foreground">
                                    {appPackages.length} package{appPackages.length !== 1 ? "s" : ""}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Button size="sm" variant="ghost" onClick={() => openPackagesDialog(app)}>
                              <Package className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => toggleActive(app.id, app.is_active)}>
                              {app.is_active ? "Deactivate" : "Activate"}
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => startEdit(app)}>
                              <Edit2 className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => confirmDelete(app)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Packages Dialog */}
      <Dialog open={showPackagesDialog} onOpenChange={setShowPackagesDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manage Packages for {selectedAppForPackages?.app_name}</DialogTitle>
            <DialogDescription>Add or remove packages under this app</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Package Name</Label>
              <Input
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                placeholder="e.g., braveupdate"
              />
            </div>
            <div className="space-y-2">
              <Label>Description (Optional)</Label>
              <Input
                value={packageDescription}
                onChange={(e) => setPackageDescription(e.target.value)}
                placeholder="Optional description"
              />
            </div>
            <Button onClick={addPackage} className="w-full">
              <Plus className="mr-2 h-4 w-4" />
              Add Package
            </Button>
            <Separator />
            <div className="space-y-2">
              <Label>Existing Packages</Label>
              {appPackages.length === 0 ? (
                <p className="text-sm text-muted-foreground">No packages added yet</p>
              ) : (
                <div className="space-y-2">
                  {appPackages.map((pkg) => (
                    <div key={pkg.id} className="flex items-center justify-between p-2 border rounded">
                      <div>
                        <div className="font-medium text-sm">{pkg.package_name}</div>
                        {pkg.description && (
                          <div className="text-xs text-muted-foreground">{pkg.description}</div>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => deletePackage(pkg.id)}
                        className="text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPackagesDialog(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete App</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{appToDelete?.app_name}</strong>? This action cannot be undone and
              will remove all associated usage data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setAppToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={deleteApp}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default function PCAppsPage() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto max-w-6xl p-4 md:p-6 space-y-6">
          <div className="text-center py-8 text-muted-foreground">Loading apps...</div>
        </div>
      }
    >
      <PCAppsPageContent />
    </Suspense>
  )
}
