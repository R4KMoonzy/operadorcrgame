/**
 * Operador CR: Centro de Mando
 * Firebase bootstrap + fallback local.
 *
 * - Inicializa Firebase (Auth + Firestore + Analytics opcional) cuando hay config válida.
 * - Si falla o no hay config, expone modo local para que el juego siga funcionando.
 * - Expone API global en window.OperadorCR.firebase
 */
import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  enableIndexedDbPersistence
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyAlwNiHpyqwrmhzAVoDAjdcXdj7rETQCHk',
  authDomain: 'operadorcrgame.firebaseapp.com',
  projectId: 'operadorcrgame',
  storageBucket: 'operadorcrgame.firebasestorage.app',
  messagingSenderId: '119750949620',
  appId: '1:119750949620:web:e876f3e22002c9a1477ca1',
  measurementId: 'G-HK2DNJECXZ'
};

const state = {
  ready: false,
  configured: false,
  mode: 'local', // local | firebase
  online: typeof navigator !== 'undefined' ? navigator.onLine : true,
  user: null,
  error: null,
  app: null,
  auth: null,
  db: null,
  analytics: null
};

function hasValidConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return false;
  const required = ['apiKey', 'authDomain', 'projectId', 'appId'];
  return required.every((k) => typeof cfg[k] === 'string' && cfg[k].trim().length > 0 && !cfg[k].includes('TU_'));
}

function emit(name, detail) {
  try {
    window.dispatchEvent(new CustomEvent(name, { detail }));
  } catch (_) {
    // no-op
  }
}

function setConnectionUi(mode, text) {
  const pills = [
    document.getElementById('auth-connection-pill'),
    document.getElementById('footer-connection')
  ].filter(Boolean);

  pills.forEach((el) => {
    if (el.id === 'footer-connection') {
      el.setAttribute('data-state', mode === 'firebase' ? 'ok' : 'local');
      el.textContent = text;
      return;
    }
    el.setAttribute('data-state', mode === 'firebase' ? 'ok' : 'local');
    const label = el.querySelector('#auth-connection-text');
    if (label) label.textContent = text;
  });

  const note = document.getElementById('auth-mode-note');
  if (note) {
    const noteText = note.querySelector('span:last-child') || note;
    noteText.textContent = mode === 'firebase'
      ? 'Conectado a Firebase. Tu progreso puede sincronizarse en la nube cuando haya red.'
      : 'Modo local activo: la partida se guarda en este dispositivo.';
  }
}

function normalizeUser(user) {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email || '',
    name: user.displayName || (user.email ? user.email.split('@')[0] : 'Operador'),
    providerId: user.providerData && user.providerData[0] ? user.providerData[0].providerId : 'password',
    photoURL: user.photoURL || ''
  };
}

async function initAnalytics(app) {
  try {
    const mod = await import('https://www.gstatic.com/firebasejs/10.12.5/firebase-analytics.js');
    if (mod && typeof mod.getAnalytics === 'function') {
      return mod.getAnalytics(app);
    }
  } catch (_) {
    // Analytics opcional: no bloquear el juego.
  }
  return null;
}

let _initPromise = null;

async function init() {
  if (_initPromise) return _initPromise;
  _initPromise = (async () => {
  state.online = typeof navigator !== 'undefined' ? navigator.onLine : true;

  if (!hasValidConfig(firebaseConfig)) {
    state.ready = true;
    state.configured = false;
    state.mode = 'local';
    setConnectionUi('local', 'Modo local');
    emit('operadorcr:firebase-ready', { ...state });
    return state;
  }

  try {
    const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const db = getFirestore(app);

    state.app = app;
    state.auth = auth;
    state.db = db;
    state.configured = true;
    state.mode = 'firebase';

    try {
      await enableIndexedDbPersistence(db);
    } catch (_) {
      // Puede fallar por múltiples pestañas o soporte; no es crítico.
    }

    state.analytics = await initAnalytics(app);

    onAuthStateChanged(auth, (user) => {
      state.user = normalizeUser(user);
      emit('operadorcr:auth-changed', { user: state.user, mode: state.mode });
      try {
        if (state.user) {
          localStorage.setItem('operadorcr_ui_session', JSON.stringify({
            name: state.user.name,
            email: state.user.email,
            provider: state.user.providerId || 'firebase',
            uid: state.user.uid,
            signedInAt: new Date().toISOString()
          }));
        }
      } catch (_) {}
    });

    try {
      await getRedirectResult(auth);
    } catch (_) {
      // Sin redirect pendiente o bloqueado; continuar.
    }

    state.ready = true;
    state.error = null;
    setConnectionUi('firebase', state.online ? 'Firebase conectado' : 'Firebase (sin red)');
    emit('operadorcr:firebase-ready', { ...state });
  } catch (err) {
    state.ready = true;
    state.configured = false;
    state.mode = 'local';
    state.error = err && err.message ? err.message : 'No se pudo inicializar Firebase';
    setConnectionUi('local', 'Modo local');
    emit('operadorcr:firebase-ready', { ...state, error: state.error });
  }

  return state;
  })().catch((err) => {
    state.ready = true;
    state.mode = 'local';
    state.configured = false;
    state.error = err && err.message ? err.message : String(err);
    setConnectionUi('local', 'Modo local');
    emit('operadorcr:firebase-ready', { ...state, error: state.error });
    return state;
  });
  return _initPromise;
}

function requireAuth() {
  if (!state.auth || state.mode !== 'firebase') {
    const err = new Error('Firebase Auth no disponible. Se usará modo local.');
    err.code = 'auth/unavailable';
    throw err;
  }
}

async function signInWithEmail(email, password) {
  requireAuth();
  const cred = await signInWithEmailAndPassword(state.auth, email, password);
  return normalizeUser(cred.user);
}

async function registerWithEmail(name, email, password) {
  requireAuth();
  const cred = await createUserWithEmailAndPassword(state.auth, email, password);
  if (name) {
    try { await updateProfile(cred.user, { displayName: name }); } catch (_) {}
  }
  return normalizeUser({ ...cred.user, displayName: name || cred.user.displayName });
}

async function signInWithGoogle() {
  requireAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const cred = await signInWithPopup(state.auth, provider);
    return normalizeUser(cred.user);
  } catch (err) {
    const code = err && err.code ? String(err.code) : '';
    if (code.includes('popup-blocked') || code.includes('operation-not-supported') || code.includes('operation-not-allowed')) {
      await signInWithRedirect(state.auth, provider);
      return null;
    }
    throw err;
  }
}

async function logout() {
  if (state.auth && state.mode === 'firebase') {
    await signOut(state.auth);
  }
  state.user = null;
  try { localStorage.removeItem('operadorcr_ui_session'); } catch (_) {}
  emit('operadorcr:auth-changed', { user: null, mode: state.mode });
}

async function saveCampaignDoc(campaign, uid) {
  if (!state.db || state.mode !== 'firebase' || !uid || !campaign || !campaign.id) {
    return { ok: false, skipped: true, reason: 'local-mode' };
  }
  const ref = doc(state.db, 'users', uid, 'campaigns', campaign.id);
  const payload = {
    ...campaign,
    ownerUid: uid,
    schemaVersion: campaign.schemaVersion || 1,
    updatedAt: serverTimestamp(),
    updatedAtClient: new Date().toISOString()
  };
  await setDoc(ref, payload, { merge: true });
  return { ok: true };
}

async function loadCampaignDoc(campaignId, uid) {
  if (!state.db || state.mode !== 'firebase' || !uid || !campaignId) {
    return null;
  }
  const ref = doc(state.db, 'users', uid, 'campaigns', campaignId);
  const snap = await getDoc(ref);
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

function getStatus() {
  return {
    ready: state.ready,
    configured: state.configured,
    mode: state.mode,
    online: state.online,
    hasUser: !!state.user,
    user: state.user,
    error: state.error
  };
}

window.addEventListener('online', () => {
  state.online = true;
  if (state.mode === 'firebase') setConnectionUi('firebase', 'Firebase conectado');
  emit('operadorcr:network-change', { online: true });
});
window.addEventListener('offline', () => {
  state.online = false;
  if (state.mode === 'firebase') setConnectionUi('firebase', 'Firebase (sin red)');
  else setConnectionUi('local', 'Modo local (sin red)');
  emit('operadorcr:network-change', { online: false });
});

const api = {
  init,
  getStatus,
  getState: () => state,
  signInWithEmail,
  registerWithEmail,
  signInWithGoogle,
  logout,
  saveCampaignDoc,
  loadCampaignDoc
};

window.OperadorCR = window.OperadorCR || {};
window.OperadorCR.firebase = api;

export { api as firebaseService, firebaseConfig };
export default api;

// Auto-inicializar al cargar el módulo.
init();
