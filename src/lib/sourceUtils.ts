import type { Source } from '@/types/conversation';

/**
 * Guess the source type from a URL.
 * Used for categorizing sources in the UI.
 */
export function guessSourceType(url: string): Source['type'] {
  const lowerUrl = url.toLowerCase();
  
  // Academic sources
  if (lowerUrl.includes('arxiv') || lowerUrl.includes('scholar') || 
      lowerUrl.includes('.edu') || lowerUrl.includes('pubmed') ||
      lowerUrl.includes('researchgate') || lowerUrl.includes('ieee') ||
      lowerUrl.includes('jstor') || lowerUrl.includes('springer') ||
      lowerUrl.includes('nature.com') || lowerUrl.includes('sciencedirect')) {
    return 'academic';
  }
  
  // News sources
  if (lowerUrl.includes('news') || lowerUrl.includes('cnn') || 
      lowerUrl.includes('bbc') || lowerUrl.includes('reuters') ||
      lowerUrl.includes('nytimes') || lowerUrl.includes('theguardian') ||
      lowerUrl.includes('aljazeera') || lowerUrl.includes('washingtonpost') ||
      lowerUrl.includes('apnews') || lowerUrl.includes('bloomberg') ||
      lowerUrl.includes('forbes') || lowerUrl.includes('wsj')) {
    return 'news';
  }
  
  // Reports and official sources
  if (lowerUrl.includes('.gov') || lowerUrl.includes('who.int') ||
      lowerUrl.includes('statista') || lowerUrl.includes('report') ||
      lowerUrl.includes('worldbank') || lowerUrl.includes('imf.org') ||
      lowerUrl.includes('.un.org') || lowerUrl.includes('europa.eu')) {
    return 'report';
  }
  
  // Social media
  if (lowerUrl.includes('twitter') || lowerUrl.includes('reddit') || 
      lowerUrl.includes('linkedin') || lowerUrl.includes('facebook') ||
      lowerUrl.includes('x.com') || lowerUrl.includes('youtube') ||
      lowerUrl.includes('medium.com') || lowerUrl.includes('substack')) {
    return 'social';
  }
  
  return 'article';
}

/**
 * Get a human-readable label for source types.
 */
export const SOURCE_TYPE_LABELS: Record<Source['type'], string> = {
  article: 'Articles',
  news: 'News',
  academic: 'Academic',
  report: 'Reports',
  social: 'Social',
  other: 'Other',
};
