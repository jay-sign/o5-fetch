import { useState } from 'react';
import { cn } from '@/lib/utils';
import { Check, Copy, Terminal } from 'lucide-react';
import { copyToClipboardSilent } from '@/lib/export';

interface CodeBlockProps {
  code: string;
  language?: string;
  inline?: boolean;
}

// Language display names and colors
const LANGUAGE_META: Record<string, { label: string; color: string }> = {
  javascript: { label: 'JavaScript', color: 'text-accent-foreground' },
  js: { label: 'JavaScript', color: 'text-accent-foreground' },
  typescript: { label: 'TypeScript', color: 'text-accent-foreground' },
  ts: { label: 'TypeScript', color: 'text-accent-foreground' },
  tsx: { label: 'TSX', color: 'text-accent-foreground' },
  jsx: { label: 'JSX', color: 'text-accent-foreground' },
  python: { label: 'Python', color: 'text-accent-foreground' },
  py: { label: 'Python', color: 'text-accent-foreground' },
  html: { label: 'HTML', color: 'text-accent-foreground' },
  css: { label: 'CSS', color: 'text-accent-foreground' },
  scss: { label: 'SCSS', color: 'text-accent-foreground' },
  json: { label: 'JSON', color: 'text-accent-foreground' },
  bash: { label: 'Bash', color: 'text-accent-foreground' },
  sh: { label: 'Shell', color: 'text-accent-foreground' },
  shell: { label: 'Shell', color: 'text-accent-foreground' },
  sql: { label: 'SQL', color: 'text-accent-foreground' },
  markdown: { label: 'Markdown', color: 'text-foreground' },
  md: { label: 'Markdown', color: 'text-foreground' },
  yaml: { label: 'YAML', color: 'text-accent-foreground' },
  yml: { label: 'YAML', color: 'text-accent-foreground' },
  rust: { label: 'Rust', color: 'text-accent-foreground' },
  go: { label: 'Go', color: 'text-accent-foreground' },
  java: { label: 'Java', color: 'text-accent-foreground' },
  c: { label: 'C', color: 'text-accent-foreground' },
  cpp: { label: 'C++', color: 'text-accent-foreground' },
  csharp: { label: 'C#', color: 'text-accent-foreground' },
  cs: { label: 'C#', color: 'text-accent-foreground' },
  php: { label: 'PHP', color: 'text-accent-foreground' },
  ruby: { label: 'Ruby', color: 'text-accent-foreground' },
  swift: { label: 'Swift', color: 'text-accent-foreground' },
  kotlin: { label: 'Kotlin', color: 'text-accent-foreground' },
  plaintext: { label: 'Text', color: 'text-muted-foreground' },
  text: { label: 'Text', color: 'text-muted-foreground' },
};

export function CodeBlock({ code, language, inline }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  
  const handleCopy = async () => {
    const success = await copyToClipboardSilent(code);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  
  // Inline code
  if (inline) {
    return (
      <code className={cn(
        "px-1.5 py-0.5 rounded-md font-mono text-[13px]",
        "bg-code text-code-foreground",
        "border border-border"
      )}>
        {code}
      </code>
    );
  }
  
  const lang = language?.toLowerCase() || 'plaintext';
  const meta = LANGUAGE_META[lang] || { label: lang.toUpperCase(), color: 'text-muted-foreground' };
  
  return (
    <div className={cn(
      "group relative rounded-xl overflow-hidden",
      "bg-[hsl(var(--card))] border border-border"
    )}>
      {/* Header */}
      <div className={cn(
        "flex items-center justify-between px-4 py-2.5",
        "bg-secondary/30 border-b border-border"
      )}>
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-muted-foreground" />
          <span className={cn("text-xs font-medium tracking-wide uppercase", meta.color)}>
            {meta.label}
          </span>
        </div>
        
        {/* Copy button */}
        <button
          onClick={handleCopy}
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded-md",
            "text-xs font-medium",
            "transition-all duration-200",
            copied 
              ? "bg-accent/50 text-accent-foreground" 
              : "text-muted-foreground hover:text-foreground hover:bg-accent"
          )}
        >
          {copied ? (
            <>
              <Check className="w-3 h-3" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      
      {/* Code content */}
      <div className="overflow-x-auto">
        <pre className={cn(
          "p-4 font-mono text-sm leading-relaxed",
          "text-secondary-foreground",
          "whitespace-pre-wrap break-words"
        )}>
          <code className="block">{code}</code>
        </pre>
      </div>
    </div>
  );
}
