import { useState, useEffect, useCallback, memo } from 'react';
import { cn } from '@/lib/utils';
import { ArrowRight, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface FollowUpSuggestionsProps {
  researchTopic: string;
  researchContent: string;
  onSelectPrompt: (prompt: string) => void;
  onDismiss?: () => void;
  className?: string;
}

export const FollowUpSuggestions = memo(function FollowUpSuggestions({
  researchTopic,
  researchContent,
  onSelectPrompt,
  onDismiss,
  className,
}: FollowUpSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDismissed, setIsDismissed] = useState(false);

  const fetchSuggestions = useCallback(async () => {
    if (!researchContent || researchContent.length < 100) {
      setIsLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke('generate-suggestions', {
        body: { 
          type: 'followup',
          topic: researchTopic,
          context: researchContent.slice(0, 3000) // Limit context size
        }
      });

      if (error) {
        console.error('Error fetching follow-up suggestions:', error);
        return;
      }

      if (data?.suggestions && Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setSuggestions(data.suggestions.slice(0, 4));
      }
    } catch (err) {
      console.error('Failed to fetch follow-up suggestions:', err);
    } finally {
      setIsLoading(false);
    }
  }, [researchTopic, researchContent]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSuggestions();
    }, 500); // Small delay to avoid calling during streaming

    return () => clearTimeout(timer);
  }, [fetchSuggestions]);

  const handleDismiss = () => {
    setIsDismissed(true);
    onDismiss?.();
  };

  if (isDismissed || (!isLoading && suggestions.length === 0)) {
    return null;
  }

  return (
    <div className={cn(
      "mt-6 pt-5 border-t border-white/[0.04]",
      "animate-in fade-in slide-in-from-bottom-2 duration-300",
      className
    )}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-[11px] font-medium tracking-wide uppercase text-foreground/30">
          Continue exploring
        </span>
        <button
          onClick={handleDismiss}
          className={cn(
            "p-1 rounded-md text-foreground/20 hover:text-foreground/50",
            "hover:bg-white/[0.04] transition-all duration-200"
          )}
          title="Dismiss suggestions"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Suggestion chips */}
      {isLoading ? (
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className={cn(
                "h-8 rounded-lg bg-white/[0.02] animate-pulse",
                i === 1 && "w-48",
                i === 2 && "w-36",
                i === 3 && "w-52"
              )}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((suggestion, index) => (
            <button
              key={`${suggestion}-${index}`}
              onClick={() => onSelectPrompt(suggestion)}
              className={cn(
                "group inline-flex items-center gap-1.5",
                "px-3 py-1.5 rounded-lg",
                "bg-white/[0.03] hover:bg-white/[0.06]",
                "border border-white/[0.05] hover:border-white/[0.1]",
                "text-[12px] text-foreground/50 hover:text-foreground/80",
                "transition-all duration-200",
                "focus:outline-none focus:ring-1 focus:ring-white/10"
              )}
            >
              <span className="max-w-[280px] truncate">{suggestion}</span>
              <ArrowRight className={cn(
                "w-3 h-3 opacity-0 -translate-x-1",
                "group-hover:opacity-100 group-hover:translate-x-0",
                "transition-all duration-200"
              )} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
});
