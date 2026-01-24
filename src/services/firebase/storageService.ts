import { 
  ref as storageRef, 
  uploadBytes, 
  getDownloadURL, 
  deleteObject,
  listAll 
} from 'firebase/storage';
import { storage, STORAGE_BUCKET_PATH } from '@/lib/firebase';

// Get user's storage path
const getUserPath = (uid: string) => `${STORAGE_BUCKET_PATH}/users/${uid}`;

// Upload a file for a user
export async function uploadFile(
  uid: string,
  file: File,
  path: string = 'uploads'
): Promise<{ url: string; path: string }> {
  try {
    const fileName = `${Date.now()}_${file.name}`;
    const fullPath = `${getUserPath(uid)}/${path}/${fileName}`;
    const fileRef = storageRef(storage, fullPath);
    
    await uploadBytes(fileRef, file);
    const url = await getDownloadURL(fileRef);
    
    return { url, path: fullPath };
  } catch (error) {
    console.error('Error uploading file:', error);
    throw error;
  }
}

// Upload artifact content as a file
export async function uploadArtifact(
  uid: string,
  conversationId: string,
  artifactId: string,
  content: string,
  name: string
): Promise<{ url: string; path: string }> {
  try {
    const blob = new Blob([content], { type: 'text/plain' });
    const fileName = `${artifactId}_${name.replace(/[^a-zA-Z0-9]/g, '_')}.txt`;
    const fullPath = `${getUserPath(uid)}/artifacts/${conversationId}/${fileName}`;
    const fileRef = storageRef(storage, fullPath);
    
    await uploadBytes(fileRef, blob);
    const url = await getDownloadURL(fileRef);
    
    return { url, path: fullPath };
  } catch (error) {
    console.error('Error uploading artifact:', error);
    throw error;
  }
}

// Delete a file
export async function deleteFile(path: string): Promise<void> {
  try {
    const fileRef = storageRef(storage, path);
    await deleteObject(fileRef);
  } catch (error) {
    console.error('Error deleting file:', error);
    throw error;
  }
}

// List all files in a user's folder
export async function listUserFiles(
  uid: string,
  path: string = ''
): Promise<{ name: string; fullPath: string }[]> {
  try {
    const folderPath = path 
      ? `${getUserPath(uid)}/${path}` 
      : getUserPath(uid);
    const folderRef = storageRef(storage, folderPath);
    
    const result = await listAll(folderRef);
    
    return result.items.map(item => ({
      name: item.name,
      fullPath: item.fullPath
    }));
  } catch (error) {
    console.error('Error listing files:', error);
    return [];
  }
}

// Get download URL for a file
export async function getFileUrl(path: string): Promise<string> {
  try {
    const fileRef = storageRef(storage, path);
    return await getDownloadURL(fileRef);
  } catch (error) {
    console.error('Error getting file URL:', error);
    throw error;
  }
}
