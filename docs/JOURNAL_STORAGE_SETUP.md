# Journal Photo Storage Setup Guide

This guide explains how to set up the storage bucket for journal photos in Supabase. **The bucket must be created manually through the Supabase dashboard.**

## Quick Setup Steps

1. **Create the Storage Bucket** in Supabase Dashboard
2. **Set up RLS Policies** for security
3. **Verify the setup** by uploading a test photo

---

## Step-by-Step Instructions

### Step 1: Create the Storage Bucket

1. Open your **Supabase Dashboard**
2. Navigate to **Storage** in the left sidebar
3. Click **"New bucket"** or **"Create bucket"**
4. Configure:
   - **Bucket name:** `journal-photos` (must be exactly this)
   - **Public bucket:** Leave **UNCHECKED** (keep it private for security)
   - Click **"Create bucket"**

> **Note:** The bucket name must be exactly `journal-photos` (lowercase, with hyphen) as this is hardcoded in the application.

---

### Step 2: Set Up Row Level Security (RLS) Policies

After creating the bucket, add 3 RLS policies to control access. These policies ensure users can only access their own photos.

#### Navigate to Policies

1. In Supabase Dashboard, go to **Storage**
2. Click on the `journal-photos` bucket
3. Go to the **Policies** tab (or navigate to Storage > Policies and filter by `journal-photos`)

---

#### Policy 1: Allow Users to Upload Their Own Photos

1. Click **"New Policy"** or **"Add Policy"**
2. Configure:
   - **Policy name:** `Users can upload their own photos`
   - **Allowed operation:** Select **INSERT**
   - **Policy definition (Using RLS Editor):**
     - Click **"Use RLS Editor"** or **"Custom"**
     - Paste this SQL:
     ```sql
     bucket_id = 'journal-photos' AND auth.uid()::text = (storage.foldername(name))[1]
     ```
   - Click **"Save"** or **"Create"**

**What this does:** Allows users to upload photos only to folders named with their user ID.

---

#### Policy 2: Allow Users to Read Their Own Photos

1. Click **"New Policy"** again
2. Configure:
   - **Policy name:** `Users can read their own photos`
   - **Allowed operation:** Select **SELECT**
   - **Policy definition:**
     ```sql
     bucket_id = 'journal-photos' AND auth.uid()::text = (storage.foldername(name))[1]
     ```
   - Click **"Save"**

**What this does:** Allows users to view/download photos only from their own folders.

---

#### Policy 3: Allow Users to Delete Their Own Photos

1. Click **"New Policy"** again
2. Configure:
   - **Policy name:** `Users can delete their own photos`
   - **Allowed operation:** Select **DELETE**
   - **Policy definition:**
     ```sql
     bucket_id = 'journal-photos' AND auth.uid()::text = (storage.foldername(name))[1]
     ```
   - Click **"Save"**

**What this does:** Allows users to delete photos only from their own folders.

---

### Step 3: Verify Setup

1. Go back to your application
2. Create a new journal entry with a photo
3. The upload should succeed without errors
4. Check Supabase Storage > `journal-photos` - you should see a folder structure like:
   ```
   {your-user-id}/
     └── {life-day-id}/
         └── {timestamp}.jpg
   ```

---

## File Structure

Photos are stored using this path format:
```
{user_id}/{life_day_id}/{timestamp}.{file_extension}
```

**Example:**
```
abc123-def456-.../xyz789-uvw012-.../1704123456789.jpg
```

This structure ensures:
- ✅ Each user's photos are isolated in their own folder
- ✅ Photos are organized by journal entry (life_day)
- ✅ File names are unique (timestamp-based)

---

## Understanding the RLS Policy

The policy uses this condition:
```sql
auth.uid()::text = (storage.foldername(name))[1]
```

This means:
- `auth.uid()` = Currently authenticated user's ID
- `(storage.foldername(name))[1]` = First folder in the file path
- Since files are stored as `{user_id}/{life_day_id}/filename`, the first folder (`[1]`) is the user ID

**Example:**
- File path: `abc123-def456-.../xyz789-uvw012-.../photo.jpg`
- First folder: `abc123-def456-...`
- Policy checks: Is the logged-in user's ID equal to `abc123-def456-...`?
- If yes → Access allowed ✅
- If no → Access denied ❌

---

## Troubleshooting

### Error: "Bucket not found"

**Problem:** The storage bucket `journal-photos` doesn't exist in Supabase.

**Solution:**
1. ✅ Follow **Step 1** above to create the bucket
2. ✅ Make sure the bucket name is exactly `journal-photos` (with hyphen, lowercase)
3. ✅ Refresh your application and try uploading again

---

### Error: "new row violates row-level security policy"

**Problem:** The RLS policies are blocking the upload.

**Possible causes:**
1. Policies not created yet
2. Policy definition is incorrect
3. File path doesn't match the policy structure

**Solution:**
1. ✅ Verify all 3 policies exist (INSERT, SELECT, DELETE)
2. ✅ Check that policy definitions match exactly:
   ```sql
   bucket_id = 'journal-photos' AND auth.uid()::text = (storage.foldername(name))[1]
   ```
3. ✅ Make sure you're logged in (authenticated) when uploading
4. ✅ Verify the bucket name in policies matches `journal-photos`

---

### Photos Upload But Don't Display

**Problem:** Upload succeeds but photos don't show when viewing journal entries.

**Possible causes:**
1. SELECT policy not set up
2. Bucket visibility issue
3. File path mismatch

**Solution:**
1. ✅ Verify the SELECT policy is created and active
2. ✅ Check browser console for errors
3. ✅ Verify the `storage_path` is saved correctly in the database

---

### Error: "Permission denied" or "Access denied"

**Problem:** RLS policies are blocking access.

**Solution:**
1. ✅ Verify you're authenticated (logged in)
2. ✅ Check that policies allow the current user
3. ✅ Verify file path structure matches: `{user_id}/{life_day_id}/...`

---

## Database Tables (Already Created)

The following tables are created via SQL scripts:

- **`journal_entries`** - Stores journal text and metadata
  - Created by: `scripts/002_create_journal_tables.sql`
  
- **`journal_photos`** - Stores file path references
  - Created by: `scripts/002_create_journal_tables.sql`
  - Links to `journal_entries` via `journal_entry_id`
  - Stores `storage_path` which is the file path in Storage

---

## Storage Bucket Configuration

### Bucket Settings

- **Name:** `journal-photos`
- **Visibility:** Private (recommended for security)
- **File size limit:** Default (adjust if needed in Supabase settings)

### Why Private?

- **Security:** Only authenticated users can access photos
- **Privacy:** Users can only see their own photos
- **RLS Protection:** Row Level Security policies enforce access control

---

## Verification Checklist

After setup, verify:

- [ ] Bucket `journal-photos` exists in Storage
- [ ] Bucket is set to Private (not Public)
- [ ] INSERT policy exists and is active
- [ ] SELECT policy exists and is active
- [ ] DELETE policy exists and is active
- [ ] Can upload a test photo without errors
- [ ] Can view uploaded photos in journal entries
- [ ] Can delete journal entries with photos

---

## SQL Script Reference

**File:** `scripts/008_create_storage_bucket.sql`

**Note:** This file contains setup instructions in comment form. It **cannot** create the bucket automatically because Supabase Storage buckets must be created through:
- Supabase Dashboard UI ✅ (easiest)
- Supabase CLI
- Supabase Management API

The SQL file is for documentation purposes only.

---

## Code Implementation Details

### Upload Path Structure

Files are uploaded with this path:
```typescript
const fileName = `${user.id}/${lifeDayId}/${Date.now()}.${fileExt}`
```

This creates folders like:
```
{user_id}/{life_day_id}/{timestamp}.{ext}
```

### Photo URL Generation

Currently uses `getPublicUrl()`:
```typescript
supabase.storage.from("journal-photos").getPublicUrl(photo.storage_path)
```

**Note:** Even with a private bucket, `getPublicUrl()` creates a URL, but access is still controlled by RLS policies. If you need truly private access, consider using signed URLs instead.

---

## Related Files

- `scripts/002_create_journal_tables.sql` - Database tables
- `scripts/008_create_storage_bucket.sql` - Setup instructions (comments)
- `app/(app)/journal/new/page.tsx` - Photo upload code
- `app/(app)/journal/page.tsx` - Photo display code

---

## Next Steps After Setup

1. ✅ Test creating a journal entry with photos
2. ✅ Verify photos appear in the journal view
3. ✅ Test editing journal entries with photos
4. ✅ Test deleting journal entries (photos should be deleted too)

---

## Security Best Practices

1. **Keep bucket private** - Don't make it public
2. **Use RLS policies** - Always enforce access control
3. **File path structure** - Organize by user_id to match policies
4. **Regular backups** - Consider backing up important photos
5. **Monitor usage** - Check Storage usage in Supabase dashboard

---

## Need More Help?

- Check Supabase Storage documentation
- Verify all steps were completed
- Check browser console for detailed error messages
- Ensure Storage is enabled in your Supabase project
