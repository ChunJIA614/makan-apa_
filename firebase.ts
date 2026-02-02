// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyAzcPIRpGZ2aCCqkxe_ydK8F0XkdQBVaiY",
  authDomain: "makanapa-8f2e2.firebaseapp.com",
  projectId: "makanapa-8f2e2",
  storageBucket: "makanapa-8f2e2.firebasestorage.app",
  messagingSenderId: "9664611394",
  appId: "1:9664611394:web:efa4e812db8dfd2a6399db",
  measurementId: "G-YQY36SRTSR"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
// Initialize services (exported for use in other files)
export const analytics = getAnalytics(app);
export const db = getFirestore(app);

export default app;