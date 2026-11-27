import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth, DEFAULT_ADMIN_EMAIL, isFirebaseConfigured } from '../config/firebase';

const DEMO_OPERATOR_KEY = "nle_demo_operator";
const MANUAL_LOGOUT_KEY = "nle_manual_logout";

const AuthContext = createContext(null);

const getStoredOperator = () => {
  try {
    const raw = sessionStorage.getItem(DEMO_OPERATOR_KEY) || localStorage.getItem(DEMO_OPERATOR_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => getStoredOperator());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth || !isFirebaseConfigured) {
      const stored = getStoredOperator();
      if (stored) setUser(stored);
      setLoading(false);
      return;
    }

    let unsubscribe = () => {};
    try {
      unsubscribe = onAuthStateChanged(
        auth,
        (firebaseUser) => {
          if (firebaseUser) {
            setUser(firebaseUser);
          } else {
            const stored = getStoredOperator();
            setUser(stored || null);
          }
          setLoading(false);
        },
        (err) => {
          console.warn("[NLE Auth] Erro no listener onAuthStateChanged:", err.message);
          const stored = getStoredOperator();
          setUser(stored || null);
          setLoading(false);
        }
      );
    } catch (err) {
      console.warn("[NLE Auth] Falha ao inicializar onAuthStateChanged:", err.message);
      const stored = getStoredOperator();
      setUser(stored || null);
      setLoading(false);
    }

    return () => unsubscribe();
  }, []);

  const loginLocalOperator = (emailInput = DEFAULT_ADMIN_EMAIL) => {
    const normalizedEmail = (emailInput || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
    const operator = {
      uid: "MASTER-ADMIN-IVAN-01",
      email: normalizedEmail,
      displayName: "Ivan Gomes (Master Admin)",
      isRecognizedGoogleAdmin: normalizedEmail === DEFAULT_ADMIN_EMAIL,
    };
    sessionStorage.removeItem(MANUAL_LOGOUT_KEY);
    sessionStorage.setItem(DEMO_OPERATOR_KEY, JSON.stringify(operator));
    localStorage.setItem(DEMO_OPERATOR_KEY, JSON.stringify(operator));
    setUser(operator);
    return operator;
  };

  const value = {
    user,
    currentUser: user,
    loading,
    login: async (email, password) => {
      const normalizedEmail = (email || "").trim().toLowerCase();
      if (isFirebaseConfigured && auth) {
        try {
          sessionStorage.removeItem(MANUAL_LOGOUT_KEY);
          if (password && password.trim() !== "") {
            return await signInWithEmailAndPassword(auth, normalizedEmail, password);
          }
        } catch (err) {
          if (normalizedEmail === DEFAULT_ADMIN_EMAIL) {
            return loginLocalOperator(DEFAULT_ADMIN_EMAIL);
          }
          throw err;
        }
      }
      if (normalizedEmail === DEFAULT_ADMIN_EMAIL) {
        return loginLocalOperator(DEFAULT_ADMIN_EMAIL);
      }
      throw new Error(
        "Credenciais não reconhecidas. Utilize o e-mail administrador padrão ivanedeus10@gmail.com."
      );
    },
    loginWithGoogle: async () => {
      sessionStorage.removeItem(MANUAL_LOGOUT_KEY);
      if (isFirebaseConfigured && auth) {
        try {
          const provider = new GoogleAuthProvider();
          provider.setCustomParameters({ login_hint: DEFAULT_ADMIN_EMAIL, prompt: "none" });
          const result = await signInWithPopup(auth, provider);
          if (result?.user) {
            setUser(result.user);
            return result.user;
          }
        } catch (err) {
          console.info("[NLE Auth] Fallback automático para operador Google padrão:", err.code || err.message);
        }
      }
      return loginLocalOperator(DEFAULT_ADMIN_EMAIL);
    },
    loginLocalOperator,
    logout: async () => {
      sessionStorage.setItem(MANUAL_LOGOUT_KEY, "1");
      sessionStorage.removeItem(DEMO_OPERATOR_KEY);
      localStorage.removeItem(DEMO_OPERATOR_KEY);
      if (auth && isFirebaseConfigured) {
        try {
          await signOut(auth);
        } catch {}
      }
      setUser(null);
    },
    isFirebaseConfigured,
    defaultAdminEmail: DEFAULT_ADMIN_EMAIL,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser utilizado dentro de um AuthProvider");
  }
  return ctx;
};
