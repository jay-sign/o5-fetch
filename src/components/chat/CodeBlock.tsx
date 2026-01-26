import { useState, memo } from 'react';
import { Highlight, PrismTheme } from 'prism-react-renderer';
import { cn } from '@/lib/utils';
import { Check, Copy, Terminal } from 'lucide-react';
import { copyToClipboardSilent } from '@/lib/export';

// Custom premium dark theme - inspired by One Dark Pro with enhanced contrast
const premiumDarkTheme: PrismTheme = {
  plain: {
    color: '#abb2bf',
    backgroundColor: 'transparent',
  },
  styles: [
    { types: ['comment', 'prolog', 'doctype', 'cdata'], style: { color: '#5c6370', fontStyle: 'italic' } },
    { types: ['punctuation'], style: { color: '#abb2bf' } },
    { types: ['namespace'], style: { opacity: 0.7 } },
    { types: ['property', 'tag', 'boolean', 'number', 'constant', 'symbol'], style: { color: '#d19a66' } },
    { types: ['attr-name', 'string', 'char', 'builtin', 'inserted'], style: { color: '#98c379' } },
    { types: ['operator', 'entity', 'url'], style: { color: '#56b6c2' } },
    { types: ['atrule', 'attr-value', 'keyword'], style: { color: '#c678dd' } },
    { types: ['function', 'class-name'], style: { color: '#61afef' } },
    { types: ['regex', 'important', 'variable'], style: { color: '#e06c75' } },
    { types: ['deleted'], style: { color: '#e06c75' } },
    { types: ['important', 'bold'], style: { fontWeight: 'bold' } },
    { types: ['italic'], style: { fontStyle: 'italic' } },
  ],
};

interface CodeBlockProps {
  code: string;
  language?: string;
  inline?: boolean;
}

// Language display names and accent colors for headers
const LANGUAGE_META: Record<string, { label: string; color: string }> = {
  javascript: { label: 'JavaScript', color: 'text-[hsl(45,80%,70%)]' },
  js: { label: 'JavaScript', color: 'text-[hsl(45,80%,70%)]' },
  typescript: { label: 'TypeScript', color: 'text-[hsl(210,70%,70%)]' },
  ts: { label: 'TypeScript', color: 'text-[hsl(210,70%,70%)]' },
  tsx: { label: 'TSX', color: 'text-[hsl(210,70%,70%)]' },
  jsx: { label: 'JSX', color: 'text-[hsl(45,80%,70%)]' },
  python: { label: 'Python', color: 'text-[hsl(210,60%,70%)]' },
  py: { label: 'Python', color: 'text-[hsl(210,60%,70%)]' },
  html: { label: 'HTML', color: 'text-[hsl(15,80%,70%)]' },
  css: { label: 'CSS', color: 'text-[hsl(210,80%,70%)]' },
  scss: { label: 'SCSS', color: 'text-[hsl(330,60%,70%)]' },
  json: { label: 'JSON', color: 'text-[hsl(40,70%,70%)]' },
  bash: { label: 'Bash', color: 'text-[hsl(120,30%,70%)]' },
  sh: { label: 'Shell', color: 'text-[hsl(120,30%,70%)]' },
  shell: { label: 'Shell', color: 'text-[hsl(120,30%,70%)]' },
  sql: { label: 'SQL', color: 'text-[hsl(200,60%,70%)]' },
  markdown: { label: 'Markdown', color: 'text-[hsl(0,0%,75%)]' },
  md: { label: 'Markdown', color: 'text-[hsl(0,0%,75%)]' },
  yaml: { label: 'YAML', color: 'text-[hsl(300,40%,70%)]' },
  yml: { label: 'YAML', color: 'text-[hsl(300,40%,70%)]' },
  rust: { label: 'Rust', color: 'text-[hsl(25,80%,70%)]' },
  go: { label: 'Go', color: 'text-[hsl(190,70%,70%)]' },
  java: { label: 'Java', color: 'text-[hsl(20,80%,70%)]' },
  c: { label: 'C', color: 'text-[hsl(210,50%,70%)]' },
  cpp: { label: 'C++', color: 'text-[hsl(210,60%,70%)]' },
  csharp: { label: 'C#', color: 'text-[hsl(270,50%,70%)]' },
  cs: { label: 'C#', color: 'text-[hsl(270,50%,70%)]' },
  php: { label: 'PHP', color: 'text-[hsl(240,50%,70%)]' },
  ruby: { label: 'Ruby', color: 'text-[hsl(0,60%,70%)]' },
  swift: { label: 'Swift', color: 'text-[hsl(20,90%,70%)]' },
  kotlin: { label: 'Kotlin', color: 'text-[hsl(270,60%,70%)]' },
  plaintext: { label: 'Text', color: 'text-muted-foreground' },
  text: { label: 'Text', color: 'text-muted-foreground' },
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
      
      {/* Code content with synchronous syntax highlighting */}
      <div className="overflow-x-auto">
        <Highlight theme={premiumDarkTheme} code={code.trim()} language={prismLang}>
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
