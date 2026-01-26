import { useState, memo } from 'react';
import { Highlight, themes } from 'prism-react-renderer';
import { cn } from '@/lib/utils';
import { Check, Copy, Terminal } from 'lucide-react';
import { copyToClipboardSilent } from '@/lib/export';

interface CodeBlockProps {
  code: string;
  language?: string;
  inline?: boolean;
}

// Language display names and accent colors for headers
const LANGUAGE_META: Record<string, { label: string; color: string }> = {
  javascript: { label: 'JavaScript', color: 'text-[#e5c07b]' },
  js: { label: 'JavaScript', color: 'text-[#e5c07b]' },
  typescript: { label: 'TypeScript', color: 'text-[#61afef]' },
  ts: { label: 'TypeScript', color: 'text-[#61afef]' },
  tsx: { label: 'TSX', color: 'text-[#61afef]' },
  jsx: { label: 'JSX', color: 'text-[#e5c07b]' },
  python: { label: 'Python', color: 'text-[#61afef]' },
  py: { label: 'Python', color: 'text-[#61afef]' },
  html: { label: 'HTML', color: 'text-[#e06c75]' },
  css: { label: 'CSS', color: 'text-[#61afef]' },
  scss: { label: 'SCSS', color: 'text-[#c678dd]' },
  json: { label: 'JSON', color: 'text-[#e5c07b]' },
  bash: { label: 'Bash', color: 'text-[#98c379]' },
  sh: { label: 'Shell', color: 'text-[#98c379]' },
  shell: { label: 'Shell', color: 'text-[#98c379]' },
  sql: { label: 'SQL', color: 'text-[#56b6c2]' },
  markdown: { label: 'Markdown', color: 'text-[#abb2bf]' },
  md: { label: 'Markdown', color: 'text-[#abb2bf]' },
  yaml: { label: 'YAML', color: 'text-[#c678dd]' },
  yml: { label: 'YAML', color: 'text-[#c678dd]' },
  rust: { label: 'Rust', color: 'text-[#d19a66]' },
  go: { label: 'Go', color: 'text-[#56b6c2]' },
  java: { label: 'Java', color: 'text-[#d19a66]' },
  c: { label: 'C', color: 'text-[#61afef]' },
  cpp: { label: 'C++', color: 'text-[#61afef]' },
  csharp: { label: 'C#', color: 'text-[#c678dd]' },
  cs: { label: 'C#', color: 'text-[#c678dd]' },
  php: { label: 'PHP', color: 'text-[#c678dd]' },
  ruby: { label: 'Ruby', color: 'text-[#e06c75]' },
  swift: { label: 'Swift', color: 'text-[#d19a66]' },
  kotlin: { label: 'Kotlin', color: 'text-[#c678dd]' },
  plaintext: { label: 'Text', color: 'text-[#5c6370]' },
  text: { label: 'Text', color: 'text-[#5c6370]' },
};

// Map common aliases to prism-supported language names
const LANGUAGE_MAP: Record<string, string> = {
  js: 'javascript',
  ts: 'typescript',
  py: 'python',
  sh: 'bash',
  shell: 'bash',
  yml: 'yaml',
  md: 'markdown',
  cs: 'csharp',
  text: 'plaintext',
  plaintext: 'plaintext',
};

/**
 * Code block component with synchronous syntax highlighting via Prism.
 * Fast, no flash, smooth rendering.
 */
export const CodeBlock = memo(function CodeBlock({ code, language, inline }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  
  const lang = language?.toLowerCase() || 'plaintext';
  const prismLang = LANGUAGE_MAP[lang] || lang;
  const meta = LANGUAGE_META[lang] || { label: lang.toUpperCase(), color: 'text-muted-foreground' };
  
  const handleCopy = async () => {
    const success = await copyToClipboardSilent(code);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  
  // Inline code - simple styling
  if (inline) {
    return (
      <code className={cn(
        "px-1.5 py-0.5 rounded-md font-mono text-[13px]",
        "bg-code text-code-foreground",
        "border border-border/50"
      )}>
        {code}
      </code>
    );
  }
  
  return (
    <div className={cn(
      "group relative rounded-xl overflow-hidden",
      "bg-[hsl(228,12%,8%)] border border-border"
    )}>
      {/* Header */}
      <div className={cn(
        "flex items-center justify-between px-4 py-2.5",
        "bg-[hsl(228,12%,10%)] border-b border-border"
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
            "transition-colors duration-150",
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
      
      {/* Code content with One Dark syntax highlighting */}
      <div className="overflow-x-auto">
        <Highlight theme={themes.oneDark} code={code.trim()} language={prismLang}>
          {({ className, style, tokens, getLineProps, getTokenProps }) => (
            <pre
              className={cn(
                className,
                "p-4 font-mono text-sm leading-relaxed",
                "!bg-transparent !m-0"
              )}
              style={{ ...style, background: 'transparent' }}
            >
              {tokens.map((line, i) => (
                <div key={i} {...getLineProps({ line })} className="table-row">
                  <span className="table-cell pr-4 text-right select-none text-muted-foreground/40 text-xs w-8">
                    {i + 1}
                  </span>
                  <span className="table-cell">
                    {line.map((token, key) => (
                      <span key={key} {...getTokenProps({ token })} />
                    ))}
                  </span>
                </div>
              ))}
            </pre>
          )}
        </Highlight>
      </div>
    </div>
  );
});
