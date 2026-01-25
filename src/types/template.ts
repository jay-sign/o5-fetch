// Prompt Template types

export interface PromptTemplate {
  id: string;
  name: string;
  content: string;
  category?: string;
  icon?: string; // Emoji
  createdAt: number;
  updatedAt: number;
  isDefault?: boolean;
}

// Default templates that come with the app
export const DEFAULT_TEMPLATES: PromptTemplate[] = [
  {
    id: 'explain',
    name: 'Explain Like I\'m 5',
    content: 'Explain the following concept in simple terms that a child could understand:\n\n',
    category: 'Learning',
    icon: '👶',
    createdAt: 0,
    updatedAt: 0,
    isDefault: true,
  },
  {
    id: 'pros-cons',
    name: 'Pros and Cons',
    content: 'List the pros and cons of the following:\n\n',
    category: 'Analysis',
    icon: '⚖️',
    createdAt: 0,
    updatedAt: 0,
    isDefault: true,
  },
  {
    id: 'summarize',
    name: 'Summarize',
    content: 'Summarize the following text in a few key points:\n\n',
    category: 'Writing',
    icon: '📝',
    createdAt: 0,
    updatedAt: 0,
    isDefault: true,
  },
  {
    id: 'brainstorm',
    name: 'Brainstorm Ideas',
    content: 'Generate 10 creative ideas for:\n\n',
    category: 'Creative',
    icon: '💡',
    createdAt: 0,
    updatedAt: 0,
    isDefault: true,
  },
  {
    id: 'compare',
    name: 'Compare & Contrast',
    content: 'Compare and contrast the following items, highlighting their similarities and differences:\n\n',
    category: 'Analysis',
    icon: '🔄',
    createdAt: 0,
    updatedAt: 0,
    isDefault: true,
  },
  {
    id: 'step-by-step',
    name: 'Step-by-Step Guide',
    content: 'Provide a detailed step-by-step guide for:\n\n',
    category: 'Learning',
    icon: '📋',
    createdAt: 0,
    updatedAt: 0,
    isDefault: true,
  },
];
