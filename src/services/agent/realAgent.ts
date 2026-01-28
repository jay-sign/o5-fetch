/**
 * Real Agent Service - Implementation of AgentService using Cloud Edge Functions
 * 
 * All agent logic now runs server-side via Supabase Edge Functions.
 * This client-side wrapper handles:
 * - Calling the cloud endpoints
 * - SSE streaming response parsing
 * - Callback routing to UI
 */

import type { AgentService, AgentRequest, AgentCallbacks } from './types';
import { getCloudOrchestrator } from './cloudClient';

/**
 * Real Agent Service using Cloud Edge Functions
 */
export class RealAgentService implements AgentService {
  private orchestrator = getCloudOrchestrator();
  
  /**
   * Check if the agent can be used (cloud is always available if Supabase is configured)
   */
  isAvailable(): boolean {
    return !!import.meta.env.VITE_SUPABASE_URL;
  }
  
  /**
   * Run the agent with the given request and callbacks
   */
  async run(request: AgentRequest, callbacks: AgentCallbacks): Promise<void> {
    // Convert files from request if provided
    const files = request.files;
    
    // Run the cloud orchestrator
    await this.orchestrator.run(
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
