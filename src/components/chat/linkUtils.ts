import React from 'react';

// Detect link type
export type LinkType = 'youtube' | 'twitter' | 'github' | 'spotify' | 'reddit' | 'linkedin' | 'instagram' | 'medium' | 'stackoverflow' | 'dribbble' | 'figma' | 'notion' | 'discord' | 'slack' | 'generic';

export function detectLinkType(url: string): LinkType {
  if (url.includes('youtube.com') || url.includes('youtu.be')) return 'youtube';
  if (url.includes('twitter.com') || url.includes('x.com')) return 'twitter';
  if (url.includes('github.com')) return 'github';
  if (url.includes('spotify.com')) return 'spotify';
  if (url.includes('reddit.com')) return 'reddit';
  if (url.includes('linkedin.com')) return 'linkedin';
  if (url.includes('instagram.com')) return 'instagram';
  if (url.includes('medium.com')) return 'medium';
  if (url.includes('stackoverflow.com')) return 'stackoverflow';
  if (url.includes('dribbble.com')) return 'dribbble';
  if (url.includes('figma.com')) return 'figma';
  if (url.includes('notion.so') || url.includes('notion.site')) return 'notion';
  if (url.includes('discord.gg') || url.includes('discord.com')) return 'discord';
  if (url.includes('slack.com')) return 'slack';
  return 'generic';
}

// Extract YouTube video ID from various YouTube URL formats
export function extractYouTubeId(url: string): string | null {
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

// Get domain from URL
export function getDomain(url: string): string {
  try {
    const domain = new URL(url).hostname.replace('www.', '');
    return domain;
  } catch {
    return url;
  }
}

// Platform brand colors and icons
export const platformConfig: Record<LinkType, { color: string; bgColor: string; label: string }> = {
  youtube: { color: 'text-red-500', bgColor: 'bg-red-500/10', label: 'YouTube' },
  twitter: { color: 'text-sky-400', bgColor: 'bg-sky-400/10', label: 'X / Twitter' },
  github: { color: 'text-foreground', bgColor: 'bg-foreground/10', label: 'GitHub' },
  spotify: { color: 'text-green-500', bgColor: 'bg-green-500/10', label: 'Spotify' },
  reddit: { color: 'text-orange-500', bgColor: 'bg-orange-500/10', label: 'Reddit' },
  linkedin: { color: 'text-blue-600', bgColor: 'bg-blue-600/10', label: 'LinkedIn' },
  instagram: { color: 'text-pink-500', bgColor: 'bg-pink-500/10', label: 'Instagram' },
  medium: { color: 'text-foreground', bgColor: 'bg-foreground/10', label: 'Medium' },
  stackoverflow: { color: 'text-orange-500', bgColor: 'bg-orange-500/10', label: 'Stack Overflow' },
  dribbble: { color: 'text-pink-400', bgColor: 'bg-pink-400/10', label: 'Dribbble' },
  figma: { color: 'text-purple-500', bgColor: 'bg-purple-500/10', label: 'Figma' },
  notion: { color: 'text-foreground', bgColor: 'bg-foreground/10', label: 'Notion' },
  discord: { color: 'text-indigo-400', bgColor: 'bg-indigo-400/10', label: 'Discord' },
  slack: { color: 'text-purple-500', bgColor: 'bg-purple-500/10', label: 'Slack' },
  generic: { color: 'text-foreground/60', bgColor: 'bg-foreground/5', label: '' },
};

// Safe link opener - uses window.open to bypass iframe restrictions
export function openLink(url: string, e: React.MouseEvent) {
  e.preventDefault();
  e.stopPropagation();
  window.open(url, '_blank', 'noopener,noreferrer');
}

// Parse message content and extract URLs
export function extractUrls(text: string): string[] {
  const urlRegex = /(https?:\/\/[^\s<>"'\]()]+)/gi;
  const matches = text.match(urlRegex) || [];
  // Clean up URLs - remove trailing punctuation
  const cleanedUrls = matches.map(url => {
    // Remove trailing punctuation that's not part of the URL
    return url.replace(/[.,;:!?)]+$/, '');
  });
  // Deduplicate
  return [...new Set(cleanedUrls)];
}
