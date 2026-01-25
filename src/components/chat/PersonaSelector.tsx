import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Plus, Pencil, Trash2, User, ChevronDown, Check } from 'lucide-react';
import type { Persona } from '@/types/persona';
import { DEFAULT_PERSONAS } from '@/types/persona';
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

const PERSONAS_STORAGE_KEY = 'o5-fetch-personas';
const ACTIVE_PERSONA_KEY = 'o5-fetch-active-persona';

interface PersonaSelectorProps {
  activePersonaId: string;
  onSelectPersona: (persona: Persona) => void;
  className?: string;
}

export function PersonaSelector({ activePersonaId, onSelectPersona, className }: PersonaSelectorProps) {
  const [personas, setPersonas] = useState<Persona[]>(() => {
    try {
      const stored = localStorage.getItem(PERSONAS_STORAGE_KEY);
      const custom = stored ? JSON.parse(stored) : [];
      return [...DEFAULT_PERSONAS, ...custom];
    } catch {
      return DEFAULT_PERSONAS;
    }
  });
  
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingPersona, setEditingPersona] = useState<Persona | null>(null);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [newIcon, setNewIcon] = useState('🤖');

  const activePersona = personas.find(p => p.id === activePersonaId) || personas[0];

  // Persist custom personas
  useEffect(() => {
    const customPersonas = personas.filter(p => !p.isDefault);
    localStorage.setItem(PERSONAS_STORAGE_KEY, JSON.stringify(customPersonas));
  }, [personas]);

  const handleCreate = () => {
    if (!newName.trim() || !newPrompt.trim()) return;
    
    const newPersona: Persona = {
      id: crypto.randomUUID(),
      name: newName.trim(),
      description: newDescription.trim() || undefined,
      systemPrompt: newPrompt.trim(),
      icon: newIcon,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    
    setPersonas(prev => [...prev, newPersona]);
    onSelectPersona(newPersona);
    resetForm();
    setIsCreateOpen(false);
  };

  const handleUpdate = () => {
    if (!editingPersona || !newName.trim() || !newPrompt.trim()) return;
    
    const updated = {
      ...editingPersona,
      name: newName.trim(),
      description: newDescription.trim() || undefined,
      systemPrompt: newPrompt.trim(),
      icon: newIcon,
      updatedAt: Date.now(),
    };
    
    setPersonas(prev => prev.map(p => p.id === editingPersona.id ? updated : p));
    if (activePersonaId === editingPersona.id) {
      onSelectPersona(updated);
    }
    setEditingPersona(null);
    resetForm();
  };

  const handleDelete = (id: string) => {
    setPersonas(prev => prev.filter(p => p.id !== id));
    if (activePersonaId === id) {
      onSelectPersona(personas[0]);
    }
  };

  const startEdit = (persona: Persona) => {
    setEditingPersona(persona);
    setNewName(persona.name);
    setNewDescription(persona.description || '');
    setNewPrompt(persona.systemPrompt);
    setNewIcon(persona.icon || '🤖');
  };

  const resetForm = () => {
    setNewName('');
    setNewDescription('');
    setNewPrompt('');
    setNewIcon('🤖');
  };

  const customPersonas = personas.filter(p => !p.isDefault);
  const defaultPersonas = personas.filter(p => p.isDefault);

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
            title="AI Persona"
          >
            <span className="text-sm">{activePersona?.icon || '🤖'}</span>
            <span className="text-[12px] font-medium hidden sm:inline max-w-[80px] truncate">
              {activePersona?.name || 'Default'}
            </span>
            <ChevronDown className="w-3 h-3" strokeWidth={1.5} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent 
          align="start" 
          className="w-72 bg-[#1a1a1a] border-white/10 max-h-[400px] overflow-y-auto"
        >
          {/* Default personas */}
          {defaultPersonas.map(persona => (
            <DropdownMenuItem
              key={persona.id}
              onClick={() => onSelectPersona(persona)}
              className="flex items-start gap-2.5 py-2.5"
            >
              <span className="text-lg mt-0.5">{persona.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-medium">{persona.name}</span>
                  {activePersonaId === persona.id && (
                    <Check className="w-3.5 h-3.5 text-primary" />
                  )}
                </div>
                {persona.description && (
                  <div className="text-[11px] text-foreground/40 mt-0.5">{persona.description}</div>
                )}
              </div>
            </DropdownMenuItem>
          ))}

          {customPersonas.length > 0 && (
            <>
              <DropdownMenuSeparator className="bg-white/10" />
              <div className="px-2 py-1.5 text-[10px] text-foreground/40 uppercase tracking-wider">
                My Personas
              </div>
              {customPersonas.map(persona => (
                <DropdownMenuItem
                  key={persona.id}
                  onClick={() => onSelectPersona(persona)}
                  className="flex items-start gap-2.5 py-2.5 group"
                >
                  <span className="text-lg mt-0.5">{persona.icon || '🤖'}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-medium">{persona.name}</span>
                      {activePersonaId === persona.id && (
                        <Check className="w-3.5 h-3.5 text-primary" />
                      )}
                    </div>
                    {persona.description && (
                      <div className="text-[11px] text-foreground/40 mt-0.5 line-clamp-1">
                        {persona.description}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => { e.stopPropagation(); startEdit(persona); }}
                      className="p-1 hover:bg-white/10 rounded"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(persona.id); }}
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
            <span className="text-[13px] font-medium">Create Persona</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Create/Edit Dialog */}
      <Dialog 
        open={isCreateOpen || !!editingPersona} 
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateOpen(false);
            setEditingPersona(null);
            resetForm();
          }
        }}
      >
        <DialogContent className="bg-[#1a1a1a] border-white/10 max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-lg font-medium">
              {editingPersona ? 'Edit Persona' : 'Create Persona'}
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
                  placeholder="Persona name"
                  className="bg-white/[0.04] border-white/10"
                />
              </div>
            </div>
            
            <div>
              <label className="text-[12px] text-foreground/50 mb-1.5 block">Description (optional)</label>
              <Input
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Brief description of this persona"
                className="bg-white/[0.04] border-white/10"
              />
            </div>
            
            <div>
              <label className="text-[12px] text-foreground/50 mb-1.5 block">System Prompt</label>
              <Textarea
                value={newPrompt}
                onChange={(e) => setNewPrompt(e.target.value)}
                placeholder="Enter the system prompt that defines this persona's behavior..."
                className="bg-white/[0.04] border-white/10 min-h-[140px] resize-none"
              />
              <p className="text-[11px] text-foreground/40 mt-1.5">
                This prompt shapes how the AI responds. Be specific about tone, style, and behavior.
              </p>
            </div>
            
            <div className="flex justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setIsCreateOpen(false);
                  setEditingPersona(null);
                  resetForm();
                }}
                className="text-foreground/60"
              >
                Cancel
              </Button>
              <Button
                onClick={editingPersona ? handleUpdate : handleCreate}
                disabled={!newName.trim() || !newPrompt.trim()}
                className="bg-primary hover:bg-primary/90"
              >
                {editingPersona ? 'Save Changes' : 'Create'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// Hook to manage persona state
export function usePersona() {
  const [activePersonaId, setActivePersonaId] = useState(() => {
    try {
      return localStorage.getItem(ACTIVE_PERSONA_KEY) || 'default';
    } catch {
      return 'default';
    }
  });

  const [personas] = useState<Persona[]>(() => {
    try {
      const stored = localStorage.getItem(PERSONAS_STORAGE_KEY);
      const custom = stored ? JSON.parse(stored) : [];
      return [...DEFAULT_PERSONAS, ...custom];
    } catch {
      return DEFAULT_PERSONAS;
    }
  });

  const activePersona = personas.find(p => p.id === activePersonaId) || personas[0];

  const selectPersona = (persona: Persona) => {
    setActivePersonaId(persona.id);
    localStorage.setItem(ACTIVE_PERSONA_KEY, persona.id);
  };

  return {
    activePersonaId,
    activePersona,
    personas,
    selectPersona,
  };
}
