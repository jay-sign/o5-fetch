const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface LinkMetadata {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  favicon: string | null;
  domain: string;
  type: 'article' | 'video' | 'product' | 'website';
}

// Extract domain from URL
function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

// Get meta content from HTML
function getMetaContent(html: string, selectors: string[]): string | null {
  for (const selector of selectors) {
    // Try property attribute
    const propertyMatch = html.match(new RegExp(`<meta[^>]+property=["']${selector}["'][^>]+content=["']([^"']+)["']`, 'i'));
    if (propertyMatch) return propertyMatch[1];
    
    // Try name attribute
    const nameMatch = html.match(new RegExp(`<meta[^>]+name=["']${selector}["'][^>]+content=["']([^"']+)["']`, 'i'));
    if (nameMatch) return nameMatch[1];
    
    // Try reversed order (content before property/name)
    const reversedPropMatch = html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${selector}["']`, 'i'));
    if (reversedPropMatch) return reversedPropMatch[1];
    
    const reversedNameMatch = html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${selector}["']`, 'i'));
    if (reversedNameMatch) return reversedNameMatch[1];
  }
  return null;
}

// Get title from HTML
function getTitle(html: string): string | null {
  // Try Open Graph first
  const ogTitle = getMetaContent(html, ['og:title']);
  if (ogTitle) return ogTitle;
  
  // Try Twitter card
  const twitterTitle = getMetaContent(html, ['twitter:title']);
  if (twitterTitle) return twitterTitle;
  
  // Fall back to title tag
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (titleMatch) return titleMatch[1].trim();
  
  return null;
}

// Get description from HTML
function getDescription(html: string): string | null {
  const desc = getMetaContent(html, ['og:description', 'twitter:description', 'description']);
  if (desc) return desc.slice(0, 200);
  return null;
}

// Get image from HTML
function getImage(html: string, baseUrl: string): string | null {
  const image = getMetaContent(html, ['og:image', 'twitter:image', 'twitter:image:src']);
  if (!image) return null;
  
  // Make relative URLs absolute
  if (image.startsWith('//')) {
    return 'https:' + image;
  }
  if (image.startsWith('/')) {
    try {
      const url = new URL(baseUrl);
      return `${url.protocol}//${url.host}${image}`;
    } catch {
      return image;
    }
  }
  return image;
}

// Get site name
function getSiteName(html: string, domain: string): string | null {
  const siteName = getMetaContent(html, ['og:site_name', 'application-name']);
  if (siteName) return siteName;
  
  // Capitalize domain as fallback
  const parts = domain.split('.');
  if (parts.length >= 2) {
    return parts[parts.length - 2].charAt(0).toUpperCase() + parts[parts.length - 2].slice(1);
  }
  return domain;
}

// Detect content type
function detectType(html: string, url: string): 'article' | 'video' | 'product' | 'website' {
  const ogType = getMetaContent(html, ['og:type']);
  
  if (ogType) {
    if (ogType.includes('video')) return 'video';
    if (ogType.includes('article') || ogType.includes('blog')) return 'article';
    if (ogType.includes('product')) return 'product';
  }
  
  // URL-based detection
  if (url.includes('youtube.com') || url.includes('youtu.be') || url.includes('vimeo.com') || url.includes('twitch.tv')) {
    return 'video';
  }
  if (url.includes('/product') || url.includes('/shop') || url.includes('amazon.com') || url.includes('ebay.com')) {
    return 'product';
  }
  if (url.includes('/blog') || url.includes('/article') || url.includes('/post') || url.includes('medium.com')) {
    return 'article';
  }
  
  return 'website';
}

// Extract YouTube video ID from URL
function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/)([^&\s?#]+)/,
    /youtube\.com\/shorts\/([^&\s?#]+)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

// Fetch YouTube metadata via oEmbed API
async function fetchYouTubeMetadata(url: string, videoId: string): Promise<LinkMetadata | null> {
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
    const response = await fetch(oembedUrl, {
      headers: { 'Accept': 'application/json' },
    });
    
    if (!response.ok) return null;
    
    const data = await response.json();
    
    return {
      url,
      title: data.title || null,
      description: null, // oEmbed doesn't provide description
      image: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      siteName: data.author_name ? `${data.author_name} • YouTube` : 'YouTube',
      favicon: 'https://www.youtube.com/s/desktop/2f190eaf/img/favicon.ico',
      domain: 'youtube.com',
      type: 'video',
    };
  } catch (error) {
    console.error('YouTube oEmbed failed:', error);
    return null;
  }
}

// Get favicon
function getFavicon(html: string, baseUrl: string): string {
  // Try to find favicon link
  const iconMatch = html.match(/<link[^>]+rel=["'](?:icon|shortcut icon|apple-touch-icon)["'][^>]+href=["']([^"']+)["']/i);
  const reversedMatch = html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["'](?:icon|shortcut icon|apple-touch-icon)["']/i);
  
  const iconHref = iconMatch?.[1] || reversedMatch?.[1];
  
  if (iconHref) {
    if (iconHref.startsWith('//')) return 'https:' + iconHref;
    if (iconHref.startsWith('http')) return iconHref;
    if (iconHref.startsWith('/')) {
      try {
        const url = new URL(baseUrl);
        return `${url.protocol}//${url.host}${iconHref}`;
      } catch {
        return iconHref;
      }
    }
  }
  
  // Fall back to Google's favicon service
  const domain = getDomain(baseUrl);
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { url } = await req.json();

    if (!url) {
      return new Response(
        JSON.stringify({ success: false, error: 'URL is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Format URL
    let formattedUrl = url.trim();
    if (!formattedUrl.startsWith('http://') && !formattedUrl.startsWith('https://')) {
      formattedUrl = `https://${formattedUrl}`;
    }

    const domain = getDomain(formattedUrl);
    const youtubeId = extractYouTubeId(formattedUrl);
    
    console.log('Fetching metadata for:', formattedUrl, youtubeId ? `(YouTube: ${youtubeId})` : '');

    // Handle YouTube specially via oEmbed API
    if (youtubeId) {
      const ytMetadata = await fetchYouTubeMetadata(formattedUrl, youtubeId);
      if (ytMetadata) {
        console.log('YouTube metadata:', { title: ytMetadata.title, channel: ytMetadata.siteName });
        return new Response(
          JSON.stringify({ success: true, data: ytMetadata }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      // Fallback if oEmbed fails
      const fallback: LinkMetadata = {
        url: formattedUrl,
        title: 'YouTube Video',
        description: null,
        image: `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`,
        siteName: 'YouTube',
        favicon: 'https://www.youtube.com/s/desktop/2f190eaf/img/favicon.ico',
        domain: 'youtube.com',
        type: 'video',
      };
      return new Response(
        JSON.stringify({ success: true, data: fallback }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch the page for non-YouTube links
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(formattedUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; LinkPreviewBot/1.0; +https://lovable.dev)',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
        },
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      // Only process HTML content
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        // Return basic metadata for non-HTML
        const metadata: LinkMetadata = {
          url: formattedUrl,
          title: null,
          description: null,
          image: null,
          siteName: domain,
          favicon: `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
          domain,
          type: 'website',
        };
        
        return new Response(
          JSON.stringify({ success: true, data: metadata }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const html = await response.text();

      // Extract metadata
      const metadata: LinkMetadata = {
        url: formattedUrl,
        title: getTitle(html),
        description: getDescription(html),
        image: getImage(html, formattedUrl),
        siteName: getSiteName(html, domain),
        favicon: getFavicon(html, formattedUrl),
        domain,
        type: detectType(html, formattedUrl),
      };

      console.log('Extracted metadata:', { title: metadata.title, hasImage: !!metadata.image });

      return new Response(
        JSON.stringify({ success: true, data: metadata }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } catch (fetchError) {
      clearTimeout(timeoutId);
      
      // Return fallback metadata on fetch error
      const metadata: LinkMetadata = {
        url: formattedUrl,
        title: null,
        description: null,
        image: null,
        siteName: domain,
        favicon: `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
        domain,
        type: 'website',
      };
      
      console.log('Fetch failed, returning fallback:', fetchError);
      
      return new Response(
        JSON.stringify({ success: true, data: metadata, partial: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
