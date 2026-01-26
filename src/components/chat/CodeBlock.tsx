import { useState, memo } from 'react';
import { Highlight, type PrismTheme } from 'prism-react-renderer';
import { cn } from '@/lib/utils';
import { Check, Copy, Terminal } from 'lucide-react';
import { copyToClipboardSilent } from '@/lib/export';

interface CodeBlockProps {
  code: string;
  language?: string;
  inline?: boolean;
}

// Premium One Dark Pro inspired theme
const oneDarkProTheme: PrismTheme = {
  plain: {
    color: '#abb2bf',
    backgroundColor: 'transparent',
  },
  styles: [
    {
      types: ['comment', 'prolog', 'doctype', 'cdata'],
      style: { color: '#5c6370', fontStyle: 'italic' },
    },
    {
      types: ['punctuation'],
      style: { color: '#abb2bf' },
    },
    {
      types: ['property', 'tag', 'boolean', 'number', 'constant', 'symbol', 'deleted'],
      style: { color: '#d19a66' },
    },
    {
      types: ['selector', 'attr-name', 'string', 'char', 'builtin', 'inserted'],
      style: { color: '#98c379' },
    },
    {
      types: ['operator', 'entity', 'url'],
      style: { color: '#56b6c2' },
    },
    {
      types: ['atrule', 'attr-value', 'keyword'],
      style: { color: '#c678dd' },
    },
    {
      types: ['function', 'class-name'],
      style: { color: '#61afef' },
    },
    {
      types: ['regex', 'important', 'variable'],
      style: { color: '#e06c75' },
    },
    {
      types: ['important', 'bold'],
      style: { fontWeight: 'bold' },
    },
    {
      types: ['italic'],
      style: { fontStyle: 'italic' },
    },
    {
      types: ['namespace'],
      style: { opacity: 0.7 },
    },
  ],
};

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
  css: { label: 'CSS', color: 'text-[#56b6c2]' },
  scss: { label: 'SCSS', color: 'text-[#c678dd]' },
  json: { label: 'JSON', color: 'text-[#98c379]' },
  bash: { label: 'Bash', color: 'text-[#98c379]' },
  sh: { label: 'Shell', color: 'text-[#98c379]' },
  shell: { label: 'Shell', color: 'text-[#98c379]' },
  sql: { label: 'SQL', color: 'text-[#61afef]' },
  markdown: { label: 'Markdown', color: 'text-[#abb2bf]' },
  md: { label: 'Markdown', color: 'text-[#abb2bf]' },
  yaml: { label: 'YAML', color: 'text-[#c678dd]' },
  yml: { label: 'YAML', color: 'text-[#c678dd]' },
  rust: { label: 'Rust', color: 'text-[#d19a66]' },
  go: { label: 'Go', color: 'text-[#56b6c2]' },
  java: { label: 'Java', color: 'text-[#e06c75]' },
  c: { label: 'C', color: 'text-[#61afef]' },
  cpp: { label: 'C++', color: 'text-[#61afef]' },
  csharp: { label: 'C#', color: 'text-[#c678dd]' },
  cs: { label: 'C#', color: 'text-[#c678dd]' },
  php: { label: 'PHP', color: 'text-[#c678dd]' },
  ruby: { label: 'Ruby', color: 'text-[#e06c75]' },
  swift: { label: 'Swift', color: 'text-[#d19a66]' },
  kotlin: { label: 'Kotlin', color: 'text-[#c678dd]' },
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
 * Premium Code Block with One Dark Pro theme
 * Synchronous syntax highlighting, no flash, smooth rendering.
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
        "bg-[#282c34] text-[#abb2bf]",
        "border border-[#3e4451]"
      )}>
        {code}
      </code>
    );
  }
  
  return (
    <div className={cn(
      "group relative rounded-xl overflow-hidden",
      "bg-[#282c34] border border-[#3e4451]"
    )}>
      {/* Header */}
      <div className={cn(
        "flex items-center justify-between px-4 py-2.5",
        "bg-[#21252b] border-b border-[#3e4451]"
      )}>
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-[#5c6370]" />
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
            "transition-all duration-150",
            copied 
              ? "bg-[#98c379]/20 text-[#98c379]" 
              : "text-[#5c6370] hover:text-[#abb2bf] hover:bg-[#3e4451]"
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
        <Highlight theme={oneDarkProTheme} code={code.trim()} language={prismLang}>
          {({ className, style, tokens, getLineProps, getTokenProps }) => (
            <pre
              className={cn(
                className,
                "p-4 font-mono text-[13px] leading-[1.6]",
                "!bg-transparent !m-0"
              )}
              style={{ ...style, background: 'transparent' }}
            >
              {tokens.map((line, i) => (
                <div key={i} {...getLineProps({ line })} className="table-row group/line">
                  <span className="table-cell pr-4 text-right select-none text-[#4b5263] text-xs w-8 group-hover/line:text-[#5c6370] transition-colors">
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