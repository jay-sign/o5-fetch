import { createRoot } from "react-dom/client";

// Import SECURE proxy modules that call edge functions (credentials are server-side)
import "./lib/agentProxy";
import "./lib/googleSearchProxy";

import App from "./App.tsx";
import "./index.css";

// Global handler for unhandled promise rejections
// Suppresses expected abort-related errors that occur when user stops generation
window.addEventListener('unhandledrejection', (event) => {
  const error = event.reason;
  const message = error?.message || String(error) || '';
  const name = error?.name || '';
  
  // List of expected abort-related error patterns
  const isAbortError = 
    name === 'AbortError' ||
    message.includes('aborted') ||
    message.includes('Aborted') ||
    message.includes('cancelled') ||
    message.includes('BodyStreamBuffer') ||
    message.includes('signal is aborted');
  
  if (isAbortError) {
    // Prevent the error from appearing in console as an unhandled rejection
    event.preventDefault();
    // Optionally log for debugging
    console.debug('[Suppressed abort error]', message);
  }
});

createRoot(document.getElementById("root")!).render(<App />);
