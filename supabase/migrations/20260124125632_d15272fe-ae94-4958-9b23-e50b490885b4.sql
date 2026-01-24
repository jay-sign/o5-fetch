-- Update attachments bucket to allow all file types by removing MIME type restrictions
UPDATE storage.buckets
SET allowed_mime_types = NULL
WHERE id = 'attachments';