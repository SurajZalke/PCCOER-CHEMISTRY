import { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';

export interface StudentProfile {
  erpNumber: string;
  name: string;
  section: string;
  rollNumber: string;
  year: string;
  email: string;
  createdAt?: unknown; // Firestore Timestamp
  lastLogin?: unknown; // Firestore Timestamp
}

interface SessionData {
  erpNumber: string;
  role: 'student' | 'admin';
}

const SESSION_KEY = 'pccoer_erp_session';
const ADMIN_EMAIL = 'admin@pccoer.edu.in';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setStudentProfile(null);
        setIsAdmin(false);
        setLoading(false);
        return;
      }

      const admin = firebaseUser.email === ADMIN_EMAIL;
      setIsAdmin(admin);

      if (!admin) {
        const session = getStoredSession();
        const erpNumber = session?.erpNumber ?? firebaseUser.email?.replace('@pccoer.edu.in', '') ?? '';
        if (erpNumber) {
          const profile = await fetchStudentProfile(erpNumber);
          setStudentProfile(profile);
        }
      } else {
        setStudentProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  async function login(erpNumber: string, password: string): Promise<void> {
    const erp = erpNumber.toLowerCase();
    // admin001 is the UI-visible admin credential; map it to the fixed admin email
    const email = erp === 'admin001' ? ADMIN_EMAIL : `${erp}@pccoer.edu.in`;
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const admin = email === ADMIN_EMAIL;

    const session: SessionData = { erpNumber: erp, role: admin ? 'admin' : 'student' };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));

    if (!admin) {
      const profile = await fetchStudentProfile(erp);
      setStudentProfile(profile);
      // Write lastLogin
      await setDoc(
        doc(db, 'students', erp),
        { lastLogin: serverTimestamp() },
        { merge: true },
      );
    }
    setIsAdmin(admin);
    setUser(credential.user);
  }

  async function logout(): Promise<void> {
    await signOut(auth);
    localStorage.removeItem(SESSION_KEY);
    setStudentProfile(null);
    setIsAdmin(false);
  }

  async function register(
    erpNumber: string,
    password: string,
    name: string,
    section: string,
  ): Promise<void> {
    const erp = erpNumber.toUpperCase();
    const email = `${erp.toLowerCase()}@pccoer.edu.in`;
    // Extract roll number (last 4 digits) and year from ERP
    const rollNumber = erp.slice(-4);
    const year = '20' + erp.slice(2, 4);

    const credential = await createUserWithEmailAndPassword(auth, email, password);

    const profile: StudentProfile = {
      erpNumber: erp,
      name,
      section,
      rollNumber,
      year,
      email,
    };

    await setDoc(doc(db, 'students', erp), {
      ...profile,
      createdAt: serverTimestamp(),
      lastLogin: serverTimestamp(),
    });

    const session: SessionData = { erpNumber: erp, role: 'student' };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));

    setStudentProfile(profile);
    setIsAdmin(false);
    setUser(credential.user);
  }

  return { user, studentProfile, isAdmin, loading, login, logout, register };
}

function getStoredSession(): SessionData | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SessionData;
  } catch {
    return null;
  }
}

async function fetchStudentProfile(erpNumber: string): Promise<StudentProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'students', erpNumber));
    if (snap.exists()) {
      return snap.data() as StudentProfile;
    }
    return null;
  } catch {
    return null;
  }
}
