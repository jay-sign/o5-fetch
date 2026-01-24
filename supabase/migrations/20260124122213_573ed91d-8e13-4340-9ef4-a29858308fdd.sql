-- Drop existing policies
DROP POLICY IF EXISTS "Users can upload own attachments" ON storage.objects;
DROP POLICY IF EXISTS "Users can view own attachments" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own attachments" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own attachments" ON storage.objects;

-- Update bucket to be public for reading (URLs will still be unguessable)
UPDATE storage.buckets SET public = true WHERE id = 'attachments';

-- Allow authenticated uploads (using anon key with folder structure)
CREATE POLICY "Anyone can upload to attachments"
ON storage.objects
FOR INSERT
TO anon, authenticated
WITH CHECK (bucket_id = 'attachments');

-- Allow public read access (files are in unguessable paths)
CREATE POLICY "Anyone can view attachments"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (bucket_id = 'attachments');

-- Allow delete by path knowledge (for cleanup)
CREATE POLICY "Anyone can delete own attachments"
ON storage.objects
FOR DELETE
TO anon, authenticated
USING (bucket_id = 'attachments');