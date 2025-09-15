import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "stattendance.firebaseapp.com",
  projectId: "stattendance",
  storageBucket: "stattendance.appspot.com",
  messagingSenderId: "1015523991288",
  appId: "1:1015523991288:web:1239824675983457929432"
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
