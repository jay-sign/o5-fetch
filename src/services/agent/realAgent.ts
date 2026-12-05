/**
 * Real Agent Service - Implementation of AgentService using the orchestrator
 * 
 * This replaces the mock agent with real LLM-powered responses.
 */

import type { AgentService, AgentRequest, AgentCallbacks, FileData } from './types';
import type { FileAttachment } from '@/types/conversation';
import { getOrchestrator } from './orchestrator';
import { DEFAULT_CLIENT_TYPE, isAgentAvailable } from './agentCore';
import { hasCredentials } from './credentials';

const sanitizeMimeForGemini = (mime?: string) => {
  const base = (mime || '').split(';')[0].trim();
  const lower = base.toLowerCase();
  if (lower === 'application/json' || lower === 'text/json') return 'text/plain';
  if (lower === 'application/xml') return 'text/plain';
  if (lower === 'text/csv') return 'text/plain';
  if (lower === 'text/yaml' || lower === 'application/x-yaml') return 'text/plain';
  return base;
};

/**
 * Convert a File to base64 data
 */
async function fileToBase64(file: File): Promise<FileData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Remove the data:mime;base64, prefix
      const base64 = result.split(',')[1];
      resolve({
        data: base64,
        mimeType: sanitizeMimeForGemini(file.type) || 'application/octet-stream',
        name: file.name,
      });
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Convert FileAttachments to FileData for the agent
 */
async function convertAttachments(attachments?: FileAttachment[]): Promise<FileData[] | undefined> {
  if (!attachments || attachments.length === 0) return undefined;
  
  const fileDataPromises = attachments.map(async (att) => {
    if (att.file) {
      return fileToBase64(att.file);
    }
    return null;
  });
  
  const results = await Promise.all(fileDataPromises);
  return results.filter((f): f is FileData => f !== null);
}

/**
 * Real Agent Service using the orchestrator
 */
export class RealAgentService implements AgentService {
  private initialized = false;
  
  /**
   * Check if the agent can be used
   */
  isAvailable(): boolean {
    return isAgentAvailable() && hasCredentials(DEFAULT_CLIENT_TYPE);
  }
  
  /**
   * Run the agent with the given request and callbacks
   */
  async run(request: AgentRequest, callbacks: AgentCallbacks): Promise<void> {
    const orchestrator = getOrchestrator();
    
    // Initialize orchestrator if needed
    if (!this.initialized) {
      const success = await orchestrator.initialize();
      if (!success) {
        callbacks.onError('Failed to initialize agent. Please check your proxy connection.');
        return;
      }
      this.initialized = true;
    }
    
    // Convert files from request if provided
    const files = request.files;
    
    // Run the orchestrator with full config including research usage state and continuation
    await orchestrator.run(
      request.messages,
      request.mode,
      callbacks,
      { 
        abortSignal: request.abortSignal, 
        files,
        hasUsedResearch: request.hasUsedResearch ?? false,
        continuationContext: request.continuationContext,
      }
    );
  }
}

// Export singleton instance
export const realAgent = new RealAgentService();
