import { ref, set, get, onValue, off } from 'firebase/database';
import { database } from '@/lib/firebase';
import type { Project } from '@/types/conversation';

const PROJECTS_PATH = (uid: string) => `users/${uid}/projects`;

/**
 * Deep clean an object to remove undefined values (Firebase doesn't accept them)
 */
function cleanForFirebase<T>(obj: T): T {
  if (obj === null || obj === undefined) {
    return null as T;
  }
  
  if (Array.isArray(obj)) {
    return obj.map(item => cleanForFirebase(item)) as T;
  }
  
  if (typeof obj === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      if (value === undefined) continue;
      const cleanedValue = cleanForFirebase(value);
      if (cleanedValue !== undefined) {
        cleaned[key] = cleanedValue;
      }
    }
    return cleaned as T;
  }
  
  return obj;
}

// Serialize a project for Firebase storage
function serializeProject(project: Project): Project {
  return cleanForFirebase(project);
}

// Save all projects to Firebase
export async function saveProjectsToFirebase(
  uid: string, 
  projects: Project[]
): Promise<void> {
  try {
    const projectsRef = ref(database, PROJECTS_PATH(uid));
    const projectsMap: Record<string, Project> = {};
    
    projects.forEach(project => {
      projectsMap[project.id] = serializeProject(project);
    });
    
    await set(projectsRef, projectsMap);
  } catch (error) {
    console.error('Error saving projects to Firebase:', error);
    throw error;
  }
}

// Save single project
export async function saveProjectToFirebase(
  uid: string,
  project: Project
): Promise<void> {
  try {
    const projectRef = ref(database, `${PROJECTS_PATH(uid)}/${project.id}`);
    await set(projectRef, serializeProject(project));
  } catch (error) {
    console.error('Error saving project:', error);
    throw error;
  }
}

// Load all projects from Firebase
export async function loadProjectsFromFirebase(uid: string): Promise<Project[]> {
  try {
    const projectsRef = ref(database, PROJECTS_PATH(uid));
    const snapshot = await get(projectsRef);
    
    if (!snapshot.exists()) {
      return [];
    }
    
    const data = snapshot.val() as Record<string, Project>;
    return Object.values(data).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch (error) {
    console.error('Error loading projects from Firebase:', error);
    return [];
  }
}

// Delete project from Firebase
export async function deleteProjectFromFirebase(
  uid: string,
  projectId: string
): Promise<void> {
  try {
    const projectRef = ref(database, `${PROJECTS_PATH(uid)}/${projectId}`);
    await set(projectRef, null);
  } catch (error) {
    console.error('Error deleting project:', error);
    throw error;
  }
}

// Subscribe to real-time project updates
export function subscribeToProjects(
  uid: string,
  onUpdate: (projects: Project[]) => void
): () => void {
  const projectsRef = ref(database, PROJECTS_PATH(uid));
  
  const callback = onValue(projectsRef, (snapshot) => {
    if (snapshot.exists()) {
      const data = snapshot.val() as Record<string, Project>;
      const projects = Object.values(data).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      onUpdate(projects);
    } else {
      onUpdate([]);
    }
  });

  return () => off(projectsRef, 'value', callback);
}

// Merge local and remote projects
export function mergeProjects(
  local: Project[],
  remote: Project[]
): Project[] {
  const merged = new Map<string, Project>();
  
  // Add all local projects
  local.forEach(project => merged.set(project.id, project));
  
  // Merge with remote (remote wins if newer)
  remote.forEach(remoteProject => {
    const localProject = merged.get(remoteProject.id);
    if (!localProject || remoteProject.updatedAt > localProject.updatedAt) {
      merged.set(remoteProject.id, remoteProject);
    }
  });
  
  return Array.from(merged.values()).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}
