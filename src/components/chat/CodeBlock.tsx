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
  javascript: { label: 'JavaScript', color: 'text-yellow-400' },
  js: { label: 'JavaScript', color: 'text-yellow-400' },
  typescript: { label: 'TypeScript', color: 'text-blue-400' },
  ts: { label: 'TypeScript', color: 'text-blue-400' },
  tsx: { label: 'TSX', color: 'text-blue-400' },
  jsx: { label: 'JSX', color: 'text-yellow-400' },
  python: { label: 'Python', color: 'text-green-400' },
  py: { label: 'Python', color: 'text-green-400' },
  html: { label: 'HTML', color: 'text-orange-400' },
  css: { label: 'CSS', color: 'text-pink-400' },
  scss: { label: 'SCSS', color: 'text-pink-400' },
  json: { label: 'JSON', color: 'text-yellow-300' },
  bash: { label: 'Bash', color: 'text-green-300' },
  sh: { label: 'Shell', color: 'text-green-300' },
  shell: { label: 'Shell', color: 'text-green-300' },
  sql: { label: 'SQL', color: 'text-cyan-400' },
  markdown: { label: 'Markdown', color: 'text-white' },
  md: { label: 'Markdown', color: 'text-white' },
  yaml: { label: 'YAML', color: 'text-red-300' },
  yml: { label: 'YAML', color: 'text-red-300' },
  rust: { label: 'Rust', color: 'text-orange-400' },
  go: { label: 'Go', color: 'text-cyan-400' },
  java: { label: 'Java', color: 'text-red-400' },
  c: { label: 'C', color: 'text-blue-300' },
  cpp: { label: 'C++', color: 'text-blue-300' },
  csharp: { label: 'C#', color: 'text-purple-400' },
  cs: { label: 'C#', color: 'text-purple-400' },
  php: { label: 'PHP', color: 'text-purple-300' },
  ruby: { label: 'Ruby', color: 'text-red-400' },
  swift: { label: 'Swift', color: 'text-orange-400' },
  kotlin: { label: 'Kotlin', color: 'text-purple-400' },
  plaintext: { label: 'Text', color: 'text-foreground/50' },
  text: { label: 'Text', color: 'text-foreground/50' },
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
        "bg-foreground/[0.08] text-foreground/85",
        "border border-foreground/[0.06]"
      )}>
        {code}
      </code>
    );
  }
  
  const lang = language?.toLowerCase() || 'plaintext';
  const meta = LANGUAGE_META[lang] || { label: lang.toUpperCase(), color: 'text-foreground/50' };
  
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
          <span className={cn("text-[11px] font-medium tracking-wide uppercase", meta.color)}>
            {meta.label}
          </span>
        </div>
        
        {/* Copy button */}
        <button
          onClick={handleCopy}
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded-md",
            "text-[11px] font-medium tracking-wide",
            "transition-all duration-200",
            copied 
              ? "bg-emerald-500/15 text-emerald-400" 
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
          "p-4 font-mono text-[13px] leading-[1.65]",
          "text-foreground/85",
          "whitespace-pre-wrap break-words"
        )}>
          <code className="block">{code}</code>
        </pre>
      </div>
    </div>
  );
}
