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
  type: 'article' | 'video' | 'product' | 'website' | 'profile' | 'repository';
}

// Platform-specific info
const PLATFORM_INFO: Record<string, { name: string; favicon: string; type: LinkMetadata['type'] }> = {
  'youtube.com': { name: 'YouTube', favicon: 'https://www.youtube.com/s/desktop/c01ea7e3/img/favicon_144x144.png', type: 'video' },
  'youtu.be': { name: 'YouTube', favicon: 'https://www.youtube.com/s/desktop/c01ea7e3/img/favicon_144x144.png', type: 'video' },
  'github.com': { name: 'GitHub', favicon: 'https://github.githubassets.com/favicons/favicon.svg', type: 'repository' },
  'twitter.com': { name: 'X', favicon: 'https://abs.twimg.com/favicons/twitter.3.ico', type: 'profile' },
  'x.com': { name: 'X', favicon: 'https://abs.twimg.com/favicons/twitter.3.ico', type: 'profile' },
  'linkedin.com': { name: 'LinkedIn', favicon: 'https://static.licdn.com/aero-v1/sc/h/akt4ae504epesldzj74dzred8', type: 'profile' },
  'instagram.com': { name: 'Instagram', favicon: 'https://static.cdninstagram.com/rsrc.php/v3/yG/r/De-Dwpd5CHc.png', type: 'profile' },
  'reddit.com': { name: 'Reddit', favicon: 'https://www.redditstatic.com/shreddit/assets/favicon/192x192.png', type: 'website' },
  'medium.com': { name: 'Medium', favicon: 'https://miro.medium.com/v2/1*m-R_BkNf1Qjr1YbyOIJY2w.png', type: 'article' },
  'dev.to': { name: 'DEV', favicon: 'https://dev-to-uploads.s3.amazonaws.com/uploads/logos/resized_logo_UQww2soKuUsjaOGNB38o.png', type: 'article' },
  'stackoverflow.com': { name: 'Stack Overflow', favicon: 'https://cdn.sstatic.net/Sites/stackoverflow/Img/favicon.ico', type: 'website' },
  'notion.so': { name: 'Notion', favicon: 'https://www.notion.so/images/favicon.ico', type: 'website' },
  'figma.com': { name: 'Figma', favicon: 'https://static.figma.com/app/icon/1/favicon.png', type: 'website' },
  'dribbble.com': { name: 'Dribbble', favicon: 'https://cdn.dribbble.com/assets/favicon-b38525134603b9513174ec887944bde1a869eb6cd414f4f1ac2c9c1dad3cc6c.ico', type: 'website' },
  'behance.net': { name: 'Behance', favicon: 'https://a5.behance.net/favicon.ico', type: 'website' },
  'codepen.io': { name: 'CodePen', favicon: 'https://cpwebassets.codepen.io/assets/favicon/favicon-aec34940fbc1a6e787974dcd360f2c6b63348d4b1f4e06c77743096d55480f33.ico', type: 'website' },
  'codesandbox.io': { name: 'CodeSandbox', favicon: 'https://codesandbox.io/favicon.ico', type: 'website' },
  'spotify.com': { name: 'Spotify', favicon: 'https://open.spotifycdn.com/cdn/images/favicon.0f31d2ea.ico', type: 'website' },
  'soundcloud.com': { name: 'SoundCloud', favicon: 'https://a-v2.sndcdn.com/assets/images/sc-icons/favicon-2cadd14bdb.ico', type: 'website' },
  'twitch.tv': { name: 'Twitch', favicon: 'https://static.twitchcdn.net/assets/favicon-32-e29e246c157142c94346.png', type: 'video' },
  'vimeo.com': { name: 'Vimeo', favicon: 'https://f.vimeocdn.com/images_v6/favicon.ico', type: 'video' },
  'producthunt.com': { name: 'Product Hunt', favicon: 'https://ph-static.imgix.net/ph-ios-icon.png', type: 'product' },
  'amazon.com': { name: 'Amazon', favicon: 'https://www.amazon.com/favicon.ico', type: 'product' },
  'npmjs.com': { name: 'npm', favicon: 'https://static-production.npmjs.com/b0f1a8318363185cc2ea6a40ac23eeb2.png', type: 'repository' },
  'arxiv.org': { name: 'arXiv', favicon: 'https://static.arxiv.org/static/browse/0.3.4/images/icons/favicon.ico', type: 'article' },
  'wikipedia.org': { name: 'Wikipedia', favicon: 'https://en.wikipedia.org/static/favicon/wikipedia.ico', type: 'article' },
  'docs.google.com': { name: 'Google Docs', favicon: 'https://ssl.gstatic.com/docs/documents/images/kix-favicon7.ico', type: 'website' },
  'drive.google.com': { name: 'Google Drive', favicon: 'https://ssl.gstatic.com/images/branding/product/1x/drive_2020q4_48dp.png', type: 'website' },
  'vercel.com': { name: 'Vercel', favicon: 'https://assets.vercel.com/image/upload/front/favicon/vercel/favicon.ico', type: 'website' },
  'netlify.com': { name: 'Netlify', favicon: 'https://www.netlify.com/favicon/icon.svg', type: 'website' },
  'huggingface.co': { name: 'Hugging Face', favicon: 'https://huggingface.co/favicon.ico', type: 'repository' },
};

// Extract domain from URL
function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

// Get platform info
function getPlatformInfo(domain: string): { name: string; favicon: string; type: LinkMetadata['type'] } | null {
  // Check exact match first
  if (PLATFORM_INFO[domain]) return PLATFORM_INFO[domain];
  
  // Check partial matches
  for (const [key, info] of Object.entries(PLATFORM_INFO)) {
    if (domain.includes(key.split('.')[0])) return info;
  }
  return null;
}

// More robust meta content extraction
function getMetaContent(html: string, properties: string[]): string | null {
  for (const prop of properties) {
    // Multiple regex patterns to catch various formats
    const patterns = [
      // Standard: <meta property="og:title" content="...">
      new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i'),
      // Reversed: <meta content="..." property="og:title">
      new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i'),
      // With spaces and other attributes
      new RegExp(`<meta[^>]*(?:property|name)\\s*=\\s*["']${prop}["'][^>]*content\\s*=\\s*["']([^"']+)["']`, 'i'),
      new RegExp(`<meta[^>]*content\\s*=\\s*["']([^"']+)["'][^>]*(?:property|name)\\s*=\\s*["']${prop}["']`, 'i'),
    ];
    
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match && match[1]) {
        return decodeHtmlEntities(match[1].trim());
      }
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
  if (titleMatch) return decodeHtmlEntities(titleMatch[1].trim());
  
  return null;
}

// Get description from HTML
function getDescription(html: string): string | null {
  const desc = getMetaContent(html, ['og:description', 'twitter:description', 'description']);
  if (desc) return desc.slice(0, 200);
  return null;
}

// Get image from HTML with better URL handling
function getImage(html: string, baseUrl: string): string | null {
  const image = getMetaContent(html, ['og:image', 'twitter:image', 'twitter:image:src']);
  if (!image) return null;
  
  return resolveUrl(image, baseUrl);
}

// Resolve relative URLs
function resolveUrl(url: string, base: string): string {
  if (!url) return url;
  
  // Already absolute
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  
  // Protocol-relative
  if (url.startsWith('//')) return 'https:' + url;
  
  // Relative URL
  try {
    const baseUrl = new URL(base);
    if (url.startsWith('/')) {
      return `${baseUrl.protocol}//${baseUrl.host}${url}`;
    }
    // Relative path
    return `${baseUrl.protocol}//${baseUrl.host}/${url}`;
  } catch {
    return url;
  }
}

// Get site name
function getSiteName(html: string, domain: string): string | null {
  const siteName = getMetaContent(html, ['og:site_name', 'application-name']);
  if (siteName) return siteName;
  
  // Use platform info
  const platformInfo = getPlatformInfo(domain);
  if (platformInfo) return platformInfo.name;
  
  // Capitalize domain as fallback
  const parts = domain.split('.');
  if (parts.length >= 1) {
    const name = parts[0];
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
  return domain;
}

// Detect content type
function detectType(html: string, url: string, domain: string): LinkMetadata['type'] {
  // Check platform info first
  const platformInfo = getPlatformInfo(domain);
  if (platformInfo) return platformInfo.type;
  
  const ogType = getMetaContent(html, ['og:type']);
  
  if (ogType) {
    if (ogType.includes('video')) return 'video';
    if (ogType.includes('article') || ogType.includes('blog')) return 'article';
    if (ogType.includes('product')) return 'product';
    if (ogType.includes('profile')) return 'profile';
  }
  
  // URL-based detection
  if (url.includes('/blog') || url.includes('/article') || url.includes('/post') || url.includes('/news')) {
    return 'article';
  }
  if (url.includes('/product') || url.includes('/shop') || url.includes('/buy')) {
    return 'product';
  }
  if (url.includes('/user/') || url.includes('/profile') || url.includes('/@')) {
    return 'profile';
  }
  
  return 'website';
}

// Get favicon with platform fallback
function getFavicon(html: string, baseUrl: string, domain: string): string {
  // Check platform info first
  const platformInfo = getPlatformInfo(domain);
  if (platformInfo) return platformInfo.favicon;
  
  // Try to find favicon link in HTML
  const iconPatterns = [
    /<link[^>]+rel=["'](?:icon|shortcut icon|apple-touch-icon)[^"']*["'][^>]+href=["']([^"']+)["']/i,
    /<link[^>]+href=["']([^"']+)["'][^>]+rel=["'](?:icon|shortcut icon|apple-touch-icon)[^"']*["']/i,
  ];
  
  for (const pattern of iconPatterns) {
    const match = html.match(pattern);
    if (match && match[1]) {
      return resolveUrl(match[1], baseUrl);
    }
  }
  
  // Fall back to Google's favicon service
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
}

// Generate smart title from URL for known platforms
function generateSmartTitle(url: string, domain: string): string | null {
  try {
    const urlObj = new URL(url);
    const path = urlObj.pathname;
    const search = urlObj.searchParams;
    
    // YouTube
    if (domain.includes('youtube') || domain.includes('youtu.be')) {
      if (path.includes('/watch')) return 'YouTube Video';
      if (path.includes('/results')) {
        const query = search.get('search_query');
        return query ? `Search: ${decodeURIComponent(query.replace(/\+/g, ' '))}` : 'YouTube Search';
      }
      if (path.includes('/channel') || path.includes('/c/') || path.includes('/@')) return 'YouTube Channel';
      if (path.includes('/playlist')) return 'YouTube Playlist';
      return 'YouTube';
    }
    
    // GitHub
    if (domain.includes('github')) {
      const parts = path.split('/').filter(Boolean);
      if (parts.length >= 2) {
        if (parts.length === 2) return `${parts[0]}/${parts[1]}`;
        if (parts[2] === 'issues') return `Issue · ${parts[0]}/${parts[1]}`;
        if (parts[2] === 'pull') return `PR · ${parts[0]}/${parts[1]}`;
        if (parts[2] === 'blob' || parts[2] === 'tree') return `${parts[0]}/${parts[1]}`;
        return `${parts[0]}/${parts[1]}`;
      }
      if (parts.length === 1) return `@${parts[0]}`;
    }
    
    // Twitter/X
    if (domain.includes('twitter') || domain.includes('x.com')) {
      const parts = path.split('/').filter(Boolean);
      if (parts.length >= 1) {
        if (parts[1] === 'status') return `Post by @${parts[0]}`;
        return `@${parts[0]}`;
      }
    }
    
    // Reddit
    if (domain.includes('reddit')) {
      const parts = path.split('/').filter(Boolean);
      if (parts[0] === 'r' && parts[1]) return `r/${parts[1]}`;
      if (parts[0] === 'u' && parts[1]) return `u/${parts[1]}`;
    }
    
    // LinkedIn
    if (domain.includes('linkedin')) {
      const parts = path.split('/').filter(Boolean);
      if (parts[0] === 'in') return 'LinkedIn Profile';
      if (parts[0] === 'company') return 'LinkedIn Company';
      if (parts[0] === 'posts') return 'LinkedIn Post';
    }
    
    // Medium
    if (domain.includes('medium')) {
      if (path.startsWith('/@')) return `Medium · ${path.split('/')[1]}`;
      return 'Medium Article';
    }
    
    // Stack Overflow
    if (domain.includes('stackoverflow')) {
      if (path.includes('/questions/')) return 'Stack Overflow Question';
      if (path.includes('/users/')) return 'Stack Overflow User';
    }
    
    // npm
    if (domain.includes('npmjs')) {
      const parts = path.split('/').filter(Boolean);
      if (parts[0] === 'package' && parts[1]) return `npm: ${parts[1]}`;
    }
    
    return null;
  } catch {
    return null;
  }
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
    const platformInfo = getPlatformInfo(domain);
    
    console.log('Fetching metadata for:', formattedUrl, 'domain:', domain);

    // Fetch the page
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(formattedUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
          'Cache-Control': 'no-cache',
        },
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      // Only process HTML content
      const contentType = response.headers.get('content-type') || '';
      
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        // Return basic metadata for non-HTML with smart title
        const metadata: LinkMetadata = {
          url: formattedUrl,
          title: generateSmartTitle(formattedUrl, domain),
          description: null,
          image: null,
          siteName: platformInfo?.name || getSiteName('', domain),
          favicon: platformInfo?.favicon || `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
          domain,
          type: platformInfo?.type || 'website',
        };
        
        console.log('Non-HTML response, using smart metadata:', metadata.title);
        
        return new Response(
          JSON.stringify({ success: true, data: metadata }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const html = await response.text();

      // Extract metadata
      let title = getTitle(html);
      
      // Use smart title as fallback
      if (!title) {
        title = generateSmartTitle(formattedUrl, domain);
      }

      const metadata: LinkMetadata = {
        url: formattedUrl,
        title,
        description: getDescription(html),
        image: getImage(html, formattedUrl),
        siteName: getSiteName(html, domain),
        favicon: getFavicon(html, formattedUrl, domain),
        domain,
        type: detectType(html, formattedUrl, domain),
      };

      console.log('Extracted metadata:', { 
        title: metadata.title?.slice(0, 50), 
        hasImage: !!metadata.image,
        siteName: metadata.siteName 
      });

      return new Response(
        JSON.stringify({ success: true, data: metadata }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } catch (fetchError) {
      clearTimeout(timeoutId);
      
      // Return smart fallback metadata on fetch error
      const smartTitle = generateSmartTitle(formattedUrl, domain);
      
      const metadata: LinkMetadata = {
        url: formattedUrl,
        title: smartTitle,
        description: null,
        image: null,
        siteName: platformInfo?.name || getSiteName('', domain),
        favicon: platformInfo?.favicon || `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
        domain,
        type: platformInfo?.type || 'website',
      };
      
      console.log('Fetch failed, using smart fallback:', smartTitle, fetchError);
      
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
