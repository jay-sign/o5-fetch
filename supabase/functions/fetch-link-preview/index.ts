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
  finalUrl?: string;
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

// Resolve redirects and get final URL
async function resolveRedirects(url: string, signal: AbortSignal, maxRedirects = 5): Promise<string> {
  let currentUrl = url;
  let redirectCount = 0;
  
  while (redirectCount < maxRedirects) {
    try {
      const response = await fetch(currentUrl, {
        method: 'HEAD',
        signal,
        redirect: 'manual',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
      });

      // Check for redirect
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (location) {
          // Handle relative redirects
          if (location.startsWith('/')) {
            const base = new URL(currentUrl);
            currentUrl = `${base.protocol}//${base.host}${location}`;
          } else if (!location.startsWith('http')) {
            currentUrl = new URL(location, currentUrl).href;
          } else {
            currentUrl = location;
          }
          redirectCount++;
          continue;
        }
      }

      // Also check for meta refresh or JS redirects by fetching HTML
      if (response.status === 200) {
        // Return the final URL
        return currentUrl;
      }

      break;
    } catch (e) {
      // If HEAD fails, try with GET
      break;
    }
  }

  return currentUrl;
}

// Fetch with better headers to avoid blocks
async function fetchWithRetry(url: string, signal: AbortSignal): Promise<{ response: Response; finalUrl: string }> {
  const userAgents = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'Twitterbot/1.0',
  ];
  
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
        },
        redirect: 'follow',
      });
      
      // Track final URL after redirects
      if (response.url && response.url !== url) {
        finalUrl = response.url;
      }
      
      if (response.ok) return { response, finalUrl };
      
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
  
  if (response.url && response.url !== url) {
    finalUrl = response.url;
  }
  
  return { response, finalUrl };
}

// Check for meta refresh or canonical URL in HTML
function extractCanonicalOrRefresh(html: string, baseUrl: string): string | null {
  // Check for canonical link
  const canonicalMatch = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i) ||
                         html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i);
  if (canonicalMatch?.[1]) {
    const canonical = canonicalMatch[1];
    if (canonical.startsWith('http')) return canonical;
    if (canonical.startsWith('/')) {
      try {
        const url = new URL(baseUrl);
        return `${url.protocol}//${url.host}${canonical}`;
      } catch {
        return null;
      }
    }
  }
  
  // Check for meta refresh
  const refreshMatch = html.match(/<meta[^>]+http-equiv=["']refresh["'][^>]+content=["'][^"']*url=([^"';\s]+)/i);
  if (refreshMatch?.[1]) {
    const refreshUrl = refreshMatch[1];
    if (refreshUrl.startsWith('http')) return refreshUrl;
    if (refreshUrl.startsWith('/')) {
      try {
        const url = new URL(baseUrl);
        return `${url.protocol}//${url.host}${refreshUrl}`;
      } catch {
        return null;
      }
    }
  }
  
  return null;
}

// Check if URL is a known binary/media file that we should skip fetching
function isKnownBinaryUrl(url: string): boolean {
  const binaryExtensions = [
    '.mp4', '.mp3', '.avi', '.mov', '.wmv', '.flv', '.webm', '.mkv', '.m4v',
    '.wav', '.ogg', '.aac', '.flac', '.m4a',
    '.zip', '.rar', '.7z', '.tar', '.gz', '.bz2',
    '.exe', '.dmg', '.pkg', '.deb', '.rpm', '.msi',
    '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
    '.iso', '.bin', '.img',
  ];
  
  const urlLower = url.toLowerCase();
  const urlPath = urlLower.split('?')[0]; // Remove query params for extension check
  
  // Check file extensions
  for (const ext of binaryExtensions) {
    if (urlPath.endsWith(ext)) return true;
  }
  
  // Check for known storage/CDN patterns with binary content
  if (urlLower.includes('storage.googleapis.com') && 
      (urlLower.includes('.mp4') || urlLower.includes('.mp3') || urlLower.includes('.mov'))) {
    return true;
  }
  
  return false;
}

// Get basic metadata for binary files without fetching
function getBinaryFileMetadata(url: string): LinkMetadata {
  const domain = getDomain(url);
  const urlPath = url.split('?')[0];
  const fileName = urlPath.split('/').pop() || 'File';
  const decodedFileName = decodeURIComponent(fileName);
  
  // Detect type from extension
  const ext = decodedFileName.split('.').pop()?.toLowerCase() || '';
  let type: 'video' | 'article' | 'product' | 'website' = 'website';
  if (['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mkv', 'm4v'].includes(ext)) {
    type = 'video';
  }
  
  return {
    url,
    title: decodedFileName,
    description: `${ext.toUpperCase()} file`,
    image: null,
    siteName: domain,
    favicon: `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
    domain,
    type,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { url, resolveRedirects: shouldResolve } = await req.json();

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

    // Early exit for known binary files to avoid memory issues
    if (isKnownBinaryUrl(formattedUrl)) {
      console.log('Skipping binary file URL:', formattedUrl);
      const metadata = getBinaryFileMetadata(formattedUrl);
      return new Response(
        JSON.stringify({ success: true, data: metadata }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // Reduced timeout

    // Resolve redirects first if requested
    let targetUrl = formattedUrl;
    if (shouldResolve) {
      try {
        targetUrl = await resolveRedirects(formattedUrl, controller.signal);
        console.log('Resolved redirects:', formattedUrl, '->', targetUrl);
      } catch (e) {
        console.log('Redirect resolution failed, using original URL');
      }
    }

    const domain = getDomain(targetUrl);
    
    console.log('Fetching metadata for:', targetUrl);

    // YouTube video: use oEmbed for reliable title/thumbnail
    const youtubeVideoId = extractYouTubeVideoId(targetUrl);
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
            finalUrl: targetUrl !== formattedUrl ? targetUrl : undefined,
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
    const isYouTubeNonVideo = isYouTubeChannelOrPlaylist(targetUrl);
    
    try {
      // First, do a HEAD request to check content-type before fetching body
      // This prevents loading large binary files into memory
      try {
        const headResponse = await fetch(targetUrl, {
          method: 'HEAD',
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          },
        });
        
        const contentType = headResponse.headers.get('content-type') || '';
        const contentLength = headResponse.headers.get('content-length');
        
        // Skip if content is too large (> 5MB) or not HTML
        const maxSize = 5 * 1024 * 1024;
        if (contentLength && parseInt(contentLength) > maxSize) {
          console.log('Skipping large file:', contentLength, 'bytes');
          clearTimeout(timeoutId);
          const resolvedDomain = getDomain(targetUrl);
          return new Response(
            JSON.stringify({ success: true, data: getBinaryFileMetadata(targetUrl) }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        
        // Skip non-HTML content types entirely (don't even try to read body)
        if (!contentType.includes('text/html') && 
            !contentType.includes('application/xhtml') && 
            !contentType.includes('text/plain') &&
            contentType !== '') {
          console.log('Skipping non-HTML content-type:', contentType);
          clearTimeout(timeoutId);
          const resolvedDomain = getDomain(targetUrl);
          const metadata: LinkMetadata = {
            url: formattedUrl,
            title: null,
            description: null,
            image: null,
            siteName: resolvedDomain,
            favicon: `https://www.google.com/s2/favicons?domain=${resolvedDomain}&sz=64`,
            domain: resolvedDomain,
            type: 'website',
            finalUrl: targetUrl !== formattedUrl ? targetUrl : undefined,
          };
          return new Response(
            JSON.stringify({ success: true, data: metadata }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      } catch (headErr) {
        console.log('HEAD request failed, continuing with GET:', headErr);
      }
      
      const { response, finalUrl } = await fetchWithRetry(targetUrl, controller.signal);
      
      // Update target if we got a different final URL
      const resolvedUrl = finalUrl || targetUrl;
      const resolvedDomain = getDomain(resolvedUrl);
      
      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        // For non-HTML, just return basic metadata without consuming potentially large body
        response.body?.cancel(); // Cancel the body stream instead of reading it
        const metadata: LinkMetadata = {
          url: formattedUrl,
          title: null,
          description: null,
          image: null,
          siteName: resolvedDomain,
          favicon: `https://www.google.com/s2/favicons?domain=${resolvedDomain}&sz=64`,
          domain: resolvedDomain,
          type: 'website',
          finalUrl: resolvedUrl !== formattedUrl ? resolvedUrl : undefined,
        };
        
        return new Response(
          JSON.stringify({ success: true, data: metadata }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const html = await response.text();
      
      // Check for canonical or refresh redirects in HTML
      const htmlRedirect = extractCanonicalOrRefresh(html, resolvedUrl);
      const effectiveUrl = htmlRedirect || resolvedUrl;
      const effectiveDomain = getDomain(effectiveUrl);

      // Extract metadata
      const metadata: LinkMetadata = {
        url: formattedUrl,
        title: getTitle(html),
        description: getDescription(html),
        image: getImage(html, effectiveUrl),
        siteName: getSiteName(html, effectiveDomain),
        favicon: getFavicon(html, effectiveUrl),
        domain: effectiveDomain,
        type: detectType(html, effectiveUrl),
        finalUrl: effectiveUrl !== formattedUrl ? effectiveUrl : undefined,
      };

      // Special handling for YouTube non-video pages
      if (isYouTubeNonVideo) {
        metadata.siteName = 'YouTube';
        metadata.favicon = 'https://www.youtube.com/s/desktop/2f190eaf/img/favicon.ico';
        metadata.type = 'video';
      }
      
      // Special handling for Google's vertex AI redirect links
      if (formattedUrl.includes('vertexaisearch.cloud.google.com/grounding-api-redirect')) {
        // These are redirect URLs, use the resolved data
        if (effectiveUrl !== formattedUrl) {
          metadata.domain = effectiveDomain;
        }
      }

      console.log('Extracted metadata:', { 
        title: metadata.title, 
        hasImage: !!metadata.image, 
        domain: metadata.domain,
        finalUrl: metadata.finalUrl 
      });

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
