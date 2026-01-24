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
  
  // Fall back to Google's favicon service (use domain_url for better reliability)
  const domain = getDomain(baseUrl);
  return `https://www.google.com/s2/favicons?sz=64&domain_url=${encodeURIComponent(`https://${domain}`)}`;
}

// Fetch with better headers to avoid blocks
async function fetchWithRetry(url: string, signal: AbortSignal): Promise<Response> {
  const userAgents = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  ];
  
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
        },
        redirect: 'follow',
      });
      
      if (response.ok) return response;
      
      // If we get a 403/429, try next UA
      if (response.status === 403 || response.status === 429) {
        await response.text(); // Consume body
        continue;
      }
      
      return response;
    } catch (e) {
      // Try next UA on network error
      continue;
    }
  }
  
  // Final attempt with simple bot UA
  return fetch(url, {
    signal,
    headers: {
      'User-Agent': 'LinkPreviewBot/1.0',
      'Accept': 'text/html',
    },
  });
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

    // YouTube channel/playlist/search: scrape the HTML with better extraction
    const isYouTubeNonVideo = isYouTubeChannelOrPlaylist(formattedUrl);
    
    try {
      const response = await fetchWithRetry(formattedUrl, controller.signal);
      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        await response.text(); // Consume body
        const metadata: LinkMetadata = {
          url: formattedUrl,
          title: null,
          description: null,
          image: null,
          siteName: domain,
          favicon: `https://www.google.com/s2/favicons?sz=64&domain_url=${encodeURIComponent(`https://${domain}`)}`,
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

      // Special handling for YouTube non-video pages - extract channel/search info
      if (isYouTubeNonVideo) {
        metadata.siteName = 'YouTube';
        metadata.favicon = 'https://www.youtube.com/s/desktop/2f190eaf/img/favicon.ico';
        metadata.type = 'video';
        
        // Try to extract channel name from title or page content
        if (!metadata.title) {
          // Try various YouTube-specific patterns
          const channelMatch = html.match(/"channelName"\s*:\s*"([^"]+)"/);
          if (channelMatch) {
            metadata.title = channelMatch[1];
          } else {
            // Try the owner name pattern
            const ownerMatch = html.match(/"ownerChannelName"\s*:\s*"([^"]+)"/);
            if (ownerMatch) {
              metadata.title = ownerMatch[1];
            }
          }
        }
        
        // Try to get channel thumbnail/avatar
        if (!metadata.image) {
          const thumbMatch = html.match(/"avatar"\s*:\s*\{\s*"thumbnails"\s*:\s*\[\s*\{\s*"url"\s*:\s*"([^"]+)"/);
          if (thumbMatch) {
            metadata.image = thumbMatch[1].replace(/\\u0026/g, '&');
          }
        }
        
        // For search results, extract what was searched
        if (formattedUrl.includes('results?search_query=')) {
          const searchQuery = formattedUrl.match(/search_query=([^&]+)/);
          if (searchQuery) {
            const query = decodeURIComponent(searchQuery[1].replace(/\+/g, ' '));
            metadata.title = `Search: ${query}`;
            metadata.description = `YouTube search results for "${query}"`;
          }
        }
      }

      console.log('Extracted metadata:', { title: metadata.title, hasImage: !!metadata.image, domain });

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
