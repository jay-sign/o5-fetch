import { useState, useMemo, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Conversation } from '@/types/conversation';

interface ConversationSearchProps {
  conversations: Conversation[];
  onSelectConversation: (id: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export function ConversationSearch({
  conversations,
  onSelectConversation,
  isOpen,
  onClose,
}: ConversationSearchProps) {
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
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] sm:pt-[15vh] px-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className={cn(
        "relative w-full max-w-md sm:max-w-lg",
        "bg-[#0a0a0a] border border-white/[0.08]",
        "rounded-2xl shadow-2xl shadow-black/60",
        "overflow-hidden",
        "animate-in fade-in zoom-in-95 duration-200"
      )}>
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.05]">
          <Search className="w-4 h-4 text-foreground/25 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations..."
            className={cn(
              "flex-1 bg-transparent text-foreground/85",
              "placeholder:text-foreground/25 focus:outline-none",
              "text-[15px]"
            )}
          />
          {query && (
            <button 
              onClick={() => setQuery('')}
              className="p-1.5 rounded-lg text-foreground/30 hover:text-foreground/60 hover:bg-white/[0.05] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        
        {/* Results */}
        <div className="max-h-[280px] sm:max-h-[320px] overflow-y-auto overscroll-contain py-1.5">
          {results.length === 0 ? (
            <div className="px-4 py-10 text-center text-foreground/25 text-[13px]">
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
                  "hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors"
                )}
              >
                <p className="text-[13px] sm:text-[14px] text-foreground/65 truncate">
                  {c.title}
                </p>
                <p className="text-[10px] sm:text-[11px] text-foreground/25 mt-0.5">
                  {c.messages.length} messages
                </p>
              </button>
            ))
          )}
        </div>
        
        {/* Footer hint */}
        <div className="px-4 py-2 border-t border-white/[0.04] bg-white/[0.015]">
          <p className="text-[10px] text-foreground/20 text-center">
            Press <kbd className="px-1.5 py-0.5 rounded bg-white/[0.05] text-foreground/35 font-mono">ESC</kbd> to close
          </p>
        </div>
      </div>
    </div>
  );
}
