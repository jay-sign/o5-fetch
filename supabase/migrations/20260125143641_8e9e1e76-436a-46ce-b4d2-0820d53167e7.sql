-- Create thumbnails bucket for compressed previews
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('thumbnails', 'thumbnails', true, 5242880)
ON CONFLICT (id) DO NOTHING;

-- Allow public read access to thumbnails
CREATE POLICY "Public thumbnail read access"
ON storage.objects FOR SELECT
USING (bucket_id = 'thumbnails');

-- Allow authenticated users to upload thumbnails
CREATE POLICY "Authenticated users can upload thumbnails"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'thumbnails' 
  AND auth.role() = 'authenticated'
);

-- Allow service role to manage thumbnails (for edge function)
CREATE POLICY "Service role can manage thumbnails"
ON storage.objects FOR ALL
USING (bucket_id = 'thumbnails')
WITH CHECK (bucket_id = 'thumbnails');