import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'] as const;

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

export interface GoogleSignInOptions {
  loginHint?: string | null;
  forceAccountPicker?: boolean;
}

export const isInIframe = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
};

export const isStandalonePWA = (): boolean => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as { standalone?: boolean }).standalone === true
  );
};

const createProvider = (options?: GoogleSignInOptions) => {
  const provider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    provider.addScope(scope);
  }
  if (options?.forceAccountPicker) {
    provider.setCustomParameters({ prompt: 'select_account' });
  } else if (options?.loginHint) {
    provider.setCustomParameters({ login_hint: options.loginHint });
  } else {
    provider.setCustomParameters({ prompt: 'select_account' });
  }
  return provider;
};

let isSigningIn = false;
// Strictly in-memory token cache — never persist in localStorage or sessionStorage.
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (persistedUser?: User | null, redirectError?: unknown) => void
) => {
  let isDisposed = false;
  let redirectCheckDone = false;
  let redirectError: unknown = undefined;

  const notifyFromUser = (user: User | null) => {
    if (isDisposed || !redirectCheckDone) return;
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.(user, redirectError);
        redirectError = undefined;
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.(null, redirectError);
      redirectError = undefined;
    }
  };

  const unsubscribe = onAuthStateChanged(auth, (user: User | null) => {
    notifyFromUser(user);
  });

  // Always check redirect result when not inside an iframe (used by installed standalone PWAs)
  if (!isInIframe()) {
    getRedirectResult(auth)
      .then((result) => {
        if (isDisposed) return;
        if (result) {
          const credential = GoogleAuthProvider.credentialFromResult(result);
          if (credential?.accessToken) {
            cachedAccessToken = credential.accessToken;
            redirectCheckDone = true;
            onAuthSuccess?.(result.user, cachedAccessToken);
            return;
          }
          redirectError = new Error(
            'Token akses Google Sheets tidak diperoleh setelah login redirect. Pastikan izin akses disetujui.'
          );
        }
      })
      .catch((err) => {
        if (!isDisposed) {
          redirectError = err;
        }
      })
      .finally(() => {
        if (isDisposed) return;
        redirectCheckDone = true;
        if (!cachedAccessToken) {
          notifyFromUser(auth.currentUser);
        }
      });
  } else {
    redirectCheckDone = true;
  }

  return () => {
    isDisposed = true;
    unsubscribe();
  };
};

export const googleSignInWithRedirect = async (
  options?: GoogleSignInOptions
): Promise<void> => {
  if (isInIframe()) {
    throw new Error(
      'Mode redirect tidak tersedia di dalam preview iframe. Buka link aplikasi langsung di browser.'
    );
  }
  const provider = createProvider(options);
  await signInWithRedirect(auth, provider);
};

export const googleSignIn = async (
  options?: GoogleSignInOptions
): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    isSigningIn = true;
    const provider = createProvider(options);
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        'Token akses Google Sheets tidak diperoleh. Pastikan izin akses disetujui.'
      );
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    // On installed standalone PWAs (outside iframes), Chrome WebAPK may block popups.
    // Automatically fall back to redirect flow so login still succeeds.
    const shouldFallbackToRedirect =
      isStandalonePWA() &&
      !isInIframe() &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        code === 'auth/web-storage-unsupported');

    if (shouldFallbackToRedirect) {
      await googleSignInWithRedirect(options);
      return null;
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const logout = async () => {
  cachedAccessToken = null;
  await auth.signOut();
};
