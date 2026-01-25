import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Plus, Pencil, Trash2, X, Check, Sparkles, ChevronDown } from 'lucide-react';
import type { PromptTemplate } from '@/types/template';
import { DEFAULT_TEMPLATES } from '@/types/template';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';

const TEMPLATES_STORAGE_KEY = 'o5-fetch-templates';

interface PromptTemplatesPanelProps {
  onSelectTemplate: (content: string) => void;
  className?: string;
}

export function PromptTemplatesPanel({ onSelectTemplate, className }: PromptTemplatesPanelProps) {
  const [templates, setTemplates] = useState<PromptTemplate[]>(() => {
    try {
      const stored = localStorage.getItem(TEMPLATES_STORAGE_KEY);
      const custom = stored ? JSON.parse(stored) : [];
      return [...DEFAULT_TEMPLATES, ...custom];
    } catch {
      return DEFAULT_TEMPLATES;
    }
  });
  
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<PromptTemplate | null>(null);
  const [newName, setNewName] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newIcon, setNewIcon] = useState('📄');

  // Persist custom templates
  useEffect(() => {
    const customTemplates = templates.filter(t => !t.isDefault);
    localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(customTemplates));
  }, [templates]);

  const handleCreate = () => {
    if (!newName.trim() || !newContent.trim()) return;
    
    const newTemplate: PromptTemplate = {
      id: crypto.randomUUID(),
      name: newName.trim(),
      content: newContent.trim(),
      icon: newIcon,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    
    setTemplates(prev => [...prev, newTemplate]);
    setNewName('');
    setNewContent('');
    setNewIcon('📄');
    setIsCreateOpen(false);
  };

  const handleUpdate = () => {
    if (!editingTemplate || !newName.trim() || !newContent.trim()) return;
    
    setTemplates(prev => prev.map(t => 
      t.id === editingTemplate.id 
        ? { ...t, name: newName.trim(), content: newContent.trim(), icon: newIcon, updatedAt: Date.now() }
        : t
    ));
    setEditingTemplate(null);
    setNewName('');
    setNewContent('');
    setNewIcon('📄');
  };

  const handleDelete = (id: string) => {
    setTemplates(prev => prev.filter(t => t.id !== id));
  };

  const startEdit = (template: PromptTemplate) => {
    setEditingTemplate(template);
    setNewName(template.name);
    setNewContent(template.content);
    setNewIcon(template.icon || '📄');
  };

  const customTemplates = templates.filter(t => !t.isDefault);
  const defaultTemplates = templates.filter(t => t.isDefault);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg",
              "text-foreground/40 hover:text-foreground/60",
              "hover:bg-foreground/[0.04]",
              "transition-all duration-200",
              className
            )}
            title="Prompt Templates"
          >
            <Sparkles className="w-4 h-4" strokeWidth={1.5} />
            <span className="text-[12px] font-medium hidden sm:inline">Templates</span>
            <ChevronDown className="w-3 h-3" strokeWidth={1.5} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent 
          align="start" 
          className="w-64 bg-[#1a1a1a] border-white/10 max-h-[400px] overflow-y-auto"
        >
          {/* Default templates */}
          {defaultTemplates.map(template => (
            <DropdownMenuItem
              key={template.id}
              onClick={() => onSelectTemplate(template.content)}
              className="flex items-center gap-2 py-2.5"
            >
              <span className="text-base">{template.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-medium truncate">{template.name}</div>
                {template.category && (
                  <div className="text-[11px] text-foreground/40">{template.category}</div>
                )}
              </div>
            </DropdownMenuItem>
          ))}

          {customTemplates.length > 0 && (
            <>
              <DropdownMenuSeparator className="bg-white/10" />
              <div className="px-2 py-1.5 text-[10px] text-foreground/40 uppercase tracking-wider">
                My Templates
              </div>
              {customTemplates.map(template => (
                <DropdownMenuItem
                  key={template.id}
                  onClick={() => onSelectTemplate(template.content)}
                  className="flex items-center gap-2 py-2.5 group"
                >
                  <span className="text-base">{template.icon || '📄'}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-medium truncate">{template.name}</div>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => { e.stopPropagation(); startEdit(template); }}
                      className="p-1 hover:bg-white/10 rounded"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(template.id); }}
                      className="p-1 hover:bg-red-500/20 text-red-400 rounded"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </DropdownMenuItem>
              ))}
            </>
          )}

          <DropdownMenuSeparator className="bg-white/10" />
          <DropdownMenuItem
            onClick={() => setIsCreateOpen(true)}
            className="flex items-center gap-2 py-2.5 text-primary"
          >
            <Plus className="w-4 h-4" />
            <span className="text-[13px] font-medium">Create Template</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Create/Edit Dialog */}
      <Dialog 
        open={isCreateOpen || !!editingTemplate} 
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false);
            setEditingTemplate(null);
            setNewName('');
            setNewContent('');
            setNewIcon('📄');
          }
        }}
      >
        <DialogContent className="bg-[#1a1a1a] border-white/10 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-medium">
              {editingTemplate ? 'Edit Template' : 'Create Template'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 mt-4">
            <div className="flex gap-3">
              <div>
                <label className="text-[12px] text-foreground/50 mb-1.5 block">Icon</label>
                <Input
                  value={newIcon}
                  onChange={(e) => setNewIcon(e.target.value)}
                  className="w-14 h-10 text-center text-xl bg-white/[0.04] border-white/10"
                  maxLength={2}
                />
              </div>
              <div className="flex-1">
                <label className="text-[12px] text-foreground/50 mb-1.5 block">Name</label>
                <Input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Template name"
                  className="bg-white/[0.04] border-white/10"
                />
              </div>
            </div>
            
            <div>
              <label className="text-[12px] text-foreground/50 mb-1.5 block">Prompt Content</label>
              <Textarea
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="Enter your prompt template..."
                className="bg-white/[0.04] border-white/10 min-h-[120px] resize-none"
              />
              <p className="text-[11px] text-foreground/40 mt-1.5">
                This will be inserted into the chat input when selected.
              </p>
            </div>
            
            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setIsCreateOpen(false);
                  setEditingTemplate(null);
                }}
                className="text-foreground/60"
              >
                Cancel
              </Button>
              <Button
                onClick={editingTemplate ? handleUpdate : handleCreate}
                disabled={!newName.trim() || !newContent.trim()}
                className="bg-primary hover:bg-primary/90"
              >
                {editingTemplate ? 'Save Changes' : 'Create'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
