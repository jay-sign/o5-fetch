import { useState, useMemo, useEffect, useRef, forwardRef } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Conversation } from '@/types/conversation';

interface ConversationSearchProps {
  conversations: Conversation[];
  onSelectConversation: (id: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export const ConversationSearch = forwardRef<HTMLDivElement, ConversationSearchProps>(
  function ConversationSearch({
    conversations,
    onSelectConversation,
    isOpen,
    onClose,
  }, ref) {
    const [query, setQuery] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);
    
    // Filter conversations by title and message content
    const results = useMemo(() => {
      if (!query.trim()) return conversations.slice(0, 10);
      
      const lowerQuery = query.toLowerCase();
      return conversations
        .filter(c => {
          // Match title
          if (c.title.toLowerCase().includes(lowerQuery)) return true;
          // Match any message content
          return c.messages.some(m => 
            m.content.toLowerCase().includes(lowerQuery)
          );
        })
        .slice(0, 10);
    }, [conversations, query]);
    
    // Focus input when opened
    useEffect(() => {
      if (isOpen && inputRef.current) {
        inputRef.current.focus();
      }
    }, [isOpen]);
    
    // Close on escape
    useEffect(() => {
      const handleKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      if (isOpen) {
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
      }
    }, [isOpen, onClose]);
    
    if (!isOpen) return null;
    
    return (
      <div ref={ref} className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]">
        {/* Backdrop */}
        <div 
          className="absolute inset-0 bg-overlay/60 backdrop-blur-sm"
          onClick={onClose}
        />
        
        {/* Modal */}
        <div className={cn(
          "relative w-full max-w-lg mx-4",
          "bg-popover",
          "rounded-2xl shadow-2xl shadow-overlay/50",
          "overflow-hidden",
          "animate-in fade-in slide-in-from-top-4 duration-200"
        )}>
          {/* Search input */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
            <Search className="w-4 h-4 text-muted-foreground" strokeWidth={2.25} />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search conversations..."
              className={cn(
                "flex-1 bg-transparent text-foreground",
                "placeholder:text-muted-foreground focus:outline-none",
                "text-[15px]"
              )}
            />
            {query && (
              <button 
                onClick={() => setQuery('')}
                className="p-1 rounded text-muted-foreground hover:text-secondary-foreground"
              >
                <X className="w-3.5 h-3.5" strokeWidth={2.25} />
              </button>
            )}
          </div>
          
          {/* Results */}
          <div className="max-h-[300px] overflow-y-auto py-2">
            {results.length === 0 ? (
              <div className="px-4 py-8 text-center text-muted-foreground text-sm">
                No conversations found
              </div>
            ) : (
              results.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    onSelectConversation(c.id);
                    onClose();
                  }}
                  className={cn(
                    "w-full text-left px-4 py-2.5",
                    "hover:bg-accent transition-colors"
                  )}
                >
                  <p className="text-[14px] text-foreground truncate">
                    {c.title}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {c.messages.length} messages
                  </p>
                </button>
              ))
            )}
          </div>
          
          {/* Footer hint */}
          <div className="px-4 py-2 border-t border-border bg-secondary/20">
            <p className="text-[10px] text-muted-foreground text-center">
              Press <kbd className="px-1 py-0.5 rounded bg-accent text-secondary-foreground">ESC</kbd> to close
            </p>
          </div>
        </div>
      </div>
    );
  }
);
