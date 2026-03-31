import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, updateDoc, collection, query, where, onSnapshot, addDoc, serverTimestamp, getDocs, getDocFromServer, orderBy, limit } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { UserProfile, UserRole } from './types';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const googleProvider = new GoogleAuthProvider();

export const logAuditAction = async (userId: string, action: string, details: string) => {
  try {
    await addDoc(collection(db, 'audit_logs'), {
      userId,
      action,
      details,
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Failed to log audit action:', error);
  }
};

export const createUserProfile = async (uid: string, email: string, displayName?: string, photoURL?: string, role?: UserRole, referredBy?: string) => {
  console.log("Creating/Fetching user profile for:", uid, email);
  const userRef = doc(db, 'users', uid);
  
  try {
    // Try to get from server first to ensure we have the latest state and avoid "No document to update"
    let userSnap;
    try {
      userSnap = await getDocFromServer(userRef);
    } catch (e) {
      console.log("getDocFromServer failed, falling back to cache/default getDoc", e);
      userSnap = await getDoc(userRef);
    }

    const isSuperAdmin = ['muhammadawan2198@gmail.com', 'muhammadawan2199@gmail.com'].includes(email);
    const now = new Date().toISOString();

    if (!userSnap.exists()) {
      console.log("User profile NOT found, creating new profile for:", uid);
      const referralCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      
      const newUser: any = {
        uid,
        email,
        displayName: displayName || '',
        photoURL: photoURL || '',
        role: isSuperAdmin ? 'superadmin' : (role || 'user'),
        isVerified: isSuperAdmin,
        isBlocked: false,
        walletBalance: 0,
        paymentMethods: [],
        referralCode,
        twoFactorEnabled: false,
        createdAt: now,
        lastLogin: now,
      };

      if (referredBy) {
        newUser.referredBy = referredBy;
      }

      await setDoc(userRef, newUser);
      await logAuditAction(uid, 'USER_REGISTERED', `User registered with role: ${newUser.role}`);
      console.log("User profile created successfully for:", uid);
      return newUser as UserProfile;
    } else {
      console.log("User profile found for:", uid);
      const existingUser = userSnap.data() as UserProfile;
      
      const updates: any = { lastLogin: now };
      
      // Force promotion if they are in the superadmin list but don't have the role yet
      if (isSuperAdmin && existingUser.role !== 'superadmin') {
        updates.role = 'superadmin';
        updates.isVerified = true;
        console.log("Forcing superadmin promotion for:", email);
      }
      
      // Use setDoc with merge: true instead of updateDoc for robustness
      // This avoids "No document to update" errors if there's a race condition
      await setDoc(userRef, updates, { merge: true });
      return { ...existingUser, ...updates } as UserProfile;
    }
  } catch (error) {
    console.error("Error in createUserProfile:", error);
    // Fallback to a basic profile so the app doesn't hang
    return {
      uid,
      email,
      displayName: displayName || '',
      photoURL: photoURL || '',
      role: role || 'user',
      isVerified: false,
      isBlocked: false,
      walletBalance: 0,
      paymentMethods: [],
      referralCode: 'FALLBACK',
      twoFactorEnabled: false,
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
    } as UserProfile;
  }
};

// Test connection
async function testConnection() {
  console.log("Testing Firestore connection...");
  try {
    // Use settings/global which is publicly readable in rules
    const snap = await getDocFromServer(doc(db, 'settings', 'global'));
    if (snap.exists()) {
      console.log("Firestore connection successful. Settings found.");
    } else {
      console.log("Firestore connection successful, but settings document 'global' does not exist yet.");
    }
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('insufficient permissions')) {
        console.warn("Firestore connection reached, but permission denied for 'settings/global'. Check security rules.");
      } else if (error.message.includes('the client is offline') || error.message.includes('unavailable')) {
        console.error("Firestore connection failed: Could not reach backend. Please check your Firebase configuration and network.");
      } else {
        console.error("Firestore connection failed with error:", error.message);
      }
    } else {
      console.error("Firestore connection failed with unknown error:", error);
    }
  }
}
testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): string {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  const errorString = JSON.stringify(errInfo);
  console.error('Firestore Error: ', errorString);
  return errorString;
}
