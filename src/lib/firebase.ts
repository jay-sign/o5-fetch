import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, GithubAuthProvider } from 'firebase/auth';
import { getDatabase } from 'firebase/database';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyDqTmg4V-OGwwbrghfRn54Ybt_G37TD_fo",
  authDomain: "o5-fetch.web.app",
  projectId: "neuro-node",
  storageBucket: "neuro-node.firebasestorage.app",
  messagingSenderId: "921237700066",
  appId: "1:921237700066:web:c2712eac8638bbb8f6cdbb",
  databaseURL: "https://neuro-node-default-rtdb.firebaseio.com"
};

// Initialize Firebase - prevent duplicate app error during HMR
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Auth
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const githubProvider = new GithubAuthProvider();

// Realtime Database
export const database = getDatabase(app);

// Storage
export const storage = getStorage(app);

// Storage bucket path for this app
export const STORAGE_BUCKET_PATH = 'o5-fetch';

export default app;
