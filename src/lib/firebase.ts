import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyDW8uEh261aVtlssu5DpK6Y04V7VQZfa0o",
  authDomain: "studio-3135727524-466e9.firebaseapp.com",
  projectId: "studio-3135727524-466e9",
  storageBucket: "studio-3135727524-466e9.appspot.com",
  messagingSenderId: "497644124431",
  appId: "1:497644124431:web:6599a524bfdd3c0f95a67a"
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
