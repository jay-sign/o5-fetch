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

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

// Extract YouTube video ID from common URL formats
function extractYouTubeVideoId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/)([^&\s?#]+)/,
    /youtube\.com\/shorts\/([^&\s?#]+)/,
    /youtube\.com\/live\/([^&\s?#]+)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

// Check if URL is a YouTube channel or playlist
function isYouTubeChannelOrPlaylist(url: string): boolean {
  return /youtube\.com\/(channel|c|user|@|playlist|results)/.test(url);
}

// Get meta content from HTML with improved parsing
function getMetaContent(html: string, selectors: string[]): string | null {
  for (const selector of selectors) {
    // Multiple patterns for meta tag variations
    const patterns = [
      new RegExp(`<meta[^>]+property=["']${selector}["'][^>]+content=["']([^"']+)["']`, 'i'),
      new RegExp(`<meta[^>]+name=["']${selector}["'][^>]+content=["']([^"']+)["']`, 'i'),
      new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${selector}["']`, 'i'),
      new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${selector}["']`, 'i'),
      // Handle itemprop
      new RegExp(`<meta[^>]+itemprop=["']${selector}["'][^>]+content=["']([^"']+)["']`, 'i'),
    ];
    
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match?.[1]) return decodeHtmlEntities(match[1]);
    }
  }
  return null;
}

// Decode HTML entities
function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/&nbsp;/g, ' ');
}

function getTitle(html: string): string | null {
  // Try Open Graph first
  const ogTitle = getMetaContent(html, ['og:title']);
  if (ogTitle) return ogTitle;
  
  // Try Twitter card
  const twitterTitle = getMetaContent(html, ['twitter:title']);
  if (twitterTitle) return twitterTitle;
  
  // Try schema.org
  const schemaTitle = getMetaContent(html, ['name']);
  if (schemaTitle) return schemaTitle;
  
  // Fall back to title tag
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (titleMatch) return decodeHtmlEntities(titleMatch[1].trim());
  
  return null;
}

function getDescription(html: string): string | null {
  const desc = getMetaContent(html, ['og:description', 'twitter:description', 'description']);
  if (desc) return desc.slice(0, 300);
  return null;
}

function getImage(html: string, baseUrl: string): string | null {
  const image = getMetaContent(html, ['og:image', 'og:image:url', 'twitter:image', 'twitter:image:src']);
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

function getSiteName(html: string, domain: string): string | null {
  const siteName = getMetaContent(html, ['og:site_name', 'application-name', 'publisher']);
  if (siteName) return siteName;
  
  // Capitalize domain as fallback
  const parts = domain.split('.');
  if (parts.length >= 2) {
    return parts[parts.length - 2].charAt(0).toUpperCase() + parts[parts.length - 2].slice(1);
  }
  return domain;
}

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

function getFavicon(html: string, baseUrl: string): string {
  // Try to find favicon link with multiple patterns
  const iconPatterns = [
    /<link[^>]+rel=["'](?:icon|shortcut icon|apple-touch-icon)[^>]+href=["']([^"']+)["']/i,
    /<link[^>]+href=["']([^"']+)["'][^>]+rel=["'](?:icon|shortcut icon|apple-touch-icon)["']/i,
  ];
  
  for (const pattern of iconPatterns) {
    const match = html.match(pattern);
    if (match?.[1]) {
      const iconHref = match[1];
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
  }
  
  // Fall back to Google's favicon service
  const domain = getDomain(baseUrl);
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
}

// Fetch with better headers to avoid blocks and follow redirects to get actual page
async function fetchWithRetry(url: string, signal: AbortSignal): Promise<{ response: Response; finalUrl: string }> {
  const userAgents = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  ];
  
  let lastResponse: Response | null = null;
  let finalUrl = url;
  
  // Try with different user agents
  for (const ua of userAgents) {
    try {
      const response = await fetch(url, {
        signal,
        headers: {
          'User-Agent': ua,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
        },
        redirect: 'follow',
      });
      
      // Track the final URL after redirects
      finalUrl = response.url || url;
      
      if (response.ok) {
        return { response, finalUrl };
      }
      
      lastResponse = response;
      
      // If we get a 403/429, try next UA
      if (response.status === 403 || response.status === 429) {
        await response.text(); // Consume body
        continue;
      }
      
      return { response, finalUrl };
    } catch (e) {
      // Try next UA on network error
      continue;
    }
  }
  
  // Final attempt with simple bot UA
  const response = await fetch(url, {
    signal,
    headers: {
      'User-Agent': 'LinkPreviewBot/1.0',
      'Accept': 'text/html',
    },
    redirect: 'follow',
  });
  finalUrl = response.url || url;
  return { response, finalUrl };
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
    
    console.log('Fetching metadata for:', formattedUrl);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    // YouTube video: use oEmbed for reliable title/thumbnail
    const youtubeVideoId = extractYouTubeVideoId(formattedUrl);
    if (youtubeVideoId) {
      try {
        const watchUrl = `https://www.youtube.com/watch?v=${youtubeVideoId}`;
        const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;

        const oembedRes = await fetch(oembedUrl, {
          signal: controller.signal,
          headers: { 'Accept': 'application/json' },
        });

        if (oembedRes.ok) {
          const oembed = await oembedRes.json();
          clearTimeout(timeoutId);

          const metadata: LinkMetadata = {
            url: formattedUrl,
            title: oembed?.title || null,
            description: oembed?.author_name ? `By ${oembed.author_name}` : null,
            image: oembed?.thumbnail_url || `https://img.youtube.com/vi/${youtubeVideoId}/maxresdefault.jpg`,
            siteName: 'YouTube',
            favicon: 'https://www.youtube.com/s/desktop/2f190eaf/img/favicon.ico',
            domain: 'youtube.com',
            type: 'video',
          };

          console.log('YouTube oEmbed success:', { title: metadata.title });

          return new Response(
            JSON.stringify({ success: true, data: metadata }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        } else {
          await oembedRes.text(); // Consume body
        }
      } catch (e) {
        console.log('YouTube oEmbed failed:', e);
      }
    }

    // YouTube channel/playlist/search: scrape the HTML
    const isYouTubeNonVideo = isYouTubeChannelOrPlaylist(formattedUrl);
    
    try {
      const { response, finalUrl } = await fetchWithRetry(formattedUrl, controller.signal);
      clearTimeout(timeoutId);
      
      // Update domain if we followed redirects to a different site
      const actualDomain = getDomain(finalUrl);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        await response.text(); // Consume body
        const metadata: LinkMetadata = {
          url: finalUrl,
          title: null,
          description: null,
          image: null,
          siteName: actualDomain,
          favicon: `https://www.google.com/s2/favicons?domain=${actualDomain}&sz=64`,
          domain: actualDomain,
          type: 'website',
        };
        
        return new Response(
          JSON.stringify({ success: true, data: metadata }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const html = await response.text();

      // Extract metadata from final URL after redirects
      const metadata: LinkMetadata = {
        url: finalUrl,
        title: getTitle(html),
        description: getDescription(html),
        image: getImage(html, finalUrl),
        siteName: getSiteName(html, actualDomain),
        favicon: getFavicon(html, finalUrl),
        domain: actualDomain,
        type: detectType(html, finalUrl),
      };

      // Special handling for YouTube non-video pages
      if (isYouTubeNonVideo || actualDomain.includes('youtube.com') || actualDomain.includes('youtu.be')) {
        if (!metadata.favicon || metadata.favicon.includes('google.com/s2')) {
          metadata.favicon = 'https://www.youtube.com/s/desktop/2f190eaf/img/favicon.ico';
        }
        if (metadata.title === '- YouTube' || !metadata.title) {
          // Try to extract better title from URL or keep it simple
          metadata.siteName = 'YouTube';
        }
      }

      console.log('Extracted metadata:', { title: metadata.title, hasImage: !!metadata.image, domain: actualDomain, finalUrl });

      return new Response(
        JSON.stringify({ success: true, data: metadata }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } catch (fetchError) {
      clearTimeout(timeoutId);
      
      console.log('Fetch failed:', fetchError);
      
      // Return fallback metadata
      const metadata: LinkMetadata = {
        url: formattedUrl,
        title: null,
        description: null,
        image: null,
        siteName: domain,
        favicon: `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
        domain,
        type: isYouTubeNonVideo ? 'video' : 'website',
      };
      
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
