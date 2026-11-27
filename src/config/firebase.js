import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const envConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyB9JQoYS_lmAStsy9LFQ3oXo5k20IorpHM",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "portfolio-ivangomes.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "portfolio-ivangomes",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "portfolio-ivangomes.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "365652377710",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:365652377710:web:a10313c2ab249b671ca67f",
};

export const isFirebaseConfigured = !!(
  envConfig.apiKey &&
  envConfig.projectId &&
  envConfig.apiKey.trim() !== ""
);

const firebaseConfig = isFirebaseConfigured
  ? envConfig
  : {
      apiKey: "AIzaSyDummyKeyForLocalNLEPreview0000000",
      authDomain: "portfolio-vfx-nle.firebaseapp.com",
      projectId: "portfolio-vfx-nle",
      storageBucket: "portfolio-vfx-nle.appspot.com",
      messagingSenderId: "000000000000",
      appId: "1:000000000000:web:0000000000000000",
    };

export const app = initializeApp(firebaseConfig);

let authInstance = null;
try {
  authInstance = getAuth(app);
} catch (err) {
  console.warn("[NLE Master Suite] Firebase Auth standby (.env sem credenciais ativas):", err.message);
}

export const auth = authInstance;
export const db = getFirestore(app);
export const storage = getStorage(app);
export const DEFAULT_ADMIN_EMAIL = "ivanedeus10@gmail.com";
