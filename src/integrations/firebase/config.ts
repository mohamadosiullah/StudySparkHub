import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBSdfUWSz6ixt26n_dUJFoJYh8jCzUhOJU",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "studyspark-7c33b.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "studyspark-7c33b",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "studyspark-7c33b.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "996594873328",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:996594873328:web:54217c3e7c742977f8a335",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-YKDP3NSRMP"
};

export const ADMIN_EMAILS = [
  "mdasiullah195@gmail.com",
  "mohamadosiullah@gmail.com",
  "shaheentravel202@gmail.com"
];

// Initialize Firebase app singleton
export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
