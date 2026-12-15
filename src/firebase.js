import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously, signOut, connectAuthEmulator, onAuthStateChanged } from "firebase/auth";
import { initializeFirestore, connectFirestoreEmulator } from "firebase/firestore";

const env = import.meta.env;
const usarEmulador = env.VITE_USE_EMULATOR === "true";

export const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
});

export const auth = getAuth(app);
// Long polling automático: redes que derrubam o canal QUIC/streaming (ERR_QUIC_PROTOCOL_ERROR) continuam funcionando.
export const db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });

if (usarEmulador) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

/** Garante uma identidade anônima (sem cadastro) e devolve o uid. */
export async function garantirLogin() {
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser.uid;
  const cred = await signInAnonymously(auth);
  return cred.user.uid;
}

/** Troca a identidade anônima por uma nova (novo uid) e devolve o uid. */
export async function renovarLogin() {
  await signOut(auth);
  const cred = await signInAnonymously(auth);
  return cred.user.uid;
}

export function ouvirUid(cb) {
  return onAuthStateChanged(auth, (u) => cb(u ? u.uid : null));
}

// Relógio do servidor: corrige celulares com hora errada (Review Focus 2).
let offsetMs = 0;
export function registrarHoraServidor(serverMs, localMs = Date.now()) {
  if (typeof serverMs === "number") offsetMs = serverMs - localMs;
}
export function agoraServidor() {
  return Date.now() + offsetMs;
}
