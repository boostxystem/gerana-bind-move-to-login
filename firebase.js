import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyDPDYaxmbM2tAXB6icDu5aVlfGgDscF1Wg",
  authDomain: "gerana-official.firebaseapp.com",
  projectId: "gerana-official",
  storageBucket: "gerana-official.firebasestorage.app",
  messagingSenderId: "183119322011",
  appId: "1:183119322011:web:be60b1dbd99546816d5f3e",
  measurementId: "G-WEFGMJ2QTL"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
