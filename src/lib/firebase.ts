import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentSingleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function hasValidFirebaseConfig(): boolean {
  const projectId = firebaseConfig?.projectId?.trim();
  const databaseId = firebaseConfig?.firestoreDatabaseId?.trim();
  const apiKey = firebaseConfig?.apiKey?.trim();
  return Boolean(
    projectId &&
      projectId !== 'remixed-project-id' &&
      databaseId &&
      apiKey
  );
}

function createOptimizedFirestore(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: {
          timeoutSeconds: 20,
        },
        localCache: persistentLocalCache({
          tabManager: persistentSingleTabManager({ forceOwnership: true }),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          experimentalForceLongPolling: true,
          localCache: memoryLocalCache(),
        },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      return getFirestore(app, firebaseConfig.firestoreDatabaseId);
    }
  }
}

export const db: Firestore = createOptimizedFirestore();
export const auth = getAuth(app);

export const initAuth = (
  onAuthSuccess?: (user: User) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      onAuthSuccess?.(user);
    } else {
      onAuthFailure?.();
    }
  });
};

export const emailSignIn = async (
  email: string,
  password: string
): Promise<{ user: User }> => {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return { user: result.user };
};

export const emailSignUp = async (
  fullName: string,
  email: string,
  password: string
): Promise<{ user: User }> => {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = fullName.trim();
  if (cleanName) {
    await updateProfile(result.user, { displayName: cleanName });
    await result.user.reload();
  }
  return { user: auth.currentUser ?? result.user };
};

export const sendResetEmail = async (email: string): Promise<void> => {
  await sendPasswordResetEmail(auth, email.trim());
};

export const logout = async () => {
  await auth.signOut();
};

export function formatAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method).';
    default:
      return error instanceof Error && error.message
        ? 'Could not complete authentication. Please check your details and try again.'
        : 'Authentication failed. Please try again.';
  }
}

// Startup Firestore connectivity check (non-blocking, max once per tab session)
export async function testConnection(): Promise<void> {
  if (!hasValidFirebaseConfig()) {
    console.error('Please check your Firebase configuration.');
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  if (typeof window !== 'undefined' && window.sessionStorage.getItem('akshar_fs_connected') === '1') {
    return;
  }

  const markConnected = () => {
    try {
      window.sessionStorage.setItem('akshar_fs_connected', '1');
    } catch {
      // Ignore storage access errors
    }
  };

  const probe = async () => {
    await getDocFromServer(doc(db, 'test', 'connection'));
    markConnected();
  };

  try {
    await probe();
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    const message = error instanceof Error ? error.message : String(error);

    // A permission-denied or not-found response confirms the Firestore server responded.
    if (code === 'permission-denied' || code === 'not-found') {
      markConnected();
      return;
    }

    if (message.includes('the client is offline') || code === 'unavailable') {
      // Retry once after a short delay for transient network/iframe proxy blips.
      await new Promise((resolve) => setTimeout(resolve, 1500));
      try {
        await probe();
      } catch (retryError) {
        const retryCode =
          typeof retryError === 'object' && retryError !== null && 'code' in retryError
            ? String((retryError as { code?: unknown }).code)
            : '';
        if (retryCode === 'permission-denied' || retryCode === 'not-found') {
          markConnected();
          return;
        }
        const retryMessage = retryError instanceof Error ? retryError.message : String(retryError);
        if (retryMessage.includes('the client is offline') || retryCode === 'unavailable') {
          console.warn(
            'Firestore backend is temporarily unreachable; continuing with local cache until connection resumes.'
          );
        }
      }
    }
  }
}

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
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
