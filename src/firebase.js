// firebase.js
import { initializeApp } from "firebase/app";
import { getFirestore, collection, doc, setDoc } from "firebase/firestore";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, createUserWithEmailAndPassword } from "firebase/auth";
import { getStorage } from "firebase/storage";

// Your Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyB2rjNcojuHoZyOaqKu2DqMJAvybfMPkQw",
  authDomain: "mystudents-7ba62.firebaseapp.com",
  projectId: "mystudents-7ba62",
  storageBucket: "mystudents-7ba62.appspot.com",
  messagingSenderId: "1088650276876",
  appId: "1:1088650276876:web:717d6b8329b68b73987e29"
};

// Initialize app
const app = initializeApp(firebaseConfig);

// Firestore
export const db = getFirestore(app);

// Auth
export const auth = getAuth(app);
const provider = new GoogleAuthProvider();

// Storage (for homework uploads)
export const storage = getStorage(app);

// Teacher login (Google)
export const loginWithGoogle = () => signInWithPopup(auth, provider);
export const logout = () => signOut(auth);

// Create student account (email/password)
export const createStudent = async (email, password, name, classId) => {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const uid = userCredential.user.uid;

  // Add student to Firestore
  await setDoc(doc(db, 'classes', classId, 'students', uid), {
    name,
    email,
    struggles: [],
    assessments: [],
    assignedHomework: [],
    completedHomework: [],
    teacherNotes: ""
  });

  return uid;
};
