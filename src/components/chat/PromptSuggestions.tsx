import { useState, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { Sparkles, RefreshCw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface PromptSuggestionsProps {
  onSelectPrompt: (prompt: string) => void;
  className?: string;
}

// Fallback suggestions if API fails
const FALLBACK_SUGGESTIONS = [
  "What are the implications of AI on global labor markets?",
  "How is climate policy evolving in major economies?",
  "Analyze the current state of semiconductor supply chains",
  "What are emerging trends in renewable energy storage?",
  "How are central banks responding to persistent inflation?",
  "What technological breakthroughs are reshaping healthcare?",
];

export function PromptSuggestions({ onSelectPrompt, className }: PromptSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<string[]>(FALLBACK_SUGGESTIONS);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchSuggestions = useCallback(async () => {
    try {
      const { data, error } = await supabase.functions.invoke('generate-suggestions', {
        body: { type: 'home' }
      });

      if (error) {
        console.error('Error fetching suggestions:', error);
        return;
      }

      if (data?.suggestions && Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setSuggestions(data.suggestions.slice(0, 6));
      }
    } catch (err) {
      console.error('Failed to fetch suggestions:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchSuggestions();
  }, [fetchSuggestions]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchSuggestions();
  };

  return (
    <div className={cn("w-full max-w-2xl mx-auto", className)}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-2 text-foreground/40">
          <Sparkles className="w-3.5 h-3.5" />
          <span className="text-xs font-medium tracking-wide uppercase">
            Explore
          </span>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className={cn(
            "p-1.5 rounded-md text-foreground/30 hover:text-foreground/60",
            "hover:bg-white/[0.04] transition-all duration-200",
            "disabled:opacity-50 disabled:cursor-not-allowed"
          )}
          title="Refresh suggestions"
        >
          <RefreshCw className={cn(
            "w-3.5 h-3.5",
            isRefreshing && "animate-spin"
          )} />
        </button>
      </div>

      {/* Suggestions Grid */}
      <div className={cn(
        "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
        isLoading && "opacity-60"
      )}>
        {suggestions.map((suggestion, index) => (
          <button
            key={`${suggestion}-${index}`}
            onClick={() => onSelectPrompt(suggestion)}
            className={cn(
              "group relative text-left px-4 py-3 rounded-xl",
              "bg-white/[0.02] hover:bg-white/[0.05]",
              "border border-white/[0.04] hover:border-white/[0.08]",
              "transition-all duration-200",
              "focus:outline-none focus:ring-1 focus:ring-white/10"
            )}
            style={{
              animationDelay: `${index * 50}ms`,
            }}
          >
            <p className={cn(
              "text-[13px] leading-relaxed text-foreground/60",
              "group-hover:text-foreground/80 transition-colors duration-200",
              "line-clamp-2"
            )}>
              {suggestion}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
