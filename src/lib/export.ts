import { toast } from 'sonner';
import type { Conversation, Artifact } from '@/types/conversation';

/**
 * Copy text to clipboard with toast feedback
 */
export async function copyToClipboard(text: string, label = 'Content'): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
    return true;
  } catch (err) {
    console.error('Failed to copy:', err);
    toast.error('Failed to copy to clipboard');
    return false;
  }
}

/**
 * Copy text to clipboard silently (for components with in-place feedback)
 */
export async function copyToClipboardSilent(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    console.error('Failed to copy:', err);
    return false;
  }
}

/**
 * Export artifact as markdown file
 */
export function exportArtifact(artifact: Artifact): void {
  const filename = `${artifact.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.md`;
  downloadFile(artifact.content, filename, 'text/markdown');
  toast.success('Artifact downloaded');
}

/**
 * Export conversation as JSON
 */
export function exportConversation(conversation: Conversation): void {
  const filename = `${conversation.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_${Date.now()}.json`;
  const content = JSON.stringify(conversation, null, 2);
  downloadFile(content, filename, 'application/json');
  toast.success('Conversation exported');
}

/**
 * Export conversation as markdown
 */
export function exportConversationAsMarkdown(conversation: Conversation): void {
  const parts: string[] = [
    `# ${conversation.title}`,
    `*Exported: ${new Date().toLocaleString()}*`,
    '',
    '---',
    '',
  ];
  
  for (const msg of conversation.messages) {
    const role = msg.role === 'user' ? '**You**' : '**Assistant**';
    parts.push(`## ${role}`);
    parts.push('');
    parts.push(msg.content || '_No content_');
    parts.push('');
    
    if (msg.artifacts && msg.artifacts.length > 0) {
      for (const artifact of msg.artifacts) {
        parts.push(`### 📄 ${artifact.name}`);
        parts.push('');
        parts.push(artifact.content);
        parts.push('');
      }
    }
    
    parts.push('---');
    parts.push('');
  }
  
  const filename = `${conversation.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.md`;
  downloadFile(parts.join('\n'), filename, 'text/markdown');
  toast.success('Conversation exported as markdown');
}

/**
 * Download a file
 */
function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
