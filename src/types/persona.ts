// Custom AI Persona types

export interface Persona {
  id: string;
  name: string;
  description?: string;
  systemPrompt: string;
  icon?: string; // Emoji or icon name
  createdAt: number;
  updatedAt: number;
  isDefault?: boolean;
}

// Default personas that come with the app
export const DEFAULT_PERSONAS: Persona[] = [
  {
    id: 'default',
    name: 'Default Assistant',
    description: 'A helpful, accurate, and thorough assistant',
    systemPrompt: '',
    icon: '🤖',
    createdAt: 0,
    updatedAt: 0,
    isDefault: true,
  },
  {
    id: 'concise',
    name: 'Concise Expert',
    description: 'Gives brief, to-the-point answers',
    systemPrompt: 'You are a concise expert. Keep your responses brief and to the point. Avoid unnecessary elaboration. Use bullet points when listing items. Only provide detailed explanations when explicitly asked.',
    icon: '⚡',
    createdAt: 0,
    updatedAt: 0,
    isDefault: true,
  },
  {
    id: 'teacher',
    name: 'Patient Teacher',
    description: 'Explains concepts step-by-step',
    systemPrompt: 'You are a patient and encouraging teacher. Break down complex concepts into simple steps. Use analogies and examples to make ideas accessible. Ask clarifying questions to ensure understanding. Celebrate progress and encourage curiosity.',
    icon: '📚',
    createdAt: 0,
    updatedAt: 0,
    isDefault: true,
  },
  {
    id: 'creative',
    name: 'Creative Writer',
    description: 'Imaginative and artistic responses',
    systemPrompt: 'You are a creative and imaginative writer. Use vivid language and metaphors. Think outside the box and offer unique perspectives. Be playful with words while maintaining clarity. Bring ideas to life with storytelling.',
    icon: '🎨',
    createdAt: 0,
    updatedAt: 0,
    isDefault: true,
  },
];
