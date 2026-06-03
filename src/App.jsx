import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, createContext, useContext } from 'react';
import { 
  Users, 
  BookOpen, 
  Banknote, 
  Settings, 
  LogOut, 
  User, 
  Briefcase, 
  GraduationCap,
  ChevronRight,
  Search,
  Mail,
  Lock,
  ArrowRight,
  UserPlus,
  ArrowLeft,
  Shield,
  PlusCircle,
  Calendar,
  X,
  MapPin,
  Save,
  Layers,
  MessageSquare,
  ThumbsUp,
  AlertTriangle,
  Send,
  Star,
  Clock,
  Edit,
  Loader,
  Phone,
  KeyRound,
  CheckCircle2,
  Menu,
  CheckSquare,
  RotateCcw,
  ClipboardList,
  History,
  LayoutList,
  Monitor,
  Building2,
  TrendingUp,
  Filter,
  Sun,
  Moon,
  Check
} from 'lucide-react';

// ── ErrorBoundary — catches any render crash and shows a recovery screen ─────
// Without this, any unhandled error in any component causes React to silently
// unmount the entire tree → blank white screen on Android/WebView.
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, info) {
    // Log to console for debugging — visible in chrome://inspect on Android
    console.error('[EduManage] App crashed:', error, info?.componentStack);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh', display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', padding: '24px',
          background: '#0f0a1e', color: '#f1f5f9', fontFamily: 'sans-serif',
          textAlign: 'center', gap: '16px',
        }}>
          <div style={{ fontSize: '48px' }}>⚠️</div>
          <h2 style={{ fontSize: '20px', fontWeight: 700, margin: 0 }}>Something went wrong</h2>
          <p style={{ fontSize: '14px', color: '#94a3b8', margin: 0, maxWidth: '300px' }}>
            The app encountered an unexpected error. Tap below to reload.
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: '8px', padding: '12px 28px', borderRadius: '12px',
              background: '#7c3aed', color: '#fff', border: 'none',
              fontSize: '15px', fontWeight: 700, cursor: 'pointer',
            }}
          >
            Reload App
          </button>
          {process.env.NODE_ENV === 'development' && this.state.error && (
            <pre style={{ fontSize: '11px', color: '#64748b', maxWidth: '340px', overflowX: 'auto', textAlign: 'left' }}>
              {this.state.error.toString()}
            </pre>
          )}
        </div>
      );
    }
    return this.props.children;
  }
}

// --- FIREBASE IMPORTS ---
import { initializeApp } from "firebase/app";
import { getAuth, signInWithCustomToken, signInAnonymously, onAuthStateChanged } from "firebase/auth";
import { getFirestore, collection, doc, addDoc, updateDoc, onSnapshot, query, getDocs, where, serverTimestamp } from "firebase/firestore";

const localFirebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
};

const firebaseConfig = typeof __firebase_config !== 'undefined' 
  ? JSON.parse(__firebase_config) 
  : localFirebaseConfig;

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const dbFirestore = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'local-tutor-app';

const getColRef = (colName) => collection(dbFirestore, 'artifacts', appId, 'public', 'data', colName);

const SafeNotification = typeof window !== 'undefined' ? window.Notification : undefined;


const EMPTY_DB = {
  users: [],
  transactions: [],
  complaints: [],
  feedbacks: [],
  messages: [],
  ratings: [],
  followups: [],
  requests: [] 
};

// =============================================================================
// VALIDATION UTILITIES
// =============================================================================

// ── EMAIL VALIDATION ─────────────────────────────────────────────────────────
// Performs strict multi-layer email validation:
//   1. Splits on '@' — must be exactly one '@'
//   2. Local part must be ≥ 3 characters (rejects ultra-short addresses like t@x.com)
//   3. Local part characters: alphanumeric + . _ % + - only, no leading/trailing dots
//   4. Domain: must contain a dot, valid hostname characters only, no consecutive dots
//   5. TLD: must be 2–10 alphabetic characters  (e.g. .com .org .co .edu .io .pk)
//   6. Domain body before the TLD must be ≥ 2 characters
//   7. Misspelling detector: matches the domain against a table of known common
//      typos for popular providers (gmail, yahoo, hotmail, outlook) and suggests
//      the correct spelling so the user can fix their typo.
//
//   Returns: { valid: true } or { valid: false, message: '<human readable error>' }
//
const validateEmail = (email) => {
  if (!email || typeof email !== 'string') {
    return { valid: false, message: 'Please enter an email address.' };
  }

  const trimmed = email.trim();

  // ── 1. Must have exactly one '@'
  const parts = trimmed.split('@');
  if (parts.length !== 2 || parts[0].length === 0 || parts[1].length === 0) {
    return { valid: false, message: 'Email must have exactly one "@" symbol with text on both sides.' };
  }

  const local  = parts[0];
  const domain = parts[1];

  // ── 2. Local part minimum length (≥ 3 chars keeps out junk like t@…)
  if (local.length < 3) {
    return {
      valid: false,
      message: `The part before "@" is too short (got ${local.length} character${local.length !== 1 ? 's' : ''}, minimum is 3).`
    };
  }

  // ── 3. Local part: valid characters only, no leading/trailing dot
  if (local.startsWith('.') || local.endsWith('.')) {
    return { valid: false, message: 'Email cannot start or end with a dot before the "@".' };
  }
  if (/\.{2,}/.test(local)) {
    return { valid: false, message: 'Email cannot have consecutive dots before the "@".' };
  }
  if (!/^[a-zA-Z0-9._%+\-]+$/.test(local)) {
    return { valid: false, message: 'Email contains invalid characters before the "@".' };
  }

  // ── 4. Domain: must contain a dot, valid chars, no consecutive dots, no leading/trailing dot or hyphen
  if (!domain.includes('.')) {
    return { valid: false, message: 'Email domain must contain a dot (e.g. gmail.com).' };
  }
  if (domain.startsWith('.') || domain.endsWith('.') || domain.startsWith('-') || domain.endsWith('-')) {
    return { valid: false, message: 'Email domain cannot start or end with a dot or hyphen.' };
  }
  if (/\.{2,}/.test(domain)) {
    return { valid: false, message: 'Email domain cannot contain consecutive dots.' };
  }
  if (!/^[a-zA-Z0-9.\-]+$/.test(domain)) {
    return { valid: false, message: 'Email domain contains invalid characters.' };
  }

  // ── 5. TLD: last segment after the last dot — must be 2–10 alphabetic characters
  const tld = domain.split('.').pop();
  if (!/^[a-zA-Z]{2,10}$/.test(tld)) {
    return {
      valid: false,
      message: `".${tld}" is not a valid domain extension. Valid examples: .com .org .net .edu .pk .io`
    };
  }

  // ── 6. Domain body before TLD must be ≥ 2 characters (blocks edge cases like a.co being mistyped)
  const domainBody = domain.slice(0, domain.lastIndexOf('.'));
  if (domainBody.length < 2) {
    return { valid: false, message: 'Email domain name is too short.' };
  }

  // ── 7. Common provider misspelling detection
  //    Key: misspelled domain → Value: correct domain
  const MISSPELLINGS = {
    // Gmail variants
    'gamil.com':    'gmail.com',
    'gmial.com':    'gmail.com',
    'gmal.com':     'gmail.com',
    'gnail.com':    'gmail.com',
    'gemail.com':   'gmail.com',
    'gmaill.com':   'gmail.com',
    'gmali.com':    'gmail.com',
    'gmail.co':     'gmail.com',
    'gmail.cm':     'gmail.com',
    'gmail.con':    'gmail.com',
    'gmail.cmo':    'gmail.com',
    'gmai.com':     'gmail.com',
    'gmeil.com':    'gmail.com',
    'gmaio.com':    'gmail.com',
    // Yahoo variants
    'yahoo.co':     'yahoo.com',
    'yaaho.com':    'yahoo.com',
    'yhoo.com':     'yahoo.com',
    'yahooo.com':   'yahoo.com',
    'yaho.com':     'yahoo.com',
    'yahho.com':    'yahoo.com',
    'yahool.com':   'yahoo.com',
    // Hotmail variants
    'hotmal.com':   'hotmail.com',
    'hotmial.com':  'hotmail.com',
    'hotmai.com':   'hotmail.com',
    'hotmail.co':   'hotmail.com',
    'hotmaill.com': 'hotmail.com',
    'hotmil.com':   'hotmail.com',
    'homail.com':   'hotmail.com',
    'hotmali.com':  'hotmail.com',
    // Outlook variants
    'outlok.com':   'outlook.com',
    'outloo.com':   'outlook.com',
    'outlook.co':   'outlook.com',
    'outllok.com':  'outlook.com',
    'outlookk.com': 'outlook.com',
    'ourlook.com':  'outlook.com',
    // iCloud variants
    'icoud.com':    'icloud.com',
    'iclud.com':    'icloud.com',
    'icloud.co':    'icloud.com',
  };

  const lowerDomain = domain.toLowerCase();
  if (MISSPELLINGS[lowerDomain]) {
    return {
      valid: false,
      message: `Did you mean "${local}@${MISSPELLINGS[lowerDomain]}"? Please double-check your email.`
    };
  }

  return { valid: true };
};

// ── PHONE VALIDATION ─────────────────────────────────────────────────────────
// Validates that the phone number field contains exactly 11 numeric digits.
// Strips all non-digit characters first so that users can type with spaces,
// dashes, or brackets (e.g. "0300-1234567", "0300 123 4567") and still pass.
//
//   Returns: { valid: true } or { valid: false, message: '<human readable error>' }
//
const validatePhone = (phone) => {
  if (!phone || typeof phone !== 'string' || phone.trim().length === 0) {
    return { valid: false, message: 'Phone number is required.' };
  }
  // Strip everything except digits
  const digitsOnly = phone.replace(/\D/g, '');
  if (digitsOnly.length === 0) {
    return { valid: false, message: 'Phone number must contain digits.' };
  }
  if (digitsOnly.length !== 11) {
    return {
      valid: false,
      message: `Phone number must be exactly 11 digits. You entered ${digitsOnly.length} digit${digitsOnly.length !== 1 ? 's' : ''}. Example: 03001234567`
    };
  }
  return { valid: true };
};

// =============================================================================
// THEME SYSTEM — CSS CUSTOM PROPERTIES + REACT CONTEXT
// =============================================================================
// Strategy: ONE <style> tag injected at mount sets CSS custom properties on :root
// These properties swap between light and dark values.
// Every color in the UI is expressed as var(--edu-*) via a `t` theme helper.
// This guarantees: toggle updates ALL colors immediately, no Tailwind CDN issues.
// =============================================================================

// ── Light and dark token maps ─────────────────────────────────────────────────
const THEME_TOKENS = {
  light: {
    // Backgrounds
    '--edu-bg-page':     '#f8fafc',   // page canvas
    '--edu-bg-card':     '#ffffff',   // card / panel surface
    '--edu-bg-sidebar':  '#ffffff',   // sidebar panel
    '--edu-bg-header':   '#ffffff',   // top header bar
    '--edu-bg-input':    '#f8fafc',   // form inputs
    '--edu-bg-elevated': '#f1f5f9',   // slightly raised surfaces
    '--edu-bg-chip':     '#f1f5f9',   // small badge/chip surfaces
    '--edu-bg-hover':    '#f1f5f9',   // hover state
    // Text
    '--edu-text-primary':   '#1e293b',  // slate-800 equivalent
    '--edu-text-secondary': '#475569',  // slate-600
    '--edu-text-muted':     '#64748b',  // slate-500
    '--edu-text-faint':     '#94a3b8',  // slate-400
    '--edu-text-xfaint':    '#cbd5e1',  // slate-300
    // Borders
    '--edu-border':     '#e2e8f0',   // slate-200
    '--edu-border-sm':  '#f1f5f9',   // slate-100 (very subtle)
    '--edu-border-md':  '#cbd5e1',   // slate-300 (stronger)
    // Overlay backdrop
    '--edu-overlay':    'rgba(0,0,0,0.30)',
    // Scrollbar
    '--edu-scrollbar-thumb': '#cbd5e1',
    '--edu-scrollbar-track': '#f1f5f9',
    // Shadow
    '--edu-shadow-sm':  '0 1px 3px rgba(0,0,0,0.10)',
    '--edu-shadow-md':  '0 4px 16px rgba(0,0,0,0.10)',
    '--edu-shadow-lg':  '0 8px 32px rgba(0,0,0,0.12)',
    '--edu-shadow-card':'0 1px 4px rgba(0,0,0,0.08)',
  },
  dark: {
    // Backgrounds
    '--edu-bg-page':     '#000000',
    '--edu-bg-card':     '#111111',
    '--edu-bg-sidebar':  '#0a0a0a',
    '--edu-bg-header':   '#0a0a0a',
    '--edu-bg-input':    'rgba(255,255,255,0.05)',
    '--edu-bg-elevated': '#1a1a1a',
    '--edu-bg-chip':     'rgba(255,255,255,0.06)',
    '--edu-bg-hover':    'rgba(255,255,255,0.05)',
    // Text
    '--edu-text-primary':   '#f1f5f9',
    '--edu-text-secondary': '#cbd5e1',
    '--edu-text-muted':     '#94a3b8',
    '--edu-text-faint':     '#64748b',
    '--edu-text-xfaint':    '#475569',
    // Borders
    '--edu-border':     'rgba(255,255,255,0.09)',
    '--edu-border-sm':  'rgba(255,255,255,0.05)',
    '--edu-border-md':  'rgba(255,255,255,0.13)',
    // Overlay
    '--edu-overlay':    'rgba(0,0,0,0.60)',
    // Scrollbar
    '--edu-scrollbar-thumb': '#2d2d2d',
    '--edu-scrollbar-track': '#111111',
    // Shadow — dark mode shadows don't do much on black bg; use subtle borders instead
    '--edu-shadow-sm':  'none',
    '--edu-shadow-md':  'none',
    '--edu-shadow-lg':  '0 8px 32px rgba(0,0,0,0.5)',
    '--edu-shadow-card':'none',
  }
};

// ── ThemeContext — provides isDark + toggle to any component ─────────────────
const ThemeContext = createContext({ isDark: false, toggleTheme: () => {} });
const useTheme = () => useContext(ThemeContext);

// ── ThemeStyleInjector — injects CSS custom properties into :root ─────────────
// Also injects Tailwind override rules so that bg-white edu-card-bg, bg-slate-*, border-slate-*
// etc. are overridden by the custom properties. This handles the MANY existing
// Tailwind classes in the codebase without requiring every line to be rewritten.
const ThemeStyleInjector = ({ isDark }) => {
  // useLayoutEffect fires synchronously BEFORE the browser paints — no flash of white.
  // Capacitor WebView paints the first frame immediately; useEffect fires too late.
  useLayoutEffect(() => {
    try {
      const tokens = THEME_TOKENS[isDark ? 'dark' : 'light'];
      const root = document.documentElement;

      // Set CSS custom properties on :root
      Object.entries(tokens).forEach(([k, v]) => root.style.setProperty(k, v));

      // Toggle html.dark for any remaining dark: Tailwind utilities
      if (isDark) {
        root.classList.add('dark');
        document.body.style.backgroundColor = '#000000';
      } else {
        root.classList.remove('dark');
        document.body.style.backgroundColor = '';
      }

      // Inject / update the comprehensive override <style> tag
      let styleEl = document.getElementById('edu-theme-overrides');
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'edu-theme-overrides';
        document.head.appendChild(styleEl);
      }

    // Global rules that use the CSS variables — applied regardless of theme.
    // In light mode the variables have light values; in dark mode dark values.
    styleEl.textContent = `
      /* ── EDU THEME: CSS VARIABLE CONSUMERS ──────────────────────────────── */

      /* Scrollbars */
      ::-webkit-scrollbar { width: 5px; height: 5px; }
      ::-webkit-scrollbar-track { background: var(--edu-scrollbar-track); }
      ::-webkit-scrollbar-thumb { background: var(--edu-scrollbar-thumb); border-radius: 4px; }

      /* ── SEMANTIC EDU CLASS DEFINITIONS ─────────────────────────────────── */
      /* All edu-* classes use !important to win over Tailwind's bg-white etc. */

      .edu-page-bg    { background-color: var(--edu-bg-page)     !important; }
      .edu-card-bg    { background-color: var(--edu-bg-card)     !important; }
      .edu-sidebar-bg { background-color: var(--edu-bg-sidebar)  !important; }
      .edu-header-bg  { background-color: var(--edu-bg-header)   !important; }
      .edu-input-bg   { background-color: var(--edu-bg-input)    !important;
                        color:            var(--edu-text-primary) !important; }
      .edu-elevated-bg { background-color: var(--edu-bg-elevated) !important; }
      .edu-chip-bg    { background-color: var(--edu-bg-chip)     !important; }

      /* ── DIRECT TAILWIND CLASS OVERRIDES ────────────────────────────────── */
      /* Override the Tailwind classes directly so no element needs an edu- 
         companion class to get correct dark/light colors. This is the nuclear
         option that fixes every element regardless of whether it has edu- class. */

      /* Background overrides */
      .bg-white         { background-color: var(--edu-bg-card)    !important; }
      .bg-slate-50      { background-color: var(--edu-bg-page)    !important; }
      .bg-slate-100     { background-color: var(--edu-bg-elevated)!important; }
      .bg-white\\/90    { background-color: var(--edu-bg-sidebar) !important; }
      .bg-white\\/80    { background-color: var(--edu-bg-sidebar) !important; }

      /* Text overrides — neutrals only, branded colors keep their own styles */
      .text-slate-800   { color: var(--edu-text-primary)   !important; }
      .text-slate-700   { color: var(--edu-text-secondary) !important; }
      .text-slate-600   { color: var(--edu-text-secondary) !important; }
      .text-slate-500   { color: var(--edu-text-muted)     !important; }
      .text-slate-400   { color: var(--edu-text-faint)     !important; }
      .text-slate-300   { color: var(--edu-text-xfaint)    !important; }

      /* Border overrides */
      .border-slate-100 { border-color: var(--edu-border-sm) !important; }
      .border-slate-200 { border-color: var(--edu-border)    !important; }
      .border-slate-50  { border-color: var(--edu-border-sm) !important; }

      /* ── NAMED EDU TEXT/BORDER CLASSES ──────────────────────────────────── */
      .edu-text-primary   { color: var(--edu-text-primary)   !important; }
      .edu-text-secondary { color: var(--edu-text-secondary) !important; }
      .edu-text-muted     { color: var(--edu-text-muted)     !important; }
      .edu-text-faint     { color: var(--edu-text-faint)     !important; }
      .edu-text-xfaint    { color: var(--edu-text-xfaint)    !important; }

      .edu-border     { border-color: var(--edu-border)    !important; }
      .edu-border-sm  { border-color: var(--edu-border-sm) !important; }
      .edu-border-md  { border-color: var(--edu-border-md) !important; }
      .edu-border-t   { border-top-color:    var(--edu-border) !important; }
      .edu-border-b   { border-bottom-color: var(--edu-border) !important; }
      .edu-border-r   { border-right-color:  var(--edu-border) !important; }

      /* ── SHADOWS ─────────────────────────────────────────────────────────── */
      .edu-shadow      { box-shadow: var(--edu-shadow-sm)   !important; }
      .edu-shadow-md   { box-shadow: var(--edu-shadow-md)   !important; }
      .edu-shadow-lg   { box-shadow: var(--edu-shadow-lg)   !important; }
      .edu-shadow-card { box-shadow: var(--edu-shadow-card) !important; }

      /* ── HOVER / FOCUS STATES ────────────────────────────────────────────── */
      .edu-hover:hover         { background-color: var(--edu-bg-hover) !important; }
      .hover\\:bg-slate-50:hover { background-color: var(--edu-bg-hover) !important; }
      .hover\\:bg-slate-100:hover{ background-color: var(--edu-bg-elevated) !important; }
      .focus\\:bg-white:focus   { background-color: var(--edu-bg-input)  !important; }

      /* ── OVERLAY ─────────────────────────────────────────────────────────── */
      .edu-overlay { background-color: var(--edu-overlay) !important; }

      /* ── ACCENT CHIP TINTS ───────────────────────────────────────────────── */
      ${isDark ? `
      .edu-chip-violet, .bg-violet-50, .bg-violet-100 { background-color: rgba(139,92,246,0.12) !important; }
      .edu-chip-teal,   .bg-teal-50,   .bg-teal-100   { background-color: rgba(20,184,166,0.12)  !important; }
      .edu-chip-amber,  .bg-amber-50,  .bg-amber-100  { background-color: rgba(245,158,11,0.12)  !important; }
      .edu-chip-red,    .bg-red-50,    .bg-red-100    { background-color: rgba(239,68,68,0.10)   !important; }
      .edu-chip-purple, .bg-purple-50, .bg-purple-100 { background-color: rgba(168,85,247,0.12)  !important; }
      .edu-chip-teal-border   { border-color: rgba(20,184,166,0.20)  !important; }
      .edu-chip-amber-border  { border-color: rgba(245,158,11,0.20)  !important; }
      .edu-chip-red-border    { border-color: rgba(239,68,68,0.15)   !important; }
      .border-teal-200  { border-color: rgba(20,184,166,0.20)  !important; }
      .border-amber-200 { border-color: rgba(245,158,11,0.20)  !important; }
      .border-red-200   { border-color: rgba(239,68,68,0.15)   !important; }
      .edu-empty-star   { color: #2a2a2a !important; }
      .text-slate-200   { color: #2a2a2a !important; }
      /* Keep violet/teal/amber/red text bright in dark mode */
      .bg-slate-50\\/50  { background-color: rgba(255,255,255,0.03) !important; }
      ` : `
      .edu-chip-violet { background-color: #ede9fe !important; }
      .edu-chip-teal   { background-color: #f0fdfa !important; }
      .edu-chip-amber  { background-color: #fffbeb !important; }
      .edu-chip-red    { background-color: #fef2f2 !important; }
      .edu-chip-purple { background-color: #faf5ff !important; }
      .edu-chip-teal-border  { border-color: #99f6e4 !important; }
      .edu-chip-amber-border { border-color: #fde68a !important; }
      .edu-chip-red-border   { border-color: #fecaca !important; }
      .edu-empty-star  { color: #e2e8f0 !important; }
      .bg-slate-50\\/50 { background-color: #f8fafc !important; }
      `}

      /* ── INPUT PLACEHOLDER ───────────────────────────────────────────────── */
      .edu-input-bg::placeholder,
      input::placeholder,
      textarea::placeholder { color: var(--edu-text-faint) !important; opacity: 1; }

      /* ── SELECT / OPTION DROPDOWN ────────────────────────────────────────── */
      select, option {
        background-color: var(--edu-bg-card);
        color: var(--edu-text-primary);
      }

      /* ── BODY & HTML ROOT ────────────────────────────────────────────────── */
      body { background-color: var(--edu-bg-page) !important; }
    `;
    } catch { /* DOM not ready or WebView restriction — styles will load on next render */ }
  }, [isDark]);
  return null;
};

// ── ThemeProvider — wraps the entire app ─────────────────────────────────────
const ThemeProvider = ({ children }) => {
  const [isDark, setIsDark] = useState(() => {
    try {
      const saved = localStorage.getItem('edumanage_theme');
      if (saved) return saved === 'dark';
      return window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? false;
    } catch { return false; }
  });

  const toggleTheme = useCallback(() => {
    setIsDark(prev => {
      const next = !prev;
      try { localStorage.setItem('edumanage_theme', next ? 'dark' : 'light'); } catch {}
      return next;
    });
  }, []);

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme }}>
      <ThemeStyleInjector isDark={isDark} />
      {children}
    </ThemeContext.Provider>
  );
};

// ── ThemeToggleButton — beautiful pill toggle for sidebar ─────────────────────
const ThemeToggleButton = () => {
  const { isDark, toggleTheme } = useTheme();
  return (
    <button
      onClick={toggleTheme}
      className="w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 active:scale-95"
      style={{
        background: isDark ? 'rgba(255,255,255,0.05)' : '#f1f5f9',
        border: `1px solid ${isDark ? 'rgba(255,255,255,0.09)' : '#e2e8f0'}`,
      }}
      aria-label="Toggle theme"
    >
      <div className="flex items-center gap-3">
        <div
          className="h-8 w-8 rounded-lg flex items-center justify-center transition-colors duration-200"
          style={{ background: isDark ? 'rgba(139,92,246,0.18)' : '#ede9fe' }}
        >
          {isDark
            ? <Moon size={16} style={{ color: '#a78bfa' }} />
            : <Sun  size={16} style={{ color: '#7c3aed' }} />
          }
        </div>
        <div>
          <p className="text-sm font-bold" style={{ color: isDark ? '#f1f5f9' : '#1e293b' }}>
            {isDark ? 'Dark Mode' : 'Light Mode'}
          </p>
          <p className="text-xs" style={{ color: isDark ? '#64748b' : '#94a3b8' }}>
            {isDark ? 'Switch to light' : 'Switch to dark'}
          </p>
        </div>
      </div>
      {/* Toggle pill */}
      <div
        className="relative h-6 w-11 rounded-full transition-colors duration-300 flex-shrink-0"
        style={{ background: isDark ? '#7c3aed' : '#e2e8f0' }}
      >
        <div
          className="absolute top-0.5 h-5 w-5 rounded-full shadow-sm transition-all duration-300"
          style={{
            background: isDark ? '#ffffff' : '#ffffff',
            left: isDark ? 'calc(100% - 22px)' : '2px',
            boxShadow: '0 1px 4px rgba(0,0,0,0.25)',
          }}
        />
      </div>
    </button>
  );
};

// --- SHARED UI COMPONENTS ---
// --- SHARED UI COMPONENTS ---

const FadeSlideTransition = ({ children }) => {
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsMounted(true), 50);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className={`transition-all duration-700 ease-out transform ${
      isMounted ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'
    }`}>
      {children}
    </div>
  );
};

// Card — icon background tint uses the passed `color` prop (PRIMARY violet, SECONDARY teal, or functional colors)
const Card = ({ title, value, icon: Icon, color, subtext }) => (
  <div className="bg-white edu-card-bg p-6 rounded-[1.5rem] shadow-sm edu-shadow hover:shadow-md edu-shadow-md dark:shadow-none border border-slate-100 edu-border-sm flex items-center space-x-4 transition-all duration-300 ease-in-out hover:-translate-y-1">
    <div className={`p-4 rounded-2xl ${color} bg-opacity-10 text-${color.replace('bg-', '')}-600 dark:text-${color.replace('bg-', '')}-400 transition-colors duration-300`}>
      <Icon size={24} />
    </div>
    <div>
      <p className="text-slate-500 text-sm font-semibold transition-colors duration-300">{title}</p>
      <h3 className="text-2xl font-bold text-slate-800 edu-text-primary transition-colors duration-300">{value}</h3>
      {subtext && <p className="text-xs text-slate-400 edu-text-faint mt-1 transition-colors duration-300">{subtext}</p>}
    </div>
  </div>
);

const Badge = ({ status }) => {
  const isPaid = status === 'Paid' || status === 'Resolved' || status === 'Success';
  const isPending = status === 'Unpaid' || status === 'Open' || status === 'Acknowledged';
  
  // SECONDARY teal for positive/paid states; amber for pending/warning; BASE slate for neutral
  const styles = isPaid
    ? 'bg-teal-100 text-teal-700 dark:text-teal-400' 
    : isPending ? 'bg-amber-100 text-amber-700 dark:text-amber-400' : 'bg-slate-100 edu-elevated-bg text-slate-700 edu-text-secondary';

  return (
    <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-colors duration-300 ${styles}`}>
      {status}
    </span>
  );
};

const InputField = ({ label, icon: Icon, type = "text", ...props }) => (
  <div className="mb-4">
    <label className="block text-sm font-semibold text-slate-700 edu-text-secondary mb-1.5 ml-1 transition-colors duration-300">{label}</label>
    <div className="relative group">
      {/* Icon — BASE slate-400, transitions to PRIMARY violet on focus */}
      <div className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 edu-text-faint transition-colors duration-300 group-focus-within:text-violet-500">
        <Icon size={18} />
      </div>
      {/* Input — BASE slate-50 bg, PRIMARY violet-500 focus ring */}
      <input 
        type={type}
        className="w-full pl-10 pr-4 py-3 bg-slate-50 edu-input-bg border border-slate-200 edu-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:bg-white edu-card-bg edu-hover transition-all duration-300 ease-in-out"
        {...props}
      />
    </div>
  </div>
);

// --- SPLASH SCREEN ---
// =============================================================================
// DESIGN: "The Scholar's Moment"
//
// Concept: Pure black canvas with a slowly drawing SVG ring around a centered
// education icon. Floating mathematical/educational glyphs drift weightlessly
// in the background. The app name reveals letter by letter, staggered upward.
// A subtle violet radial glow breathes behind the center icon.
// Everything feels calm, alive, and distinctly academic — not generic.
//
// Animations injected via a <style> tag (Tailwind cannot express these):
//   splash-ring-draw  — SVG stroke-dashoffset 251→0 (ring drawing itself)
//   splash-glyph-drift — Each glyph floats on its own sine-like path
//   splash-center-glow — Gentle pulse of the background glow orb
//   splash-line-appear — Ultra-thin horizontal rule drawing from center out
//   aurora-breathe    — Used in AuthLayout for breathing color orbs
// =============================================================================

const SplashKeyframeInjector = () => {
  useEffect(() => {
    // Inject once, clean up on unmount
    const existingStyle = document.getElementById('edumanage-splash-styles');
    if (existingStyle) existingStyle.remove();

    const style = document.createElement('style');
    style.id = 'edumanage-splash-styles';
    style.textContent = `
      /* Ring draws itself clockwise over 2.2s — r=80, circumference≈502 */
      @keyframes splash-ring-draw {
        0%   { stroke-dashoffset: 502; opacity: 0; }
        8%   { opacity: 1; }
        100% { stroke-dashoffset: 0; opacity: 1; }
      }

      /* Ring fades on exit */
      @keyframes splash-ring-fade {
        0%   { stroke-dashoffset: 0;    opacity: 1; }
        100% { stroke-dashoffset: -502; opacity: 0; }
      }

      /* Central glow breathes — slow and ambient */
      @keyframes splash-center-glow {
        0%, 100% { opacity: 0.25; transform: scale(0.92); }
        50%       { opacity: 0.45; transform: scale(1.08); }
      }

      /* Each glyph floats on its own arc — unique durations applied inline */
      @keyframes glyph-float-a {
        0%, 100% { transform: translateY(0px) rotate(0deg);   opacity: 0.18; }
        33%       { transform: translateY(-14px) rotate(4deg);  opacity: 0.35; }
        66%       { transform: translateY(6px) rotate(-3deg);   opacity: 0.22; }
      }
      @keyframes glyph-float-b {
        0%, 100% { transform: translateY(0px) rotate(0deg);   opacity: 0.14; }
        40%       { transform: translateY(12px) rotate(-5deg);  opacity: 0.30; }
        75%       { transform: translateY(-8px) rotate(2deg);   opacity: 0.20; }
      }
      @keyframes glyph-float-c {
        0%, 100% { transform: translateY(0px) rotate(0deg);   opacity: 0.20; }
        50%       { transform: translateY(-10px) rotate(6deg);  opacity: 0.38; }
      }

      /* The horizontal rule expands from center outward */
      @keyframes splash-rule-expand {
        0%   { width: 0px;  opacity: 0; }
        100% { width: 48px; opacity: 1; }
      }

      /* Single letter pops in — applied with delay per letter */
      @keyframes splash-letter-in {
        0%   { opacity: 0; transform: translateY(12px); }
        100% { opacity: 1; transform: translateY(0px); }
      }

      /* Tagline fades in with a slight blur */
      @keyframes splash-tagline-in {
        0%   { opacity: 0; letter-spacing: 0.55em; filter: blur(4px); }
        100% { opacity: 1; letter-spacing: 0.35em; filter: blur(0px); }
      }

      /* Whole screen fades on exit */
      @keyframes splash-screen-out {
        0%   { opacity: 1; transform: scale(1); }
        100% { opacity: 0; transform: scale(1.04); }
      }

      /* --- Aurora breathe: used in AuthLayout only --- */
      @keyframes aurora-breathe-a {
        0%, 100% { transform: translate(0%, 0%)   scale(1);    opacity: 0.55; }
        33%       { transform: translate(8%, -12%)  scale(1.15); opacity: 0.80; }
        66%       { transform: translate(-6%, 8%)   scale(0.90); opacity: 0.45; }
      }
      @keyframes aurora-breathe-b {
        0%, 100% { transform: translate(0%, 0%)    scale(1);    opacity: 0.45; }
        33%       { transform: translate(-10%, 10%) scale(1.10); opacity: 0.70; }
        66%       { transform: translate(8%, -6%)   scale(0.95); opacity: 0.55; }
      }
      @keyframes aurora-breathe-c {
        0%, 100% { transform: translate(0%, 0%)  scale(1);    opacity: 0.35; }
        50%       { transform: translate(4%, 4%)  scale(1.20); opacity: 0.60; }
      }

      .aurora-a { animation: aurora-breathe-a 9s  ease-in-out infinite; }
      .aurora-b { animation: aurora-breathe-b 12s ease-in-out infinite; }
      .aurora-c { animation: aurora-breathe-c 7s  ease-in-out infinite; }

      /* Make sure ring renders on top of glow but under icon */
      .splash-ring { 
        transform-origin: center; 
        transform-box: fill-box;
      }
    `;
    document.head.appendChild(style);
    return () => {
      const el = document.getElementById('edumanage-splash-styles');
      if (el) el.remove();
    };
  }, []);

  return null;
};

const SplashScreen = ({ onFinish, isReady }) => {
  const [phase, setPhase] = useState('hidden');
  // phase: 'hidden' → 'reveal' → 'idle' → 'exit'

  const APP_NAME    = "EduManage";
  const TAGLINE     = "LEARNING  ·  EVOLVED";

  // ── DEPTH-LAYERED GLYPH SYSTEM ───────────────────────────────────────────
  // Three depth planes, each with different visual treatment:
  //
  //   FAR   (z = -3): tiny, very dim, no blur — recede into the background
  //   MID   (z = -2): medium, moderate opacity, slight blur — mid-plane
  //   NEAR  (z = -1): large, higher opacity, soft blur — feel close to camera
  //   CLOSE (z =  0): biggest, sharpest, most opaque — almost in foreground,
  //                   slight blur simulating camera DOF on nearest subjects
  //
  // Each glyph has: sym, top%, left%, animation variant, duration, delay,
  //                 fontSize, opacity (base), filter (blur), color opacity

  const GLYPHS = [
    // ── FAR PLANE: small, dim, sharp — recede into background ─────────────
    { sym: "∑",    top: "8%",   left: "72%",  anim: "glyph-float-a", dur: "8.0s",  delay: "0s",    size: "0.90rem", op: 0.20, blur: "0px",   weight: 300 },
    { sym: "θ",    top: "90%",  left: "22%",  anim: "glyph-float-b", dur: "9.2s",  delay: "1.3s",  size: "0.85rem", op: 0.17, blur: "0px",   weight: 300 },
    { sym: "λ",    top: "15%",  left: "38%",  anim: "glyph-float-c", dur: "10.1s", delay: "2.8s",  size: "0.80rem", op: 0.16, blur: "0px",   weight: 300 },
    { sym: "μ",    top: "82%",  left: "66%",  anim: "glyph-float-a", dur: "7.8s",  delay: "0.6s",  size: "0.88rem", op: 0.18, blur: "0px",   weight: 300 },
    { sym: "ω",    top: "55%",  left: "88%",  anim: "glyph-float-b", dur: "11.0s", delay: "3.5s",  size: "0.85rem", op: 0.16, blur: "0px",   weight: 300 },
    { sym: "ρ",    top: "33%",  left: "60%",  anim: "glyph-float-c", dur: "9.5s",  delay: "4.2s",  size: "0.82rem", op: 0.15, blur: "0px",   weight: 300 },
    { sym: "τ",    top: "68%",  left: "45%",  anim: "glyph-float-a", dur: "12.0s", delay: "1.8s",  size: "0.80rem", op: 0.15, blur: "0px",   weight: 300 },

    // ── MID PLANE: medium, visible, slight blur ────────────────────────────
    { sym: "π",    top: "14%",  left: "82%",  anim: "glyph-float-b", dur: "6.3s",  delay: "0.8s",  size: "1.25rem", op: 0.32, blur: "0.4px", weight: 300 },
    { sym: "∞",    top: "75%",  left: "12%",  anim: "glyph-float-c", dur: "7.2s",  delay: "1.4s",  size: "1.15rem", op: 0.28, blur: "0.4px", weight: 300 },
    { sym: "Δ",    top: "22%",  left: "8%",   anim: "glyph-float-a", dur: "5.8s",  delay: "2.0s",  size: "1.20rem", op: 0.30, blur: "0.4px", weight: 300 },
    { sym: "β",    top: "85%",  left: "78%",  anim: "glyph-float-b", dur: "8.4s",  delay: "0.3s",  size: "1.15rem", op: 0.26, blur: "0.4px", weight: 300 },
    { sym: "γ",    top: "48%",  left: "5%",   anim: "glyph-float-c", dur: "6.9s",  delay: "1.9s",  size: "1.20rem", op: 0.28, blur: "0.4px", weight: 300 },
    { sym: "φ",    top: "60%",  left: "72%",  anim: "glyph-float-a", dur: "7.5s",  delay: "2.6s",  size: "1.15rem", op: 0.26, blur: "0.4px", weight: 300 },
    { sym: "κ",    top: "38%",  left: "78%",  anim: "glyph-float-b", dur: "8.8s",  delay: "0.9s",  size: "1.10rem", op: 0.25, blur: "0.4px", weight: 300 },
    // Short equations — mid plane
    { sym: "x²",   top: "28%",  left: "52%",  anim: "glyph-float-a", dur: "8.5s",  delay: "1.5s",  size: "1.10rem", op: 0.26, blur: "0.4px", weight: 300 },
    { sym: "eⁱπ",  top: "65%",  left: "30%",  anim: "glyph-float-b", dur: "10.2s", delay: "4.5s",  size: "1.05rem", op: 0.24, blur: "0.4px", weight: 300 },
    { sym: "ψ",    top: "72%",  left: "55%",  anim: "glyph-float-c", dur: "9.1s",  delay: "3.8s",  size: "1.15rem", op: 0.27, blur: "0.4px", weight: 300 },

    // ── NEAR PLANE: large, higher opacity, noticeable soft blur ───────────
    { sym: "∫",    top: "28%",  left: "91%",  anim: "glyph-float-a", dur: "5.1s",  delay: "0.5s",  size: "1.80rem", op: 0.42, blur: "1.0px", weight: 300 },
    { sym: "α",    top: "62%",  left: "3%",   anim: "glyph-float-b", dur: "4.8s",  delay: "1.2s",  size: "1.65rem", op: 0.38, blur: "1.0px", weight: 300 },
    { sym: "∂",    top: "7%",   left: "18%",  anim: "glyph-float-c", dur: "5.6s",  delay: "2.4s",  size: "1.85rem", op: 0.44, blur: "0.8px", weight: 300 },
    { sym: "σ",    top: "88%",  left: "42%",  anim: "glyph-float-a", dur: "6.0s",  delay: "0.9s",  size: "1.55rem", op: 0.40, blur: "1.0px", weight: 300 },
    { sym: "Ω",    top: "42%",  left: "95%",  anim: "glyph-float-b", dur: "5.4s",  delay: "3.2s",  size: "1.70rem", op: 0.38, blur: "0.8px", weight: 300 },
    { sym: "ξ",    top: "18%",  left: "64%",  anim: "glyph-float-c", dur: "6.8s",  delay: "0.4s",  size: "1.60rem", op: 0.37, blur: "1.0px", weight: 300 },
    // Equations — near plane
    { sym: "f(x)", top: "52%",  left: "14%",  anim: "glyph-float-a", dur: "7.0s",  delay: "2.1s",  size: "1.45rem", op: 0.36, blur: "0.8px", weight: 300 },
    { sym: "∫dx",  top: "78%",  left: "32%",  anim: "glyph-float-b", dur: "6.5s",  delay: "1.0s",  size: "1.40rem", op: 0.34, blur: "1.0px", weight: 300 },
    { sym: "Σn²",  top: "35%",  left: "26%",  anim: "glyph-float-c", dur: "7.8s",  delay: "3.0s",  size: "1.35rem", op: 0.34, blur: "0.8px", weight: 300 },

    // ── CLOSE PLANE: biggest, camera-DOF blur — feel right in front ───────
    { sym: "∇",     top: "5%",   left: "5%",   anim: "glyph-float-b", dur: "4.2s",  delay: "0.2s",  size: "2.40rem", op: 0.54, blur: "1.8px", weight: 200 },
    { sym: "ε",     top: "78%",  left: "92%",  anim: "glyph-float-c", dur: "4.6s",  delay: "1.6s",  size: "2.20rem", op: 0.50, blur: "2.0px", weight: 200 },
    { sym: "∏",     top: "92%",  left: "7%",   anim: "glyph-float-a", dur: "3.9s",  delay: "3.1s",  size: "2.10rem", op: 0.52, blur: "1.6px", weight: 200 },
    { sym: "√",     top: "20%",  left: "94%",  anim: "glyph-float-b", dur: "4.4s",  delay: "2.5s",  size: "2.30rem", op: 0.48, blur: "1.8px", weight: 200 },
    { sym: "±",     top: "96%",  left: "58%",  anim: "glyph-float-c", dur: "5.0s",  delay: "0.7s",  size: "2.10rem", op: 0.46, blur: "2.0px", weight: 200 },
    // Equations — close plane, most prominent
    { sym: "E=mc²", top: "45%",  left: "88%",  anim: "glyph-float-a", dur: "5.5s",  delay: "1.4s",  size: "1.55rem", op: 0.44, blur: "1.4px", weight: 300 },
    { sym: "a²+b²", top: "95%",  left: "80%",  anim: "glyph-float-b", dur: "4.8s",  delay: "2.2s",  size: "1.50rem", op: 0.42, blur: "1.6px", weight: 300 },
  ];

  // Phase sequencing
  useEffect(() => {
    // Start reveal after a very brief paint delay
    const t1 = setTimeout(() => setPhase('reveal'), 100);
    return () => clearTimeout(t1);
  }, []);

  useEffect(() => {
    if (phase === 'reveal') {
      // Move to idle (letters done animating) after the ring + letters have drawn
      const t2 = setTimeout(() => setPhase('idle'), 2800);
      return () => clearTimeout(t2);
    }
  }, [phase]);

  useEffect(() => {
    if (isReady && (phase === 'idle' || phase === 'reveal')) {
      // Give the user a beat to see the full logo, then exit
      const waitTime = phase === 'idle' ? 500 : 1200;
      const exitTimer = setTimeout(() => {
        setPhase('exit');
        setTimeout(onFinish, 900);
      }, waitTime);
      return () => clearTimeout(exitTimer);
    }
  }, [isReady, phase, onFinish]);

  const isExiting   = phase === 'exit';
  const isRevealing = phase === 'reveal' || phase === 'idle';

  return (
    <>
      <SplashKeyframeInjector />

      <div
        style={{
          animation: isExiting ? 'splash-screen-out 0.9s ease-in-out forwards' : 'none',
          background: '#000000',  // True black (#000000) — not slate-950 (which has a slight blue tint)
        }}
        className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden"
      >
        {/* ── AMBIENT BACKGROUND GLOW ──────────────────────────────────────── */}
        {/* A single, large, very diffuse violet radial gradient centered behind
            the icon. Breathes slowly using the center-glow keyframe.
            Kept very low opacity so it reads as atmospheric, not garish. */}
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width:  '420px',
            height: '420px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(124,58,237,0.30) 0%, rgba(109,40,217,0.12) 45%, transparent 70%)',
            animation: 'splash-center-glow 4s ease-in-out infinite',
            pointerEvents: 'none',
          }}
        />

        {/* ── FLOATING EDUCATIONAL GLYPHS ──────────────────────────────────── */}
        {/* Mathematical symbols positioned around the viewport. They drift
            subtly with unique float paths and very low opacity — present but
            not distracting. They fade in only after reveal phase starts. */}
        {GLYPHS.map((g, i) => (
          <div
            key={i}
            style={{
              position:   'absolute',
              top:        g.top,
              left:       g.left,
              fontSize:   g.size,
              color:      `rgba(167, 139, 250, ${g.op})`,
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontStyle:  'italic',
              fontWeight: g.weight,
              filter:     g.blur !== '0px' ? `blur(${g.blur})` : 'none',
              animation:  `${g.anim} ${g.dur} ${g.delay} ease-in-out infinite`,
              opacity:    isRevealing ? 1 : 0,
              transition: 'opacity 1.2s ease',
              pointerEvents: 'none',
              userSelect: 'none',
              willChange: 'transform, opacity',
            }}
          >
            {g.sym}
          </div>
        ))}

        {/* ── CENTRAL COMPOSITION ──────────────────────────────────────────── */}
        {/* The ring, icon, and accent dot are all in one SVG + overlay stack.
            Ring is a full 200×200 SVG to give the stroke room to breathe.
            Icon overlays exactly on top, centred via absolute + translate. */}
        <div
          style={{
            position: 'relative',
            width:    '200px',
            height:   '200px',
            display:  'flex',
            alignItems:     'center',
            justifyContent: 'center',
            marginBottom:   '32px',
            flexShrink: 0,
          }}
        >
          {/* SVG ring — 200×200 canvas, circle centred at (100,100) r=80
              Using SVG transform="rotate(-90 100 100)" — this rotates around
              the exact SVG centre, far more reliable than CSS transformBox. */}
          <svg
            viewBox="0 0 200 200"
            width="200"
            height="200"
            style={{ position: 'absolute', top: 0, left: 0 }}
            aria-hidden="true"
          >
            {/* Track ring — always visible, very faint */}
            <circle
              cx="100" cy="100" r="80"
              fill="none"
              stroke="rgba(124,58,237,0.12)"
              strokeWidth="1.5"
            />

            {/* Animated drawing ring — rotated around SVG centre via SVG attr */}
            <circle
              cx="100" cy="100" r="80"
              fill="none"
              stroke="rgba(139,92,246,0.80)"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeDasharray="502"   /* 2π×80 ≈ 502.65 */
              transform="rotate(-90 100 100)"  /* start at 12 o'clock */
              style={{
                strokeDashoffset: isRevealing ? '0' : '502',
                animation: isRevealing
                  ? 'splash-ring-draw 2.2s cubic-bezier(0.4,0,0.2,1) forwards'
                  : 'none',
              }}
            />

            {/* Accent dot — sits at 12 o'clock on the ring (100, 20) */}
            <circle
              cx="100" cy="20"
              r="3.5"
              fill="rgba(196,181,253,0.95)"
              style={{
                opacity:    isRevealing ? 1 : 0,
                transition: 'opacity 0.5s ease 0.4s',
              }}
            />

            {/* Secondary tiny dot at 3 o'clock (180, 100) — adds polish */}
            <circle
              cx="180" cy="100"
              r="2"
              fill="rgba(139,92,246,0.50)"
              style={{
                opacity:    isRevealing ? 1 : 0,
                transition: 'opacity 0.5s ease 0.8s',
              }}
            />
          </svg>

          {/* Icon container — absolutely centred over the SVG ring */}
          <div
            style={{
              position: 'absolute',
              top:  '50%',
              left: '50%',
              display: 'flex',
              alignItems:     'center',
              justifyContent: 'center',
              width:  '80px',
              height: '80px',
              borderRadius: '22px',
              background:   'rgba(255,255,255,0.04)',
              border:       '1px solid rgba(139,92,246,0.22)',
              backdropFilter: 'blur(6px)',
              opacity:    isRevealing ? 1 : 0,
              transform:  isRevealing
                ? 'translate(-50%, -50%) scale(1)'
                : 'translate(-50%, -50%) scale(0.82)',
              transition: 'opacity 0.8s ease 0.5s, transform 0.8s cubic-bezier(0.34,1.56,0.64,1) 0.5s',
            }}
          >
            <BookOpen
              size={36}
              style={{ color: 'rgba(216,180,254,1)' }}
            />
          </div>
        </div>

        {/* ── APP NAME — staggered letter reveal ───────────────────────────── */}
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: '0.5px',
            marginBottom: '10px',
            overflow: 'hidden',
          }}
        >
          {APP_NAME.split('').map((letter, i) => (
            <span
              key={i}
              style={{
                display:    'inline-block',
                fontSize:   '2rem',
                fontWeight: 700,
                color:      'rgba(255,255,255,0.95)',
                letterSpacing: '-0.01em',
                fontFamily: 'system-ui, -apple-system, sans-serif',
                animation:  isRevealing
                  ? `splash-letter-in 0.5s cubic-bezier(0.34,1.56,0.64,1) ${0.5 + i * 0.06}s both`
                  : 'none',
                opacity: isRevealing ? undefined : 0,
              }}
            >
              {letter}
            </span>
          ))}
        </div>

        {/* ── TAGLINE — fades in last ───────────────────────────────────────── */}
        <div
          style={{
            fontSize:    '0.6rem',
            fontWeight:  600,
            color:       'rgba(139,92,246,0.7)',  /* violet-500 at 70% — subtle */
            letterSpacing: '0.35em',
            textTransform: 'uppercase',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            animation: isRevealing
              ? 'splash-tagline-in 1.0s ease 1.4s both'
              : 'none',
            opacity: isRevealing ? undefined : 0,
          }}
        >
          {TAGLINE}
        </div>

        {/* ── THIN PROGRESS LINE ───────────────────────────────────────────── */}
        {/* A very thin rule that expands from center outward while loading.
            Disappears once idle. Gives visual cue that something is happening. */}
        <div
          style={{
            position:   'absolute',
            bottom:     '52px',
            left:       '50%',
            transform:  'translateX(-50%)',
            height:     '1px',
            background: 'linear-gradient(90deg, transparent, rgba(139,92,246,0.5), transparent)',
            animation: isRevealing
              ? 'splash-rule-expand 2.0s cubic-bezier(0.4,0,0.2,1) 0.8s both'
              : 'none',
            opacity: isRevealing ? undefined : 0,
          }}
        />
      </div>
    </>
  );
};

// --- ONBOARDING CAROUSEL ---
// =============================================================================
// DESIGN: "The Scholar's Journey" — Three immersive cinematic slides
//
// Architecture:
//   OnboardingKeyframes — injects all onboarding-specific CSS animations once.
//   Each slide has its own <SlideScene_N> sub-component with unique animated SVG
//   scene: orbiting nodes, morphing rings, flowing paths.
//
// Transition model (blur-dissolve):
//   - Outgoing content: scale(0.88) + blur(12px) + opacity(0) over 380ms
//   - Incoming content: scale(1.08)→1 + blur(12px)→0 + opacity(0)→1 over 460ms
//   - Background gradient morphs independently (slower, 600ms)
//   - "Skip" uses the same dissolve but into full white/black flash then exits
//
// Slide themes:
//   0 — "Elevate Learning"   → violet   — orbiting study particles around book
//   1 — "Connect & Grow"     → purple   — neural-web of connections
//   2 — "Track Every Step"   → teal     — progress arc + milestone nodes
// =============================================================================

const OnboardingKeyframes = () => {
  useEffect(() => {
    const id = 'edumanage-onboard-styles';
    if (document.getElementById(id)) return;
    const s = document.createElement('style');
    s.id = id;
    s.textContent = `
      /* ── SLIDE 0: orbital particles ── */
      @keyframes ob-orbit-cw {
        from { transform: rotate(0deg)   translateX(var(--r)) rotate(0deg); }
        to   { transform: rotate(360deg) translateX(var(--r)) rotate(-360deg); }
      }
      @keyframes ob-orbit-ccw {
        from { transform: rotate(0deg)    translateX(var(--r)) rotate(0deg); }
        to   { transform: rotate(-360deg) translateX(var(--r)) rotate(360deg); }
      }
      @keyframes ob-pulse-ring {
        0%,100% { r: 88;  opacity: 0.18; }
        50%     { r: 100; opacity: 0.08; }
      }
      @keyframes ob-pulse-ring2 {
        0%,100% { r: 58;  opacity: 0.22; }
        50%     { r: 68;  opacity: 0.10; }
      }
      @keyframes ob-icon-float {
        0%,100% { transform: translateY(0px) rotate(-3deg);  }
        50%     { transform: translateY(-10px) rotate(3deg); }
      }
      @keyframes ob-glow-breathe {
        0%,100% { opacity: 0.35; transform: scale(0.95); }
        50%     { opacity: 0.65; transform: scale(1.10); }
      }

      /* ── SLIDE 1: neural web nodes ── */
      @keyframes ob-node-drift-a {
        0%,100% { transform: translate(0px,  0px);  opacity: 0.7; }
        33%     { transform: translate(8px, -10px); opacity: 1.0; }
        66%     { transform: translate(-6px, 5px);  opacity: 0.6; }
      }
      @keyframes ob-node-drift-b {
        0%,100% { transform: translate(0px,   0px); opacity: 0.6; }
        40%     { transform: translate(-9px,  8px); opacity: 0.9; }
        75%     { transform: translate(7px,  -5px); opacity: 0.7; }
      }
      @keyframes ob-node-drift-c {
        0%,100% { transform: translate(0px, 0px);  opacity: 0.5; }
        50%     { transform: translate(5px, 10px); opacity: 0.8; }
      }
      @keyframes ob-line-pulse {
        0%,100% { stroke-opacity: 0.15; }
        50%     { stroke-opacity: 0.45; }
      }
      @keyframes ob-center-node-pop {
        0%,100% { r: 22; }
        50%     { r: 26; }
      }

      /* ── SLIDE 2: progress arc ── */
      @keyframes ob-arc-draw {
        from { stroke-dashoffset: 440; }
        to   { stroke-dashoffset: 50;  }
      }
      @keyframes ob-arc-shimmer {
        0%,100% { stroke-opacity: 0.8; filter: brightness(1);   }
        50%     { stroke-opacity: 1.0; filter: brightness(1.25); }
      }
      @keyframes ob-milestone-pop {
        0%,100% { r: 7; opacity: 0.7; }
        50%     { r: 9; opacity: 1.0; }
      }
      @keyframes ob-bar-grow {
        from { height: 0; y: 160; }
        to   { height: var(--bh); y: var(--by); }
      }
      @keyframes ob-trend-dash {
        0%,100% { stroke-dashoffset: 10; }
        50%     { stroke-dashoffset: 0;  }
      }

      /* ── TRANSITIONS ── */
      @keyframes ob-content-out {
        0%   { opacity: 1; transform: scale(1)    translateY(0);   filter: blur(0px);   }
        100% { opacity: 0; transform: scale(0.88) translateY(8px); filter: blur(14px);  }
      }
      @keyframes ob-content-in {
        0%   { opacity: 0; transform: scale(1.08) translateY(-8px); filter: blur(14px); }
        100% { opacity: 1; transform: scale(1)    translateY(0);    filter: blur(0px);  }
      }
      @keyframes ob-skip-flash {
        0%   { opacity: 0; }
        40%  { opacity: 1; }
        100% { opacity: 0; }
      }
      @keyframes ob-exit-out {
        0%   { opacity: 1; transform: scale(1);    filter: blur(0px);  }
        100% { opacity: 0; transform: scale(1.06); filter: blur(20px); }
      }

      /* ── DOT INDICATOR ── */
      @keyframes ob-dot-expand {
        from { width: 8px;  background: rgba(255,255,255,0.35); }
        to   { width: 28px; background: rgba(255,255,255,0.95); }
      }

      /* ── FLOATING AMBIENT PARTICLES ── */
      @keyframes ob-particle-a {
        0%,100% { transform: translate(0,0) scale(1); opacity: 0.5; }
        50%     { transform: translate(15px,-20px) scale(1.3); opacity: 0.9; }
      }
      @keyframes ob-particle-b {
        0%,100% { transform: translate(0,0) scale(1); opacity: 0.4; }
        33%     { transform: translate(-12px,15px) scale(0.7); opacity: 0.7; }
        66%     { transform: translate(10px,-8px)  scale(1.2); opacity: 0.5; }
      }
      @keyframes ob-particle-c {
        0%,100% { transform: translate(0,0)  scale(1); opacity: 0.3; }
        50%     { transform: translate(-8px,-18px) scale(1.4); opacity: 0.6; }
      }

      .ob-content-exit  { animation: ob-content-out 380ms cubic-bezier(0.4,0,0.6,1) forwards; }
      .ob-content-enter { animation: ob-content-in  460ms cubic-bezier(0.2,0,0.2,1) forwards; }
      .ob-exit-screen   { animation: ob-exit-out    600ms cubic-bezier(0.4,0,1,1)   forwards; }
    `;
    document.head.appendChild(s);
  }, []);
  return null;
};

/* ── Slide 0 Scene: Orbiting knowledge particles around a book ──────────── */
const SlideScene0 = ({ active }) => (
  <div className="relative w-64 h-64 flex items-center justify-center" style={{ willChange: 'transform' }}>
    {/* Ambient glow */}
    <div style={{
      position: 'absolute', width: '200px', height: '200px', borderRadius: '50%',
      background: 'radial-gradient(circle, rgba(139,92,246,0.55) 0%, transparent 70%)',
      animation: 'ob-glow-breathe 3s ease-in-out infinite',
    }} />

    {/* SVG orbital rings + particles */}
    <svg width="260" height="260" viewBox="0 0 260 260" style={{ position: 'absolute', top: 0, left: 0 }}>
      {/* Outer ring — pulsing */}
      <circle cx="130" cy="130" r="88" fill="none" stroke="rgba(167,139,250,0.22)" strokeWidth="1"
        style={{ animation: 'ob-pulse-ring 4s ease-in-out infinite' }} />
      {/* Inner ring */}
      <circle cx="130" cy="130" r="58" fill="none" stroke="rgba(196,181,253,0.28)" strokeWidth="0.8"
        style={{ animation: 'ob-pulse-ring2 3.2s ease-in-out infinite' }} />
      {/* Dashed middle ring */}
      <circle cx="130" cy="130" r="73" fill="none" stroke="rgba(167,139,250,0.15)"
        strokeWidth="1" strokeDasharray="4 8" />
    </svg>

    {/* Orbiting particles — outer orbit */}
    {[
      { angle: 0,   color: '#a78bfa', size: 10, r: '88px', dur: '6s',  delay: '0s',   sym: '∑' },
      { angle: 120, color: '#818cf8', size: 9,  r: '88px', dur: '6s',  delay: '-2s',  sym: 'π' },
      { angle: 240, color: '#c084fc', size: 8,  r: '88px', dur: '6s',  delay: '-4s',  sym: '∞' },
    ].map((p, i) => (
      <div key={i} style={{
        position: 'absolute', top: '50%', left: '50%', marginTop: '-5px', marginLeft: '-5px',
        '--r': p.r,
        animation: `ob-orbit-cw ${p.dur} linear infinite ${p.delay}`,
        transform: `rotate(${p.angle}deg) translateX(${p.r}) rotate(-${p.angle}deg)`,
        transformOrigin: '0 0',
      }}>
        <div style={{
          width: p.size, height: p.size, borderRadius: '50%',
          background: p.color, boxShadow: `0 0 8px ${p.color}`,
        }} />
      </div>
    ))}

    {/* Inner orbit — counter-clockwise */}
    {[
      { angle: 60,  color: '#f0abfc', size: 7, r: '58px', dur: '4.5s', delay: '0s',    sym: 'α' },
      { angle: 180, color: '#a5f3fc', size: 7, r: '58px', dur: '4.5s', delay: '-1.5s', sym: 'β' },
      { angle: 300, color: '#a78bfa', size: 6, r: '58px', dur: '4.5s', delay: '-3s',   sym: 'γ' },
    ].map((p, i) => (
      <div key={'i'+i} style={{
        position: 'absolute', top: '50%', left: '50%', marginTop: '-3.5px', marginLeft: '-3.5px',
        '--r': p.r,
        animation: `ob-orbit-ccw ${p.dur} linear infinite ${p.delay}`,
      }}>
        <div style={{
          width: p.size, height: p.size, borderRadius: '50%',
          background: p.color, boxShadow: `0 0 6px ${p.color}88`,
        }} />
      </div>
    ))}

    {/* Central icon container */}
    <div style={{
      position: 'relative', zIndex: 10,
      width: '88px', height: '88px', borderRadius: '28px',
      background: 'linear-gradient(135deg, rgba(139,92,246,0.25) 0%, rgba(109,40,217,0.35) 100%)',
      backdropFilter: 'blur(12px)',
      border: '1px solid rgba(167,139,250,0.40)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      boxShadow: '0 8px 32px rgba(139,92,246,0.35), inset 0 1px 0 rgba(255,255,255,0.15)',
      animation: 'ob-icon-float 4s ease-in-out infinite',
    }}>
      <BookOpen size={40} style={{ color: '#c4b5fd' }} />
    </div>

    {/* Ambient sparkle particles */}
    {[
      { top:'12%', left:'15%', size:4, delay:'0s',   dur:'3.1s', anim:'ob-particle-a', color:'#a78bfa' },
      { top:'80%', left:'78%', size:3, delay:'1.2s',  dur:'4.0s', anim:'ob-particle-b', color:'#818cf8' },
      { top:'18%', left:'80%', size:5, delay:'0.6s',  dur:'3.6s', anim:'ob-particle-c', color:'#c084fc' },
      { top:'75%', left:'12%', size:3, delay:'1.8s',  dur:'3.8s', anim:'ob-particle-a', color:'#a5f3fc' },
    ].map((p, i) => (
      <div key={'sp'+i} style={{
        position: 'absolute', top: p.top, left: p.left,
        width: p.size, height: p.size, borderRadius: '50%',
        background: p.color, boxShadow: `0 0 ${p.size*2}px ${p.color}`,
        animation: `${p.anim} ${p.dur} ease-in-out infinite ${p.delay}`,
      }} />
    ))}
  </div>
);

/* ── Slide 1 Scene: Neural web — nodes connecting people ───────────────── */
const SlideScene1 = ({ active }) => {
  const nodes = [
    { cx: 130, cy: 130, r: 24, main: true,  anim: '', label: 'YOU' },
    { cx: 65,  cy: 80,  r: 12, anim: 'ob-node-drift-a 4.2s ease-in-out infinite 0s',   color: '#c084fc' },
    { cx: 195, cy: 90,  r: 10, anim: 'ob-node-drift-b 3.8s ease-in-out infinite -1s',  color: '#a78bfa' },
    { cx: 50,  cy: 165, r: 9,  anim: 'ob-node-drift-c 4.5s ease-in-out infinite -0.5s',color: '#818cf8' },
    { cx: 200, cy: 170, r: 11, anim: 'ob-node-drift-a 3.5s ease-in-out infinite -1.8s',color: '#f0abfc' },
    { cx: 130, cy: 55,  r: 8,  anim: 'ob-node-drift-b 4.0s ease-in-out infinite -2.2s',color: '#a5f3fc' },
    { cx: 130, cy: 210, r: 10, anim: 'ob-node-drift-c 3.6s ease-in-out infinite -0.8s',color: '#c4b5fd' },
    { cx: 80,  cy: 190, r: 7,  anim: 'ob-node-drift-a 5.0s ease-in-out infinite -3s',  color: '#d8b4fe' },
  ];
  const lines = [
    [0,1],[0,2],[0,3],[0,4],[0,5],[0,6],[0,7],[1,2],[1,5],[2,4],[3,7],[4,6],
  ];

  return (
    <div className="relative w-64 h-64 flex items-center justify-center">
      {/* Ambient glow */}
      <div style={{
        position: 'absolute', width: '180px', height: '180px', borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(168,85,247,0.50) 0%, transparent 70%)',
        animation: 'ob-glow-breathe 3.5s ease-in-out infinite',
      }} />

      <svg width="260" height="260" viewBox="0 0 260 260" style={{ position: 'absolute', top: 0, left: 0 }}>
        {/* Connection lines */}
        {lines.map(([a,b], i) => (
          <line key={i}
            x1={nodes[a].cx} y1={nodes[a].cy}
            x2={nodes[b].cx} y2={nodes[b].cy}
            stroke="rgba(196,181,253,0.5)" strokeWidth="0.8"
            style={{ animation: `ob-line-pulse ${2.8 + i*0.3}s ease-in-out infinite ${(i*0.4)%2}s` }}
          />
        ))}

        {/* Satellite nodes */}
        {nodes.slice(1).map((n, i) => (
          <g key={i} style={{ animation: n.anim, transformOrigin: `${n.cx}px ${n.cy}px` }}>
            <circle cx={n.cx} cy={n.cy} r={n.r + 5} fill="none"
              stroke={n.color} strokeWidth="0.6" opacity="0.25" />
            <circle cx={n.cx} cy={n.cy} r={n.r}
              fill={`${n.color}33`} stroke={n.color} strokeWidth="1.2" />
            <circle cx={n.cx} cy={n.cy} r={n.r - 3}
              fill={n.color} opacity="0.65" />
          </g>
        ))}

        {/* Central pulsing node */}
        <circle cx="130" cy="130" style={{ animation: 'ob-center-node-pop 2.5s ease-in-out infinite' }}
          r="22" fill="rgba(168,85,247,0.18)" stroke="rgba(196,181,253,0.6)" strokeWidth="1.5" />
        <circle cx="130" cy="130" r="18"
          fill="rgba(168,85,247,0.30)" stroke="rgba(216,180,254,0.8)" strokeWidth="1" />
        <circle cx="130" cy="130" r="13"
          fill="rgba(168,85,247,0.55)" />
      </svg>

      {/* Center icon overlay */}
      <div style={{
        position: 'absolute', zIndex: 10,
        width: '46px', height: '46px', borderRadius: '50%',
        background: 'rgba(168,85,247,0.22)', backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        border: '1px solid rgba(216,180,254,0.5)',
      }}>
        <Users size={22} style={{ color: '#e9d5ff' }} />
      </div>

      {/* Floating icons near satellites */}
      {[
        { top: '15%', left: '14%', icon: GraduationCap, color: '#c084fc', delay: '0s' },
        { top: '18%', left: '68%', icon: BookOpen,      color: '#a78bfa', delay: '0.6s' },
        { top: '70%', left: '70%', icon: Star,          color: '#f0abfc', delay: '1.2s' },
      ].map((f, i) => {
        const Icon = f.icon;
        return (
          <div key={i} style={{
            position: 'absolute', top: f.top, left: f.left,
            animation: `ob-particle-${['a','b','c'][i]} 3.5s ease-in-out infinite ${f.delay}`,
          }}>
            <Icon size={16} style={{ color: f.color, filter: `drop-shadow(0 0 6px ${f.color})` }} />
          </div>
        );
      })}
    </div>
  );
};

/* ── Slide 2 Scene: Progress arc + milestone nodes + mini bar chart ────── */
const SlideScene2 = ({ active }) => {
  // Arc: cx=130,cy=130, r=70, from 150° to 390° (240° arc = 2/3 circle)
  // Circumference of full circle r=70: 2π*70 ≈ 440
  // 240° fraction: 440 * (240/360) ≈ 293 — we draw 293 of 440
  const bars = [
    { x: 62, h: 35, by: 125, color: '#5eead4', delay: '0.1s' },
    { x: 82, h: 52, by: 108, color: '#2dd4bf', delay: '0.25s' },
    { x: 102,h: 44, by: 116, color: '#34d399', delay: '0.4s' },
    { x: 122,h: 68, by: 92,  color: '#14b8a6', delay: '0.55s' },
    { x: 142,h: 56, by: 104, color: '#2dd4bf', delay: '0.7s' },
    { x: 162,h: 80, by: 80,  color: '#0d9488', delay: '0.85s' },
    { x: 182,h: 72, by: 88,  color: '#14b8a6', delay: '1.0s' },
  ];

  const milestones = [
    { angle: 150, label: 'Start', offset: { x: -28, y: 8 } },
    { angle: 210, label: 'Week 1', offset: { x: -40, y: 4 } },
    { angle: 270, label: 'Mid',    offset: { x: -8, y: 22 } },
    { angle: 330, label: 'Final',  offset: { x: 14, y: 4 } },
    { angle: 30,  label: 'Done!',  offset: { x: 14, y: 8 } },
  ];

  const cx = 130, cy = 115, r = 72;
  const toRad = d => d * Math.PI / 180;
  const pt = angle => ({
    x: cx + r * Math.cos(toRad(angle)),
    y: cy + r * Math.sin(toRad(angle)),
  });

  return (
    <div className="relative w-64 h-64 flex items-center justify-center">
      {/* Ambient glow */}
      <div style={{
        position: 'absolute', width: '170px', height: '170px', borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(20,184,166,0.50) 0%, transparent 70%)',
        animation: 'ob-glow-breathe 3.2s ease-in-out infinite',
      }} />

      <svg width="260" height="240" viewBox="0 0 260 240" style={{ position: 'absolute', top: 0, left: 0 }}>
        {/* Arc track (background) */}
        <path
          d={`M ${pt(150).x} ${pt(150).y} A ${r} ${r} 0 1 1 ${pt(30).x} ${pt(30).y}`}
          fill="none" stroke="rgba(45,212,191,0.15)" strokeWidth="6"
          strokeLinecap="round"
        />
        {/* Arc progress — animated draw */}
        <path
          d={`M ${pt(150).x} ${pt(150).y} A ${r} ${r} 0 1 1 ${pt(30).x} ${pt(30).y}`}
          fill="none"
          stroke="url(#tealGrad)" strokeWidth="6" strokeLinecap="round"
          strokeDasharray="440" strokeDashoffset="50"
          style={{ animation: 'ob-arc-draw 2.2s cubic-bezier(0.2,0,0.2,1) forwards, ob-arc-shimmer 2.8s ease-in-out infinite 2.2s' }}
        />
        <defs>
          <linearGradient id="tealGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%"   stopColor="#5eead4" />
            <stop offset="50%"  stopColor="#14b8a6" />
            <stop offset="100%" stopColor="#0d9488" />
          </linearGradient>
        </defs>

        {/* Milestone dots */}
        {milestones.map((m, i) => {
          const p = pt(m.angle);
          return (
            <g key={i}>
              <circle cx={p.x} cy={p.y} r="5" fill="rgba(20,184,166,0.25)"
                stroke="rgba(45,212,191,0.5)" strokeWidth="0.8"
                style={{ animation: `ob-milestone-pop ${2.5 + i*0.3}s ease-in-out infinite ${i*0.4}s` }}
              />
              <circle cx={p.x} cy={p.y} r="3.5" fill="#2dd4bf" />
            </g>
          );
        })}

        {/* Mini bar chart at bottom */}
        {bars.map((b, i) => (
          <g key={i}>
            <rect x={b.x} y={b.by} width="14" height={b.h} rx="4"
              fill={`${b.color}22`} />
            <rect x={b.x} y={b.by} width="14" rx="4"
              fill={`${b.color}99`}
              style={{
                '--bh': `${b.h}px`, '--by': `${b.by}px`,
                animation: `ob-bar-grow 1s cubic-bezier(0.34,1.56,0.64,1) forwards ${b.delay}`,
                height: b.h, y: b.by,
              }}
            />
          </g>
        ))}

        {/* Trend line over bars */}
        <polyline
          points="69,138 89,121 109,129 129,105 149,117 169,93 189,101"
          fill="none" stroke="rgba(45,212,191,0.8)" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round"
          strokeDasharray="6 3"
          style={{ animation: 'ob-trend-dash 1.8s linear infinite' }}
        />

        {/* Center label */}
        <text x="130" y="110" textAnchor="middle" fill="#5eead4"
          fontSize="11" fontWeight="600" fontFamily="system-ui" opacity="0.9">
          Progress
        </text>
        <text x="130" y="125" textAnchor="middle" fill="rgba(45,212,191,0.95)"
          fontSize="22" fontWeight="800" fontFamily="system-ui">
          94%
        </text>
      </svg>

      {/* Floating icons */}
      {[
        { top: '12%', left: '12%', icon: TrendingUp, color: '#2dd4bf', anim: 'ob-particle-a', delay: '0s' },
        { top: '12%', left: '72%', icon: CheckCircle2, color: '#5eead4', anim: 'ob-particle-b', delay: '0.8s' },
        { top: '75%', left: '74%', icon: Star,       color: '#14b8a6', anim: 'ob-particle-c', delay: '1.5s' },
      ].map((f, i) => {
        const Icon = f.icon;
        return (
          <div key={i} style={{
            position: 'absolute', top: f.top, left: f.left,
            animation: `${f.anim} 3.8s ease-in-out infinite ${f.delay}`,
          }}>
            <Icon size={18} style={{ color: f.color, filter: `drop-shadow(0 0 8px ${f.color})` }} />
          </div>
        );
      })}
    </div>
  );
};

/* ── Main OnboardingScreen ─────────────────────────────────────────────── */
const OnboardingScreen = ({ onComplete }) => {
  const [slide, setSlide]       = useState(0);
  const [phase, setPhase]       = useState('entering'); // 'entering' | 'idle' | 'exiting'
  const [screenPhase, setScreenPhase] = useState('in'); // 'in' | 'out'
  const [mounted, setMounted]   = useState(false);

  const SLIDES = [
    {
      id: 0,
      headline: 'Elevate Your Learning',
      sub:      'A structured, intuitive platform built for academic excellence — where every student finds clarity and every tutor finds purpose.',
      accent:   { from: '#4c1d95', via: '#5b21b6', to: '#1e1b4b' },
      pill:     'rgba(139,92,246,0.18)',
      pillBorder:'rgba(167,139,250,0.30)',
      pillText: '#c4b5fd',
      btnBg:    'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
      btnShadow:'rgba(124,58,237,0.45)',
      Scene:    SlideScene0,
    },
    {
      id: 1,
      headline: 'Connect & Grow Together',
      sub:      'Find your perfect tutor. Build real connections. Communicate in real-time, bridge gaps, and grow together — seamlessly.',
      accent:   { from: '#581c87', via: '#7e22ce', to: '#1e1b4b' },
      pill:     'rgba(168,85,247,0.18)',
      pillBorder:'rgba(216,180,254,0.30)',
      pillText: '#e9d5ff',
      btnBg:    'linear-gradient(135deg, #9333ea 0%, #7e22ce 100%)',
      btnShadow:'rgba(147,51,234,0.45)',
      Scene:    SlideScene1,
    },
    {
      id: 2,
      headline: 'Track Every Milestone',
      sub:      'Log sessions, monitor progress, manage schedules — all in one dashboard. Every step forward is recorded, celebrated, and built upon.',
      accent:   { from: '#134e4a', via: '#0f766e', to: '#042f2e' },
      pill:     'rgba(20,184,166,0.18)',
      pillBorder:'rgba(94,234,212,0.30)',
      pillText: '#99f6e4',
      btnBg:    'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
      btnShadow:'rgba(13,148,136,0.45)',
      Scene:    SlideScene2,
    },
  ];

  const current = SLIDES[slide];
  const isLast  = slide === SLIDES.length - 1;

  // Mount entrance
  useEffect(() => {
    const t = setTimeout(() => { setMounted(true); setPhase('idle'); }, 80);
    return () => clearTimeout(t);
  }, []);

  // Transition to next slide
  const goTo = (next) => {
    if (phase !== 'idle') return;
    setPhase('exiting');
    setTimeout(() => {
      setSlide(next);
      setPhase('entering');
      setTimeout(() => setPhase('idle'), 460);
    }, 380);
  };

  const handleNext = () => {
    if (phase !== 'idle') return;
    if (isLast) handleFinish();
    else goTo(slide + 1);
  };

  const handleSkip = () => {
    if (phase !== 'idle') return;
    setPhase('exiting');
    setScreenPhase('out');
    setTimeout(onComplete, 580);
  };

  const handleFinish = () => {
    setPhase('exiting');
    setScreenPhase('out');
    setTimeout(onComplete, 580);
  };

  // Compute animation class for content
  const contentClass = phase === 'exiting' ? 'ob-content-exit'
    : phase === 'entering'                  ? 'ob-content-enter'
    : '';

  const Scene = current.Scene;

  return (
    <>
      <OnboardingKeyframes />
      <div
        style={{
          position: 'fixed', inset: 0, zIndex: 50,
          background: `radial-gradient(ellipse at 30% 20%, ${current.accent.from} 0%, ${current.accent.via} 40%, ${current.accent.to} 100%)`,
          display: 'flex', flexDirection: 'column',
          opacity: mounted ? 1 : 0,
          transform: mounted ? 'scale(1)' : 'scale(0.97)',
          animation: screenPhase === 'out' ? 'ob-exit-screen 580ms cubic-bezier(0.4,0,1,1) forwards' : 'none',
          transition: screenPhase === 'out' ? 'none' : 'opacity 400ms ease, transform 400ms ease, background 600ms cubic-bezier(0.4,0,0.2,1)',
        }}
      >
        {/* ── Ambient noise texture overlay */}
        <div style={{
          position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none',
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.04'/%3E%3C/svg%3E")`,
        }} />

        {/* ── Top bar: dots + skip */}
        <div style={{
          position: 'relative', zIndex: 10,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '52px 28px 0',
        }}>
          {/* Pill indicators */}
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            {SLIDES.map((_, i) => (
              <button
                key={i}
                onClick={() => { if (i !== slide && phase === 'idle') goTo(i); }}
                style={{
                  height: '4px', borderRadius: '2px',
                  width: i === slide ? '28px' : '8px',
                  background: i === slide ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.28)',
                  transition: 'all 400ms cubic-bezier(0.34,1.56,0.64,1)',
                  cursor: i !== slide ? 'pointer' : 'default',
                  border: 'none', padding: 0,
                }}
              />
            ))}
          </div>

          <button
            onClick={handleSkip}
            style={{
              background: 'rgba(255,255,255,0.10)',
              border: '1px solid rgba(255,255,255,0.18)',
              color: 'rgba(255,255,255,0.75)',
              borderRadius: '20px', padding: '6px 16px',
              fontSize: '12px', fontWeight: 600,
              cursor: 'pointer', backdropFilter: 'blur(8px)',
              transition: 'all 200ms ease',
              letterSpacing: '0.02em',
            }}
          >
            Skip
          </button>
        </div>

        {/* ── Scene illustration */}
        <div
          className={contentClass}
          style={{
            flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
            position: 'relative', zIndex: 5,
            padding: '24px 24px 0',
          }}
        >
          {/* Frosted backdrop disc behind scene */}
          <div style={{
            position: 'absolute',
            width: '280px', height: '280px', borderRadius: '50%',
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.08)',
            backdropFilter: 'blur(2px)',
          }} />
          <Scene active={phase === 'idle'} />
        </div>

        {/* ── Text content + CTA */}
        <div
          className={contentClass}
          style={{
            position: 'relative', zIndex: 10,
            padding: '24px 32px 48px',
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            gap: '16px',
          }}
          key={`text-${slide}`}
        >
          {/* Slide label pill */}
          <div style={{
            background: current.pill,
            border: `1px solid ${current.pillBorder}`,
            color: current.pillText,
            borderRadius: '20px', padding: '5px 14px',
            fontSize: '10px', fontWeight: 700,
            letterSpacing: '0.12em', textTransform: 'uppercase',
            backdropFilter: 'blur(8px)',
          }}>
            {['Learning Platform', 'Your Network', 'Your Progress'][slide]}
          </div>

          {/* Headline */}
          <h1 style={{
            color: '#ffffff',
            fontSize: 'clamp(1.5rem, 5vw, 2rem)',
            fontWeight: 800,
            lineHeight: 1.2,
            letterSpacing: '-0.02em',
            margin: 0,
            textAlign: 'center',
            textShadow: '0 2px 20px rgba(0,0,0,0.3)',
          }}>
            {current.headline}
          </h1>

          {/* Body */}
          <p style={{
            color: 'rgba(255,255,255,0.70)',
            fontSize: '0.875rem',
            lineHeight: 1.65,
            margin: 0,
            textAlign: 'center',
            maxWidth: '320px',
          }}>
            {current.sub}
          </p>

          {/* CTA button */}
          <button
            onClick={handleNext}
            disabled={phase !== 'idle'}
            style={{
              marginTop: '8px',
              width: '100%', maxWidth: '320px',
              padding: '16px 24px',
              background: current.btnBg,
              boxShadow: `0 8px 32px ${current.btnShadow}, inset 0 1px 0 rgba(255,255,255,0.18)`,
              border: 'none',
              borderRadius: '16px',
              color: '#ffffff',
              fontSize: '0.9375rem',
              fontWeight: 700,
              cursor: phase === 'idle' ? 'pointer' : 'default',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
              transition: 'transform 150ms ease, box-shadow 150ms ease',
              letterSpacing: '0.01em',
            }}
            onMouseDown={e => e.currentTarget.style.transform = 'scale(0.97)'}
            onMouseUp={e => e.currentTarget.style.transform = 'scale(1)'}
            onTouchStart={e => e.currentTarget.style.transform = 'scale(0.97)'}
            onTouchEnd={e => e.currentTarget.style.transform = 'scale(1)'}
          >
            {isLast ? (
              <>Get Started <ArrowRight size={18} /></>
            ) : (
              <>Continue <ChevronRight size={18} /></>
            )}
          </button>

          {/* Dot nav below button */}
          <div style={{ display: 'flex', gap: '8px', paddingTop: '4px' }}>
            {SLIDES.map((_, i) => (
              <div key={i} style={{
                width: i === slide ? '22px' : '6px',
                height: '6px',
                borderRadius: '3px',
                background: i === slide ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.25)',
                transition: 'all 350ms cubic-bezier(0.34,1.56,0.64,1)',
              }} />
            ))}
          </div>
        </div>
      </div>
    </>
  );
};


// --- FOLLOWUP SECTION ---

const FollowupSection = ({ currentUser, db }) => {
  const [topic, setTopic] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [msg, setMsg] = useState('');

  const myStudents = db?.users?.filter(u => u.role === 'student' && u.assignedTutorId === currentUser?.id) || [];

  const logs = db?.followups?.filter(log => {
    if (currentUser?.role === 'admin') return true;
    if (currentUser?.role === 'tutor') return log.tutorId === currentUser?.id;
    if (currentUser?.role === 'student') return log.studentId === currentUser?.id;
    return false;
  }).sort((a, b) => new Date(b.date) - new Date(a.date)) || [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!topic || !selectedStudentId) return;

    const student = db?.users?.find(u => u.id === parseInt(selectedStudentId));

    await addDoc(getColRef('followups'), {
      date,
      topic,
      studentId: student?.id,
      studentName: student?.name || 'Unknown',
      tutorId: currentUser?.id,
      tutorName: currentUser?.name || 'Unknown',
      timestamp: Date.now()
    });

    setTopic('');
    setMsg('Topic logged successfully!');
    setTimeout(() => setMsg(''), 3000);
  };

  return (
    <FadeSlideTransition>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold text-slate-800 edu-text-primary flex items-center gap-2 transition-colors duration-300">
            <ClipboardList size={28} className="text-violet-600 dark:text-violet-400"/>
            Daily Academic Follow-up
          </h2>
        </div>

        {currentUser?.role === 'tutor' && (
          <div className="bg-white edu-card-bg p-6 rounded-[1.5rem] shadow-sm border border-slate-100 edu-border-sm transition-colors duration-300">
            <h3 className="text-lg font-semibold mb-4 text-slate-800 edu-text-primary">Log Taught Topic</h3>
            {msg && <div className="mb-4 p-3 bg-teal-50 edu-chip-teal text-teal-700 dark:text-teal-400 text-sm rounded-xl font-medium flex items-center gap-2 transition-colors duration-300"><CheckCircle2 size={16}/> {msg}</div>}
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <div>
                <label className="block text-sm font-semibold text-slate-700 edu-text-secondary mb-1.5 transition-colors duration-300">Date</label>
                <input type="date" className="w-full p-3 bg-slate-50 edu-input-bg border border-slate-200 edu-border rounded-xl text-sm focus:ring-2 focus:ring-violet-500 outline-none transition-all duration-300" value={date} onChange={e => setDate(e.target.value)} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 edu-text-secondary mb-1.5 transition-colors duration-300">Student</label>
                <select className="w-full p-3 bg-slate-50 edu-input-bg border border-slate-200 edu-border rounded-xl text-sm focus:ring-2 focus:ring-violet-500 outline-none transition-all duration-300" value={selectedStudentId} onChange={e => setSelectedStudentId(e.target.value)}>
                  <option value="">Select Student</option>
                  {myStudents.map(s => <option key={s.id} value={s.id}>{s?.name}</option>)}
                </select>
              </div>
              <div className="md:col-span-1">
                <label className="block text-sm font-semibold text-slate-700 edu-text-secondary mb-1.5 transition-colors duration-300">Topic / Chapter</label>
                <input type="text" className="w-full p-3 bg-slate-50 edu-input-bg border border-slate-200 edu-border rounded-xl text-sm placeholder:text-slate-400 focus:ring-2 focus:ring-violet-500 outline-none transition-all duration-300" placeholder="e.g. Algebra Ex 1.2" value={topic} onChange={e => setTopic(e.target.value)} />
              </div>
              <button type="submit" className="bg-violet-600 text-white p-3 rounded-xl font-bold hover:bg-violet-700 active:scale-95 transition-all duration-300 ease-in-out shadow-md hover:shadow-lg shadow-violet-500/20">
                Add Log
              </button>
            </form>
          </div>
        )}

        <div className="space-y-4">
          <h3 className="font-bold text-slate-800 edu-text-primary transition-colors duration-300 px-1">
            {currentUser?.role === 'admin' ? 'All Teaching Logs' : 'Topic History'}
          </h3>
          
          {logs.length === 0 ? (
            <div className="p-12 text-center text-slate-500 edu-text-muted bg-white edu-card-bg rounded-[1.5rem] border border-slate-100 edu-border-sm font-medium transition-colors duration-300">No follow-up records found.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {logs.map(log => (
                <div key={log.firestoreId} className="bg-white edu-card-bg p-5 rounded-[1.5rem] border border-slate-100 edu-border-sm shadow-sm transition-all hover:shadow-md flex flex-col justify-between">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-2 text-violet-600 dark:text-violet-400 bg-violet-50 edu-chip-violet px-3 py-1.5 rounded-lg text-xs font-bold transition-colors duration-300">
                      <Calendar size={14}/> {log?.date}
                    </div>
                  </div>
                  <div className="space-y-3 mb-4">
                    <div className="flex items-center space-x-3">
                      <div className="h-8 w-8 bg-slate-100 edu-elevated-bg rounded-lg flex items-center justify-center text-slate-600 edu-text-secondary font-bold text-xs">S</div>
                      <div className="flex-1 overflow-hidden">
                        <p className="text-[10px] font-bold text-slate-400 edu-text-faint uppercase">Student</p>
                        <p className="text-sm font-bold text-slate-800 edu-text-primary truncate">{log?.studentName}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      <div className="h-8 w-8 bg-slate-100 edu-elevated-bg rounded-lg flex items-center justify-center text-slate-600 edu-text-secondary font-bold text-xs">T</div>
                      <div className="flex-1 overflow-hidden">
                        <p className="text-[10px] font-bold text-slate-400 edu-text-faint uppercase">Tutor</p>
                        <p className="text-sm font-bold text-slate-800 edu-text-primary truncate">{log?.tutorName}</p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-slate-50/50 edu-elevated-bg p-3 rounded-xl border border-slate-100 edu-border-sm">
                    <p className="text-[10px] font-bold text-slate-400 edu-text-faint uppercase mb-1">Topic Taught</p>
                    <p className="text-xs font-semibold text-slate-700 edu-text-secondary leading-relaxed">{log?.topic}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </FadeSlideTransition>
  );
};

// --- MODALS ---

const MessageModal = ({ isOpen, onClose, currentUser, targetUser, db, onSendPush }) => {
  const [newMessage, setNewMessage] = useState('');
  const messagesEndRef   = useRef(null);   // anchor div at the bottom of the list
  const scrollContainerRef = useRef(null); // the overflow-y-auto div
  const lastMsgCountRef  = useRef(0);      // track count so we only scroll on NEW messages

  // Stable sorted conversation — useMemo prevents recompute on unrelated renders
  const conversation = React.useMemo(() => {
    if (!db?.messages || !currentUser?.id || !targetUser?.id) return [];
    return db.messages
      .filter(m =>
        (m.fromId === currentUser.id && m.toId === targetUser.id) ||
        (m.fromId === targetUser.id  && m.toId === currentUser.id)
      )
      .slice() // never mutate the source array
      .sort((a, b) => {
        // Primary: Firestore server timestamp (most reliable)
        const aTs = a.serverTs?.toMillis?.() ?? a.timestamp ?? 0;
        const bTs = b.serverTs?.toMillis?.() ?? b.timestamp ?? 0;
        if (aTs !== bTs) return aTs - bTs;
        // Secondary: firestoreId as tiebreaker (lexicographic = chronological for auto-IDs)
        return (a.firestoreId || '').localeCompare(b.firestoreId || '');
      });
  }, [db?.messages, currentUser?.id, targetUser?.id]);

  // The ID of the newest message — used to decide which bubble gets the enter animation
  const newestMsgId = conversation.length > 0
    ? conversation[conversation.length - 1].firestoreId
    : null;

  // Auto-scroll to bottom when modal opens or a new message arrives
  useEffect(() => {
    if (!isOpen) return;
    const newCount = conversation.length;
    // Scroll on open (count was 0) OR when count increases (new message)
    if (newCount !== lastMsgCountRef.current) {
      lastMsgCountRef.current = newCount;
      // requestAnimationFrame ensures DOM has painted before we scroll
      requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: newCount === 1 ? 'auto' : 'smooth' });
      });
    }
  }, [isOpen, conversation.length]);

  // Also scroll immediately when modal first opens (regardless of count)
  useEffect(() => {
    if (!isOpen) return;
    lastMsgCountRef.current = 0; // reset so the above effect fires
  }, [isOpen]);

  const handleSend = async (e) => {
    e.preventDefault();
    const text = newMessage.trim();
    if (!text) return;
    setNewMessage(''); // clear input immediately for snappy UX

    await addDoc(getColRef('messages'), {
      fromId:    currentUser?.id,
      toId:      targetUser?.id,
      text,
      date:      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      timestamp: Date.now(),
      serverTs:  serverTimestamp(), // Firestore server timestamp — used for reliable ordering
    });

    // Trigger background push to recipient via OneSignal (works even when their app is closed)
    if (onSendPush && targetUser?.id) {
      const senderName = currentUser?.name || 'Someone';
      const role = currentUser?.role ? ` (${currentUser.role})` : '';
      const preview = text.length > 80 ? text.slice(0, 80) + '…' : text;
      onSendPush(targetUser.id, `💬 ${senderName}${role}`, preview);
    }
  };

  if (!isOpen || !targetUser) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white edu-card-bg rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden flex flex-col h-[500px] border border-slate-100 edu-border-sm animate-in zoom-in-95 duration-300 ease-out">

        {/* Header */}
        <div className="p-5 border-b border-slate-100 edu-border-sm flex justify-between items-center bg-slate-50/50 edu-elevated-bg transition-colors duration-300">
          <div className="flex items-center space-x-3">
            <div className="h-12 w-12 rounded-xl bg-violet-100 edu-chip-violet text-violet-600 flex items-center justify-center font-bold text-lg shadow-sm">
              {targetUser?.name?.charAt(0) || 'U'}
            </div>
            <div>
              <h3 className="font-bold text-slate-800 edu-text-primary text-sm">{targetUser?.name || 'Unknown'}</h3>
              <p className="text-xs font-medium text-slate-500 edu-text-muted capitalize">{targetUser?.role || 'User'}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 edu-text-faint p-2 hover:bg-slate-100 edu-hover rounded-full transition-all active:scale-95">
            <X size={20}/>
          </button>
        </div>

        {/* Message list */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto p-5 bg-slate-50/50 edu-elevated-bg transition-colors duration-300"
          style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
        >
          {conversation.length === 0 ? (
            <div className="text-center text-slate-400 edu-text-faint text-sm mt-10 font-medium">
              No messages yet. Say hello!
            </div>
          ) : (
            conversation.map((msg) => {
              const isMe      = msg.fromId === currentUser?.id;
              const isNewest  = msg.firestoreId === newestMsgId;
              // Only the brand-new bubble slides in — all older ones are already rendered still
              const animClass = isNewest ? 'animate-in slide-in-from-bottom-2 duration-300 ease-out' : '';
              return (
                <div
                  key={msg.firestoreId}
                  className={`flex ${isMe ? 'justify-end' : 'justify-start'} ${animClass}`}
                  style={{ flexShrink: 0 }}   // prevent bubbles from squishing on Android keyboard open
                >
                  <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm transition-colors duration-300 ${
                    isMe
                      ? 'bg-violet-600 text-white rounded-br-none'
                      : 'bg-white edu-card-bg border border-slate-200 edu-border text-slate-700 edu-text-secondary rounded-bl-none'
                  }`}>
                    <p style={{ wordBreak: 'break-word' }}>{msg.text}</p>
                    <p className={`text-[10px] font-medium mt-1 text-right ${isMe ? 'text-violet-200' : 'text-slate-400'}`}>
                      {msg.date}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          {/* Invisible anchor — scrolled into view when new messages arrive */}
          <div ref={messagesEndRef} style={{ height: 1, flexShrink: 0 }} />
        </div>

        {/* Input bar */}
        <form onSubmit={handleSend} className="p-4 border-t border-slate-100 edu-border-sm bg-white edu-card-bg transition-colors duration-300">
          <div className="flex space-x-2">
            <input
              type="text"
              className="flex-1 bg-slate-50 edu-input-bg border border-slate-200 edu-border rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none transition-all duration-300"
              placeholder="Type a message..."
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
            />
            <button
              type="submit"
              className="bg-violet-600 text-white p-3 rounded-xl hover:bg-violet-700 active:scale-95 transition-all shadow-md"
            >
              <Send size={18} />
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};

const ScheduleModal = ({ isOpen, onClose, user, isEditable }) => {
  const [scheduleText, setScheduleText] = useState('');

  useEffect(() => {
    if (user) setScheduleText(user.schedule || '');
  }, [user]);

  const handleSave = async () => {
    if (!user) return;
    try {
      await updateDoc(doc(getColRef('users'), user.firestoreId), {
        schedule: scheduleText
      });
      onClose();
    } catch (e) {
      console.error("Error updating schedule: ", e);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all duration-500 ease-out">
      <div className="bg-white edu-card-bg rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 edu-border-sm animate-in zoom-in-95 duration-300 ease-out">
        <div className="p-5 border-b border-slate-100 edu-border-sm flex justify-between items-center bg-slate-50/50 edu-elevated-bg transition-colors duration-300">
          <h3 className="font-bold text-slate-800 edu-text-primary flex items-center gap-2 transition-colors duration-300">
            <Calendar size={18} className="text-violet-600 dark:text-violet-400"/> 
            {isEditable ? 'Manage Schedule' : (user && user?.name ? `${user.name}'s Schedule` : 'Schedule')}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 edu-text-faint p-2 hover:bg-slate-100 edu-hover rounded-full transition-all duration-300 ease-in-out active:scale-95"><X size={20}/></button>
        </div>
        
        <div className="p-6">
          {isEditable ? (
            <>
              <label className="block text-sm font-semibold text-slate-700 edu-text-secondary mb-2 transition-colors duration-300">Set your weekly availability</label>
              <textarea 
                className="w-full p-4 bg-slate-50/50 edu-elevated-bg border border-slate-200 edu-border text-slate-800 edu-text-primary rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 min-h-[150px] transition-all duration-300 ease-in-out"
                placeholder="e.g.&#10;Monday: 4 PM - 6 PM&#10;Wednesday: 5 PM - 7 PM&#10;Friday: 2 PM - 4 PM"
                value={scheduleText}
                onChange={(e) => setScheduleText(e.target.value)}
              ></textarea>
              <button 
                onClick={handleSave}
                className="w-full mt-4 bg-violet-600 text-white py-3.5 rounded-xl font-bold hover:bg-violet-700 active:scale-95 transition-all duration-300 ease-in-out shadow-md shadow-violet-500/20"
              >
                Save Schedule
              </button>
            </>
          ) : (
            <div className="bg-slate-50/50 edu-elevated-bg p-5 rounded-xl border border-slate-100 edu-border-sm min-h-[120px] whitespace-pre-wrap text-sm font-medium text-slate-600 edu-text-secondary transition-colors duration-300 shadow-inner">
              {user?.schedule || "No schedule details available at the moment."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// --- AUTH COMPONENTS ---

const AuthLayout = ({ children, title, subtitle, icon: Icon, colorClass, onBack, isRevealed = true }) => {
  const [isMounted, setIsMounted] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    if (isRevealed) {
      const t = setTimeout(() => setIsMounted(true), 50);
      return () => clearTimeout(t);
    }
  }, [isRevealed]);

  const handleBack = (e) => {
    e.preventDefault();
    setIsExiting(true);
    setTimeout(onBack, 700);
  };

  return (
    // edu-page-bg provides dark background via ThemeStyleInjector
    // bg-slate-50 edu-page-bg provides the light-mode background
    // The inline style has been REMOVED — it was overriding dark:bg-* with higher specificity
    <div className={`min-h-screen flex flex-col items-center justify-center p-4 bg-slate-50 edu-page-bg overflow-y-auto transition-all duration-1000 ease-in-out transform
      ${isExiting ? 'opacity-0 -translate-x-16 scale-95' : isMounted ? 'opacity-100 translate-x-0 scale-100' : 'opacity-0 translate-x-12 scale-105'}`}
    >
      {/* ── DARK MODE PURE BLACK OVERRIDE ─────────────────────────────────── */}
      {/* We target the dark class on <html> using a style tag injected once.
          This gives us true #000 in dark mode without a Tailwind purge issue.
          The keyframes for aurora are already injected by SplashKeyframeInjector
          (which fires on app mount and persists). If it hasn't run yet (e.g.
          user came from a cold start directly to login), we inject a minimal
          fallback here scoped to just the aurora classes. */}
      <style>{`
        html.dark .auth-bg-root { background-color: #000000 !important; }
        /* Fallback: ensure aurora keyframes exist if splash was skipped */
        @keyframes aurora-breathe-a {
          0%, 100% { transform: translate(0%, 0%)   scale(1);    opacity: 0.55; }
          33%       { transform: translate(8%, -12%)  scale(1.15); opacity: 0.80; }
          66%       { transform: translate(-6%, 8%)   scale(0.90); opacity: 0.45; }
        }
        @keyframes aurora-breathe-b {
          0%, 100% { transform: translate(0%, 0%)    scale(1);    opacity: 0.45; }
          33%       { transform: translate(-10%, 10%) scale(1.10); opacity: 0.70; }
          66%       { transform: translate(8%, -6%)   scale(0.95); opacity: 0.55; }
        }
        @keyframes aurora-breathe-c {
          0%, 100% { transform: translate(0%, 0%)  scale(1);    opacity: 0.35; }
          50%       { transform: translate(4%, 4%)  scale(1.20); opacity: 0.60; }
        }
        .aurora-a { animation: aurora-breathe-a 9s  ease-in-out infinite; }
        .aurora-b { animation: aurora-breathe-b 12s ease-in-out infinite; }
        .aurora-c { animation: aurora-breathe-c 7s  ease-in-out infinite; }
        html:not(.dark) .aurora-orb-light { display: block; }
        html.dark       .aurora-orb-light { display: none; }
        html:not(.dark) .aurora-orb-dark  { display: none; }
        html.dark       .aurora-orb-dark  { display: block; }
      `}</style>

      {/* ── AURORA BREATHING LIGHTS ───────────────────────────────────────── */}
      {/* Three overlapping orbs — one PRIMARY violet, one indigo accent, one faint teal.
          Light mode: soft pastels (low saturation, low opacity).
          Dark  mode: vivid glowing orbs on true black for maximum visual impact.
          Animations run on the compositor thread (transform + opacity only)
          so they are safe even on low-end Android devices. */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden edu-page-bg" aria-hidden="true">

        {/* ─── LIGHT MODE AURORA ─────────────────────────────────────────── */}
        <div className="aurora-orb-light">
          {/* Orb 1 — large violet blob, top-right corner */}
          <div className="aurora-a" style={{
            position: 'absolute', top: '-15%', right: '-10%',
            width: '480px', height: '480px', borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(167,139,250,0.30) 0%, rgba(124,58,237,0.12) 50%, transparent 75%)',
            filter: 'blur(48px)',
          }}/>
          {/* Orb 2 — medium indigo blob, bottom-left corner */}
          <div className="aurora-b" style={{
            position: 'absolute', bottom: '-12%', left: '-8%',
            width: '400px', height: '400px', borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(99,102,241,0.22) 0%, rgba(79,70,229,0.08) 50%, transparent 75%)',
            filter: 'blur(48px)',
          }}/>
          {/* Orb 3 — small teal accent, center-right — SECONDARY color echo */}
          <div className="aurora-c" style={{
            position: 'absolute', top: '40%', right: '5%',
            width: '220px', height: '220px', borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(45,212,191,0.15) 0%, transparent 70%)',
            filter: 'blur(36px)',
          }}/>
        </div>

        {/* ─── DARK MODE AURORA (true black canvas → vivid glowing orbs) ─── */}
        <div className="aurora-orb-dark">
          {/* Orb 1 — strong violet, top-right — PRIMARY brand glow */}
          <div className="aurora-a" style={{
            position: 'absolute', top: '-18%', right: '-12%',
            width: '520px', height: '520px', borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(124,58,237,0.45) 0%, rgba(91,33,182,0.20) 45%, transparent 72%)',
            filter: 'blur(60px)',
          }}/>
          {/* Orb 2 — indigo, bottom-left — depth layer */}
          <div className="aurora-b" style={{
            position: 'absolute', bottom: '-15%', left: '-10%',
            width: '440px', height: '440px', borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(79,70,229,0.40) 0%, rgba(55,48,163,0.15) 45%, transparent 72%)',
            filter: 'blur(60px)',
          }}/>
          {/* Orb 3 — teal accent, mid-screen — SECONDARY color adds warmth */}
          <div className="aurora-c" style={{
            position: 'absolute', top: '35%', right: '3%',
            width: '260px', height: '260px', borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(20,184,166,0.25) 0%, transparent 70%)',
            filter: 'blur(40px)',
          }}/>
          {/* Orb 4 — very faint violet centre-glow so form card feels lit */}
          <div className="aurora-c" style={{
            position: 'absolute', top: '50%', left: '50%',
            transform: 'translate(-50%, -50%)',
            width: '320px', height: '320px', borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(139,92,246,0.12) 0%, transparent 70%)',
            filter: 'blur(40px)',
            animationDelay: '3s',
          }}/>
        </div>
      </div>

      {/* ── FORM CARD ────────────────────────────────────────────────────── */}
      <div className="w-full max-w-md my-8 relative z-10">
        <button onClick={handleBack} className="mb-6 flex items-center text-slate-400 edu-text-faint hover:text-slate-600 dark:hover:text-slate-300 edu-text-faint transition-all duration-300 ease-in-out text-sm font-semibold group">
          <ArrowLeft size={16} className="mr-2 group-hover:-translate-x-1 transition-transform" />
          Back to Selection
        </button>
        {/* Card — white / near-black with a violet-tinted shadow on light mode,
            subtle border on dark to sit on the true black background */}
        <div className="bg-white edu-card-bg p-8 rounded-3xl shadow-xl shadow-violet-100/60 dark:shadow-2xl w-full border border-slate-100 edu-border-sm transition-colors duration-300">
          <div className="text-center mb-8">
            <div className={`h-16 w-16 ${colorClass} rounded-2xl mx-auto mb-4 flex items-center justify-center shadow-md transition-transform duration-300 hover:scale-105`}>
              <Icon className="text-white" size={32} />
            </div>
            <h1 className="text-2xl font-bold text-slate-800 edu-text-primary transition-colors duration-300 capitalize">{title}</h1>
            <p className="text-slate-500 mt-2 text-sm font-medium transition-colors duration-300">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
};

const RoleSelectionScreen = ({ onSelectRole, isRevealed = true }) => {
  const [tapCount, setTapCount] = useState(0);
  const [isMounted, setIsMounted] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const holdTimerRef = useRef(null);
  const resetTapTimerRef = useRef(null);

  useEffect(() => {
    if (isRevealed) {
      const t = setTimeout(() => setIsMounted(true), 50);
      return () => clearTimeout(t);
    }
  }, [isRevealed]);

  const triggerRole = (role) => {
    setIsExiting(true);
    setTimeout(() => onSelectRole(role), 700);
  };

  const handleStart = () => {
    if (tapCount >= 2) {
      if (resetTapTimerRef.current) clearTimeout(resetTapTimerRef.current); 
      holdTimerRef.current = setTimeout(() => {
        triggerRole('admin');
        setTapCount(0);
      }, 6000); 
    }
  };

  const handleEnd = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setTapCount(prev => prev + 1);
    if (resetTapTimerRef.current) clearTimeout(resetTapTimerRef.current);
    resetTapTimerRef.current = setTimeout(() => {
      setTapCount(0);
    }, 1000); 
  };

  return (
    <div className={`min-h-screen h-screen overflow-hidden flex flex-col items-center justify-center p-4 bg-slate-50 edu-page-bg transition-all duration-700 ease-in-out transform
      ${isExiting ? 'opacity-0 -translate-x-16 scale-95' : isMounted ? 'opacity-100 translate-x-0 scale-100' : 'opacity-0 translate-x-12 scale-105'}`}
    >
      {/* ── DARK/LIGHT BACKGROUND & AURORA ───────────────────────────────── */}
      <style>{`
        html.dark  .role-screen-root { background-color: #000000 !important; }
        html:not(.dark) .role-screen-root { background-color: #f8fafc; }
        html:not(.dark) .role-aurora-light { display: block; }
        html.dark       .role-aurora-light { display: none; }
        html:not(.dark) .role-aurora-dark  { display: none; }
        html.dark       .role-aurora-dark  { display: block; }
      `}</style>

      {/* Fixed-position aurora layer — compositor-only animations, low-end safe */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden edu-page-bg" aria-hidden="true">

        {/* Light mode: soft pastel blobs */}
        <div className="role-aurora-light">
          <div className="aurora-a" style={{
            position:'absolute', top:'-15%', right:'-10%',
            width:'500px', height:'500px', borderRadius:'50%',
            background:'radial-gradient(circle, rgba(167,139,250,0.28) 0%, rgba(124,58,237,0.10) 50%, transparent 75%)',
            filter:'blur(52px)',
          }}/>
          <div className="aurora-b" style={{
            position:'absolute', bottom:'-12%', left:'-8%',
            width:'420px', height:'420px', borderRadius:'50%',
            background:'radial-gradient(circle, rgba(99,102,241,0.20) 0%, rgba(79,70,229,0.07) 50%, transparent 75%)',
            filter:'blur(52px)',
          }}/>
          <div className="aurora-c" style={{
            position:'absolute', top:'38%', right:'4%',
            width:'240px', height:'240px', borderRadius:'50%',
            background:'radial-gradient(circle, rgba(45,212,191,0.14) 0%, transparent 70%)',
            filter:'blur(36px)',
          }}/>
        </div>

        {/* Dark mode: vivid violet/indigo on pure black */}
        <div className="role-aurora-dark">
          <div className="aurora-a" style={{
            position:'absolute', top:'-18%', right:'-12%',
            width:'560px', height:'560px', borderRadius:'50%',
            background:'radial-gradient(circle, rgba(124,58,237,0.48) 0%, rgba(91,33,182,0.22) 45%, transparent 72%)',
            filter:'blur(64px)',
          }}/>
          <div className="aurora-b" style={{
            position:'absolute', bottom:'-15%', left:'-10%',
            width:'460px', height:'460px', borderRadius:'50%',
            background:'radial-gradient(circle, rgba(79,70,229,0.42) 0%, rgba(55,48,163,0.16) 45%, transparent 72%)',
            filter:'blur(64px)',
          }}/>
          <div className="aurora-c" style={{
            position:'absolute', top:'32%', right:'2%',
            width:'280px', height:'280px', borderRadius:'50%',
            background:'radial-gradient(circle, rgba(20,184,166,0.28) 0%, transparent 70%)',
            filter:'blur(44px)',
          }}/>
          {/* Centre glow so the logo icon reads as lit */}
          <div className="aurora-c" style={{
            position:'absolute', top:'50%', left:'50%',
            transform:'translate(-50%,-50%)',
            width:'360px', height:'360px', borderRadius:'50%',
            background:'radial-gradient(circle, rgba(139,92,246,0.14) 0%, transparent 70%)',
            filter:'blur(48px)',
            animationDelay:'4s',
          }}/>
        </div>
      </div>

      <div className="max-w-4xl w-full relative z-10">
        <div className="text-center mb-12">
          <div
            onMouseDown={handleStart}
            onMouseUp={handleEnd}
            onMouseLeave={handleEnd}
            onTouchStart={handleStart}
            onTouchEnd={handleEnd}
            className="inline-block outline-none select-none cursor-default"
          >
            {/* Logo icon — PRIMARY violet-600, glows on dark */}
            <div className="h-20 w-20 bg-violet-600 rounded-3xl mx-auto mb-6 flex items-center justify-center shadow-lg shadow-violet-500/30 dark:shadow-violet-500/40">
              <BookOpen className="text-white" size={40} />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-slate-800 edu-text-primary dark:text-white mb-3 select-none transition-colors duration-300">
              Welcome to EduManage
            </h1>
          </div>
          <p className="text-slate-500 dark:text-white/50 text-lg font-medium transition-colors duration-300">
            Please select your portal to continue
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto">
          {/* Student card — frosted on dark, white on light */}
          <button
            onClick={() => triggerRole('student')}
            className="bg-white edu-card-bg backdrop-blur-sm p-8 rounded-[2rem] shadow-sm hover:shadow-lg dark:shadow-none border border-slate-200 edu-border hover:border-violet-500 dark:hover:border-violet-500/60 transition-all duration-300 ease-in-out hover:-translate-y-1 group text-left relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-violet-50/0 group-hover:from-violet-50/80 dark:group-hover:from-violet-600/[0.07] to-transparent transition-all duration-500 pointer-events-none rounded-[2rem]" />
            <div className="bg-violet-50 w-16 h-16 rounded-2xl flex items-center justify-center mb-6 group-hover:bg-violet-600 transition-colors duration-300 relative z-10">
              <GraduationCap size={32} className="text-violet-600 dark:text-violet-400 group-hover:text-white transition-colors duration-300" />
            </div>
            <h2 className="text-xl font-bold text-slate-800 edu-text-primary dark:text-white mb-2 relative z-10">Student Portal</h2>
            <p className="text-slate-500 dark:text-white/50 text-sm font-medium relative z-10">
              Access learning materials, find tutors, and track your academic progress.
            </p>
          </button>

          {/* Tutor card — ROLE ACCENT purple */}
          <button
            onClick={() => triggerRole('tutor')}
            className="bg-white edu-card-bg backdrop-blur-sm p-8 rounded-[2rem] shadow-sm hover:shadow-lg dark:shadow-none border border-slate-200 edu-border hover:border-purple-500 dark:hover:border-purple-500/60 transition-all duration-300 ease-in-out hover:-translate-y-1 group text-left relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-purple-50/0 group-hover:from-purple-50/80 dark:group-hover:from-purple-600/[0.07] to-transparent transition-all duration-500 pointer-events-none rounded-[2rem]" />
            <div className="bg-purple-50 w-16 h-16 rounded-2xl flex items-center justify-center mb-6 group-hover:bg-purple-600 transition-colors duration-300 relative z-10">
              <Briefcase size={32} className="text-purple-600 dark:text-purple-400 group-hover:text-white transition-colors duration-300" />
            </div>
            <h2 className="text-xl font-bold text-slate-800 edu-text-primary dark:text-white mb-2 relative z-10">Tutor Portal</h2>
            <p className="text-slate-500 dark:text-white/50 text-sm font-medium relative z-10">
              Manage your profile, view assigned students, and organize your schedule.
            </p>
          </button>
        </div>
      </div>
    </div>
  );
};

const LoginScreen = ({ role, onLogin, onSwitchToSignup, onBack, isRevealed = true }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStep, setResetStep] = useState(1); 
  const [resetMsg, setResetMsg] = useState('');

  const theme = role === 'admin' ? { icon: Shield, color: 'bg-slate-800', btn: 'bg-slate-800 hover:bg-slate-900 dark:hover:bg-zinc-700' } : role === 'student' ? { icon: GraduationCap, color: 'bg-violet-600 shadow-violet-200 dark:shadow-none', btn: 'bg-violet-600 hover:bg-violet-700' } : { icon: Briefcase, color: 'bg-purple-600 shadow-purple-200 dark:shadow-none', btn: 'bg-purple-600 hover:bg-purple-700' };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email || !password) { setError('Please fill in all fields'); return; }
    const success = onLogin(email, password, role);
    if (!success) setError(`Invalid ${role} credentials`);
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    if (resetStep === 1) {
      const usersRef = getColRef('users');
      const q = query(usersRef, where("email", "==", resetEmail), where("role", "==", role));
      const querySnapshot = await getDocs(q);
      if (!querySnapshot.empty) { setResetStep(2); setError(''); } else { setError('Email not found.'); }
    } else {
      const usersRef = getColRef('users');
      const q = query(usersRef, where("email", "==", resetEmail), where("role", "==", role));
      const querySnapshot = await getDocs(q);
      if (!querySnapshot.empty) {
        const userDoc = querySnapshot.docs[0];
        await updateDoc(doc(usersRef, userDoc.id), { password: newPassword });
        setResetMsg('Password updated successfully! You can now login.');
        setTimeout(() => { setIsForgotMode(false); setResetStep(1); setResetMsg(''); setResetEmail(''); setNewPassword(''); }, 2000);
      }
    }
  };

  if (isForgotMode) {
    return (
      <AuthLayout key="forgot-view" title="Reset Password" subtitle="Enter your details to reset" icon={KeyRound} colorClass={theme.color} onBack={() => setIsForgotMode(false)} isRevealed={isRevealed}>
        <form onSubmit={handleForgotSubmit}>
          {error && <div className="mb-4 p-4 bg-red-50 edu-chip-red text-red-600 dark:text-red-400 text-xs rounded-xl font-bold animate-in fade-in duration-300">{error}</div>}
          {resetMsg && <div className="mb-4 p-4 bg-teal-50 edu-chip-teal text-teal-600 dark:text-teal-400 text-xs rounded-xl font-bold animate-in fade-in duration-300">{resetMsg}</div>}
          {resetStep === 1 ? (<><InputField label="Email Address" icon={Mail} placeholder="name@example.com" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)}/><button type="submit" className={`w-full ${theme.btn} text-white py-3.5 rounded-xl font-bold active:scale-[0.98] transition-all duration-300 shadow-md flex items-center justify-center space-x-2 mt-6`}><span>Verify Email</span><ArrowRight size={18} /></button></>) : (<><InputField label="New Password" icon={Lock} type="password" placeholder="Create new password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}/><button type="submit" className={`w-full ${theme.btn} text-white py-3.5 rounded-xl font-bold active:scale-[0.98] transition-all duration-300 shadow-md flex items-center justify-center space-x-2 mt-6`}><span>Update Password</span><Save size={18} /></button></>)}
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout key="login-view" title={`${role} Login`} subtitle="Sign in to access your dashboard" icon={theme.icon} colorClass={theme.color} onBack={onBack} isRevealed={isRevealed}>
      <form onSubmit={handleSubmit}>
        {error && <div className="mb-4 p-4 bg-red-50 edu-chip-red text-red-600 dark:text-red-400 text-xs rounded-xl font-bold text-center animate-in fade-in duration-300">{error}</div>}
        <InputField label="Email Address" icon={Mail} placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)}/>
        <InputField label="Password" icon={Lock} type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)}/>
        <div className="flex justify-end mb-6"><button type="button" onClick={() => setIsForgotMode(true)} className="text-xs font-bold text-violet-600 dark:text-violet-400 hover:underline transition-colors">Forgot Password?</button></div>
        <button type="submit" className={`w-full ${theme.btn} text-white py-3.5 rounded-xl font-bold active:scale-95 transition-all duration-300 shadow-md flex items-center justify-center space-x-2`}><span>Sign In</span><ArrowRight size={18} /></button>
      </form>
      {role !== 'admin' && <div className="mt-8 pt-6 border-t border-slate-100 edu-border-sm text-center transition-colors duration-300"><p className="text-sm text-slate-500 edu-text-muted font-medium">Don't have an account? <button onClick={onSwitchToSignup} className="text-violet-600 dark:text-violet-400 font-bold hover:underline capitalize transition-colors">Create {role} Account</button></p></div>}
    </AuthLayout>
  );
};

// --- SIGNUP SCREEN ---
// CHANGE: Added `error` state and `setSignupError` prop to display duplicate email errors returned from handleSignup.
const SignupScreen = ({ role, onSignup, onSwitchToLogin, onBack, isRevealed = true }) => {
  const [formData, setFormData] = useState({ name: '', email: '', password: '', phone: '', grade: '', subjects: '', bio: '' });
  const [signupError, setSignupError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const theme = role === 'student' ? { icon: GraduationCap, color: 'bg-violet-600 shadow-violet-200 dark:shadow-none', btn: 'bg-violet-600 hover:bg-violet-700' } : { icon: Briefcase, color: 'bg-purple-600 shadow-purple-200 dark:shadow-none', btn: 'bg-purple-600 hover:bg-purple-700' };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSignupError('');

    // ── PHONE VALIDATION ─────────────────────────────────────────────────────
    // Must be exactly 11 digits. Uses the shared validatePhone utility above.
    const phoneCheck = validatePhone(formData.phone);
    if (!phoneCheck.valid) {
      setSignupError(phoneCheck.message);
      return;
    }

    // ── EMAIL VALIDATION ─────────────────────────────────────────────────────
    // Runs full multi-layer validation: format, local part length, domain,
    // TLD, and misspelling detection. Uses the shared validateEmail utility above.
    const emailCheck = validateEmail(formData.email);
    if (!emailCheck.valid) {
      setSignupError(emailCheck.message);
      return;
    }

    // ── SUBMIT ───────────────────────────────────────────────────────────────
    setIsSubmitting(true);
    const result = await onSignup({ ...formData, role });
    if (result && result.error) {
      setSignupError(result.error);
    }
    setIsSubmitting(false);
  };

  return (
    <AuthLayout key="signup-view" title={`New ${role}`} subtitle="Create your account to get started" icon={theme.icon} colorClass={theme.color} onBack={onBack} isRevealed={isRevealed}>
      <form onSubmit={handleSubmit} className="space-y-1">
        {signupError && (
          <div className="mb-4 p-4 bg-red-50 edu-chip-red text-red-600 dark:text-red-400 text-xs rounded-xl font-bold flex items-center gap-2 animate-in fade-in duration-300">
            <AlertTriangle size={14} className="flex-shrink-0" />
            {signupError}
          </div>
        )}
        <InputField label="Full Name" icon={User} placeholder="John Doe" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})}/>
        <div className="mb-1">
          <InputField 
            label="Phone Number (11 digits)" 
            icon={Phone} 
            placeholder="e.g. 03001234567" 
            required 
            value={formData.phone} 
            onChange={e => { 
              // Allow only digits, spaces, dashes, brackets for usability — validated on submit
              setFormData({...formData, phone: e.target.value}); 
              setSignupError(''); 
            }}
          />
          {/* Hint text — always visible so user knows the requirement before submitting */}
          <p className="text-[10px] font-semibold text-slate-400 edu-text-faint ml-1 -mt-2 mb-3 transition-colors duration-300">
            Must be exactly 11 digits (e.g. 0300 1234567)
          </p>
        </div>
        <InputField 
          label="Email Address" 
          icon={Mail} 
          type="email" 
          placeholder="name@example.com" 
          required 
          value={formData.email} 
          onChange={e => { 
            setFormData({...formData, email: e.target.value}); 
            setSignupError(''); 
          }}
        />
        <InputField label="Password" icon={Lock} type="password" placeholder="Create a strong password" required value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})}/>
        {role === 'student' ? <InputField label="Grade / Class" icon={GraduationCap} placeholder="e.g. 10th Grade" required value={formData.grade} onChange={e => setFormData({...formData, grade: e.target.value})}/> : (
          <div className="mb-4"><label className="block text-sm font-semibold text-slate-700 edu-text-secondary mb-1.5 ml-1 transition-colors duration-300">Short Bio</label><textarea className="w-full p-4 bg-slate-50 edu-input-bg border border-slate-200 edu-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300" rows="2" placeholder="Tell us about your experience..." required value={formData.bio} onChange={e => setFormData({...formData, bio: e.target.value})}></textarea></div>
        )}
        <button 
          type="submit" 
          disabled={isSubmitting}
          className={`w-full py-3.5 mt-6 rounded-xl font-bold text-white active:scale-95 transition-all duration-300 shadow-md flex items-center justify-center space-x-2 disabled:opacity-60 disabled:cursor-not-allowed ${theme.btn}`}
        >
          <span>{isSubmitting ? 'Creating Account...' : 'Create Account'}</span>
          {!isSubmitting && <UserPlus size={18} />}
        </button>
      </form>
      <div className="mt-8 pt-6 border-t border-slate-100 edu-border-sm text-center transition-colors duration-300"><button onClick={onSwitchToLogin} className="text-sm font-bold text-slate-500 edu-text-muted hover:text-slate-800 dark:hover:text-slate-200 edu-text-xfaint transition-colors"><span>Already have an account? Sign In</span></button></div>
    </AuthLayout>
  );
};

// --- ADDITIONAL SECTIONS ---

const SettingsProfile = ({ currentUser, onSave, notifPermission = 'unsupported', onRequestNotif = () => {}, onTestNotif = () => {} }) => {
  // -------------------------------------------------------------------------
  // SUBJECT CONFIGURATION (Add or remove subjects here for the toggle list)
  // -------------------------------------------------------------------------
  const AVAILABLE_SUBJECTS = [
    "Mathematics", "Physics", "Chemistry", "Biology", 
    "Computer Science", "English", "Urdu", "Islamiat", 
    "Social Studies", "Economics", "Accounting", "General Science"
  ];
  // -------------------------------------------------------------------------

  const [formData, setFormData] = useState({ 
    name: '', phone: '', address: '', bio: '', grade: '', mode: 'Online', enrolledSubjects: [], subjects: []
  });
  const [msg, setMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setFormData({
        name: currentUser?.name || '',
        phone: currentUser?.phone || '',
        address: currentUser?.address || '',
        bio: currentUser?.bio || '',
        grade: currentUser?.grade || '',
        mode: currentUser?.mode || 'Online',
        enrolledSubjects: Array.isArray(currentUser?.enrolledSubjects) ? currentUser.enrolledSubjects : [],
        subjects: Array.isArray(currentUser?.subjects) ? currentUser.subjects : (currentUser?.subjects ? currentUser.subjects.split(',').map(s => s.trim()) : [])
      });
    }
  }, [currentUser]);

  const handleSubjectToggle = (subj) => {
    setFormData(prev => {
      const current = [...prev.enrolledSubjects];
      if (current.includes(subj)) {
        return { ...prev, enrolledSubjects: current.filter(s => s !== subj) };
      } else {
        return { ...prev, enrolledSubjects: [...current, subj] };
      }
    });
  };

  const handleTutorSubjectToggle = (subj) => {
    setFormData(prev => {
      const current = [...prev.subjects];
      if (current.includes(subj)) {
        return { ...prev, subjects: current.filter(s => s !== subj) };
      } else {
        return { ...prev, subjects: [...current, subj] };
      }
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
       await updateDoc(doc(getColRef('users'), currentUser.firestoreId), {
         ...formData
       });
       onSave({ ...currentUser, ...formData });
       setMsg('Profile updated successfully!');
       setTimeout(() => setMsg(''), 3000);
    } catch(err) {
       console.error(err);
       setMsg('Error updating profile.');
    }
    setIsSaving(false);
  };

  return (
    <FadeSlideTransition>
      <div className="max-w-2xl mx-auto space-y-6">
         <h2 className="text-2xl font-bold edu-text-primary flex items-center gap-2">
           <Settings size={28} className="text-violet-600"/>
           Account Settings
         </h2>
         {msg && <div className="p-4 bg-teal-50 edu-chip-teal text-teal-700 rounded-xl text-sm font-bold border border-teal-200 edu-chip-teal-border flex items-center gap-2 animate-in fade-in duration-300"><CheckCircle2 size={16}/> {msg}</div>}

         {/* Theme toggle card */}
         <div className="bg-white edu-card-bg rounded-xl border border-slate-100 edu-border p-5">
           <h3 className="text-sm font-bold edu-text-primary mb-3 flex items-center gap-2"><Sun size={16} className="text-violet-600"/>Appearance</h3>
           <ThemeToggleButton />
         </div>

         {/* Notifications card */}
         {notifPermission !== 'unsupported' && (
           <div className="bg-white edu-card-bg rounded-xl border border-slate-100 edu-border p-5">
             <h3 className="text-sm font-bold edu-text-primary mb-4 flex items-center gap-2">
               <span style={{ fontSize: '1rem' }}>🔔</span> Notifications
             </h3>

             {/* Permission status */}
             <div className="flex items-start justify-between gap-3 mb-3">
               <div>
                 <p className="text-sm font-semibold edu-text-primary">
                   {notifPermission === 'granted' && '✅ Notifications enabled'}
                   {notifPermission === 'denied'  && '🚫 Notifications blocked'}
                   {notifPermission === 'default' && '⏳ Permission not yet granted'}
                 </p>
                 <p className="text-xs edu-text-muted mt-0.5 leading-relaxed">
                   {notifPermission === 'granted' && 'System alerts active. Messages appear in your notification panel.'}
                   {notifPermission === 'denied'  && 'Go to browser Site Settings → Notifications → Allow this site, then reload.'}
                   {notifPermission === 'default' && 'Tap Enable — your browser will ask for permission.'}
                 </p>
               </div>
               {notifPermission === 'default' && (
                 <button onClick={onRequestNotif}
                   className="flex-shrink-0 px-4 py-2 rounded-xl text-xs font-bold text-white active:scale-95 transition-all"
                   style={{ background: '#7c3aed' }}>Enable</button>
               )}
             </div>

             {/* Test button + info */}
             <div className="rounded-xl p-3 flex items-start justify-between gap-3"
               style={{ background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.14)' }}>
               <p className="text-xs edu-text-muted leading-relaxed" style={{ flex: 1 }}>
                 In-app alerts always show. For Android system tray notifications, the app must be served with <strong className="edu-text-secondary">sw.js</strong> at the root of your server.
               </p>
               <button onClick={onTestNotif}
                 className="flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold active:scale-95 transition-all"
                 style={{ background: 'rgba(124,58,237,0.15)', color: '#a78bfa', border: '1px solid rgba(124,58,237,0.25)', whiteSpace: 'nowrap' }}>
                 Test
               </button>
             </div>
           </div>
         )}

         <div className="bg-white edu-card-bg p-8 rounded-xl border border-slate-100 edu-border transition-colors duration-300">
            <form onSubmit={handleSubmit} className="space-y-6">
               <div>
                  <h3 className="text-lg font-bold edu-text-primary mb-6 border-b border-slate-100 edu-border pb-3">Personal Information</h3>
                  <InputField label="Full Name" icon={User} value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} />
                  <InputField label="Phone Number" icon={Phone} value={formData.phone} onChange={(e) => setFormData({...formData, phone: e.target.value})} />
                  <InputField label="Address" icon={MapPin} value={formData.address} onChange={(e) => setFormData({...formData, address: e.target.value})} />
               </div>

               <div>
                  <label className="block text-sm font-semibold edu-text-secondary mb-3 ml-1">
                    {currentUser?.role === 'tutor' ? 'Teaching Preference' : 'Learning Preference'}
                  </label>
                  <div className="grid grid-cols-3 gap-4">
                    {['Online', 'Offline', 'Both'].map((option) => (
                      <label 
                        key={option} 
                        className={`
                          flex items-center justify-center p-3 rounded-xl border-2 cursor-pointer transition-all duration-300 ease-in-out
                          ${formData.mode === option 
                            ? 'bg-violet-50 edu-chip-violet border-violet-500 text-violet-700 font-bold shadow-sm' 
                            : 'bg-white edu-card-bg border-slate-100 edu-border edu-text-muted hover:border-violet-200 edu-hover font-medium'}
                        `}
                      >
                        <input 
                          type="radio" 
                          name="mode" 
                          value={option} 
                          checked={formData.mode === option} 
                          onChange={(e) => setFormData({...formData, mode: e.target.value})}
                          className="hidden" 
                        />
                        {option === 'Online' && <Monitor size={16} className="mr-2"/>}
                        {option === 'Offline' && <Building2 size={16} className="mr-2"/>}
                        {option === 'Both' && <Layers size={16} className="mr-2"/>}
                        {option}
                      </label>
                    ))}
                  </div>
               </div>

               {currentUser?.role === 'student' && (
                 <>
                   <InputField label="Grade / Level" icon={GraduationCap} value={formData.grade} onChange={(e) => setFormData({...formData, grade: e.target.value})} />
                   
                   <div>
                     <label className="block text-sm font-semibold text-slate-700 edu-text-secondary mb-3 ml-1 transition-colors duration-300">Select Enrolled Subjects</label>
                     <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                       {AVAILABLE_SUBJECTS.map(subj => {
                         const isSelected = formData.enrolledSubjects.includes(subj);
                         return (
                           <button
                             key={subj}
                             type="button"
                             onClick={() => handleSubjectToggle(subj)}
                             className={`flex items-center justify-between p-3 rounded-xl border-2 text-[11px] font-bold transition-all duration-300 ${isSelected ? 'bg-violet-600 border-violet-600 text-white shadow-md' : 'bg-slate-50/50 edu-elevated-bg border-slate-100 edu-border-sm text-slate-500 edu-text-muted hover:bg-slate-100 edu-hover'}`}
                           >
                             {subj}
                             {isSelected && <Check size={14}/>}
                           </button>
                         );
                       })}
                     </div>
                   </div>
                 </>
               )}

               {currentUser?.role === 'tutor' && (
                 <>
                   <div className="mb-6">
                     <label className="block text-sm font-semibold text-slate-700 edu-text-secondary mb-3 ml-1 transition-colors duration-300">Select Teaching Subjects</label>
                     <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                       {AVAILABLE_SUBJECTS.map(subj => {
                         const isSelected = formData.subjects.includes(subj);
                         return (
                           <button
                             key={subj}
                             type="button"
                             onClick={() => handleTutorSubjectToggle(subj)}
                             className={`flex items-center justify-between p-3 rounded-xl border-2 text-[11px] font-bold transition-all duration-300 ${isSelected ? 'bg-violet-600 border-violet-600 text-white shadow-md' : 'bg-slate-50/50 edu-elevated-bg border-slate-100 edu-border-sm text-slate-500 edu-text-muted hover:bg-slate-100 edu-hover'}`}
                           >
                             {subj}
                             {isSelected && <Check size={14}/>}
                           </button>
                         );
                       })}
                     </div>
                   </div>

                   <div className="mb-4">
                     <label className="block text-sm font-semibold text-slate-700 edu-text-secondary mb-1.5 ml-1 transition-colors duration-300">Professional Bio</label>
                     <textarea 
                       className="w-full p-4 bg-slate-50 edu-input-bg border border-slate-200 edu-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all duration-300 min-h-[120px]"
                       value={formData.bio}
                       onChange={(e) => setFormData({...formData, bio: e.target.value})}
                     />
                   </div>
                 </>
               )}

               <div className="pt-6">
                 <button 
                   type="submit" 
                   disabled={isSaving}
                   className="w-full bg-violet-600 text-white py-3.5 rounded-xl font-bold hover:bg-violet-700 disabled:opacity-50 active:scale-95 transition-all duration-300 ease-in-out flex items-center justify-center gap-2 shadow-sm"
                 >
                   {isSaving ? 'Saving...' : 'Save Changes'}
                   {!isSaving && <Save size={18} />}
                 </button>
               </div>
            </form>
         </div>
      </div>
    </FadeSlideTransition>
  )
};

const ComplaintsSection = ({ currentUser, db }) => {
    const [subject, setSubject] = useState('');
    const [desc, setDesc] = useState('');
    const [success, setSuccess] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        if(!subject || !desc) return;
        
        await addDoc(getColRef('complaints'), {
            date: new Date().toISOString().split('T')[0],
            fromId: currentUser?.id,
            fromName: currentUser?.name || 'Unknown',
            fromRole: currentUser?.role || 'Unknown',
            toName: 'Admin',
            subject,
            description: desc,
            status: 'Open',
            timestamp: Date.now()
        });
        
        setSubject('');
        setDesc('');
        setSuccess('Complaint submitted successfully. An admin will review it shortly.');
        setTimeout(() => setSuccess(''), 4000);
    }

    const myComplaints = db.complaints.filter(c => c.fromId === currentUser?.id);

    return (
      <FadeSlideTransition>
        <div className="max-w-4xl mx-auto space-y-6">
             <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-slate-800 edu-text-primary flex items-center gap-2 transition-colors duration-300">
                  <MessageSquare size={28} className="text-red-600 dark:text-red-500"/>
                  Support Center
                </h2>
             </div>

             <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
               <div className="bg-white edu-card-bg p-8 rounded-xl shadow-sm border border-slate-100 edu-border-sm h-fit transition-colors duration-300">
                  <h3 className="text-lg font-bold text-slate-800 edu-text-primary mb-6 border-b border-slate-50 edu-border-sm pb-3">Submit a Ticket</h3>
                   {success && <div className="mb-6 p-4 bg-teal-50 edu-chip-teal text-teal-700 dark:text-teal-400 text-sm font-bold rounded-xl flex items-center gap-2"><CheckCircle2 size={18}/> {success}</div>}
                  <form onSubmit={handleSubmit} className="space-y-2">
                      <InputField label="Issue Subject" icon={AlertTriangle} value={subject} placeholder="Briefly describe the issue..." onChange={e=>setSubject(e.target.value)} />
                      <div className="mb-4">
                          <label className="block text-sm font-semibold text-slate-700 edu-text-secondary mb-1.5 ml-1 transition-colors duration-300">Description</label>
                          <textarea 
                            className="w-full p-4 bg-slate-50 edu-input-bg border border-slate-200 edu-border rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 transition-all duration-300 min-h-[140px]" 
                            placeholder="Provide details about what happened..."
                            value={desc} 
                            onChange={e=>setDesc(e.target.value)} 
                          />
                      </div>
                      <button className="w-full bg-red-600 text-white py-3.5 rounded-xl font-bold hover:bg-red-700 active:scale-95 transition-all duration-300 ease-in-out flex items-center justify-center gap-2 mt-4 shadow-sm">
                        <AlertTriangle size={18}/> Submit Report
                      </button>
                  </form>
               </div>

               <div className="bg-white edu-card-bg p-8 rounded-xl shadow-sm border border-slate-100 edu-border-sm transition-colors duration-300">
                  <h3 className="text-lg font-bold text-slate-800 edu-text-primary mb-6 border-b border-slate-50 edu-border-sm pb-3">My Reports History</h3>
                  <div className="space-y-4">
                    {myComplaints.length === 0 ? (
                      <div className="text-center py-10">
                        <div className="h-12 w-12 bg-slate-50 edu-page-bg rounded-full flex items-center justify-center mx-auto mb-3 text-slate-300 edu-text-faint transition-colors duration-300"><History size={24}/></div>
                        <p className="text-slate-400 text-sm font-medium transition-colors duration-300">No complaints submitted yet.</p>
                      </div>
                    ) : (
                      myComplaints.map(c => (
                        <div key={c.firestoreId} className="p-5 bg-slate-50/50 edu-elevated-bg rounded-xl border border-slate-100 edu-border-sm hover:border-slate-200 dark:hover:border-slate-600 transition-colors duration-300">
                          <div className="flex justify-between items-start mb-2">
                            <span className="font-bold text-slate-800 edu-text-primary text-sm transition-colors duration-300">{c?.subject}</span>
                            <span className="text-[10px] font-bold bg-white edu-card-bg text-slate-500 edu-text-muted px-2 py-1 rounded-md border border-slate-100 edu-border-sm transition-colors duration-300">{c?.date}</span>
                          </div>
                          <p className="text-slate-500 text-xs mb-4 line-clamp-2 leading-relaxed transition-colors duration-300">{c?.description}</p>
                          <div className="flex items-center gap-2 pt-3 border-t border-slate-100 edu-border-sm transition-colors duration-300">
                            <Badge status={c?.status} />
                            {c?.status === 'Acknowledged' && <span className="text-[10px] font-bold text-violet-500 dark:text-violet-400 flex items-center transition-colors duration-300"><CheckCircle2 size={12} className="mr-1"/> Admin is reviewing</span>}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
               </div>
             </div>
        </div>
      </FadeSlideTransition>
    );
};

const FeedbackSection = ({ currentUser }) => {
  const [feedback, setFeedback] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if(!feedback.trim()) return;

    await addDoc(getColRef('feedbacks'), {
       text: feedback,
       userId: currentUser?.id,
       userName: currentUser?.name || 'Unknown',
       userRole: currentUser?.role || 'Unknown',
       date: new Date().toISOString().split('T')[0],
       timestamp: Date.now()
    });

    setFeedback('');
    setSuccess('Thank you for your feedback!');
    setTimeout(() => setSuccess(''), 3000);
  };

  return (
    <FadeSlideTransition>
      <div className="max-w-2xl mx-auto space-y-6">
         <h2 className="text-2xl font-bold text-slate-800 edu-text-primary flex items-center gap-2 transition-colors duration-300">
           <ThumbsUp size={28} className="text-violet-600 dark:text-violet-400"/>
           App Experience
         </h2>
         <div className="bg-white edu-card-bg p-10 rounded-xl shadow-sm border border-slate-100 edu-border-sm text-center transition-colors duration-300">
           <div className="h-20 w-20 bg-violet-50 edu-chip-violet text-violet-600 dark:text-violet-400 rounded-[1.5rem] flex items-center justify-center mx-auto mb-6 transition-colors duration-300">
             <MessageSquare size={36}/>
           </div>
           <h3 className="text-xl font-bold text-slate-800 edu-text-primary mb-2 transition-colors duration-300">Help Us Improve</h3>
           <p className="text-slate-500 mb-8 max-w-md mx-auto font-medium transition-colors duration-300">We value your opinion! Let us know what you think about EduManage or suggest new features.</p>
           
           {success && <div className="mb-8 p-4 bg-violet-50 edu-chip-violet text-violet-700 dark:text-violet-400 rounded-xl text-sm font-bold">{success}</div>}
           
           <form onSubmit={handleSubmit} className="text-left">
             <textarea 
               className="w-full p-6 bg-slate-50 edu-input-bg border border-slate-200 edu-border rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500 min-h-[160px] mb-6 transition-all duration-300"
               placeholder="Write your feedback here..."
               value={feedback}
               onChange={(e) => setFeedback(e.target.value)}
             ></textarea>
             <button className="w-full bg-violet-600 text-white py-3.5 rounded-xl font-bold hover:bg-violet-700 active:scale-95 transition-all duration-300 flex items-center justify-center gap-2 shadow-sm">
               <Send size={18}/> Submit Feedback
             </button>
           </form>
         </div>
      </div>
    </FadeSlideTransition>
  );
};

// --- DASHBOARDS ---

const AdminDashboard = ({ db, activeSection }) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [complaintDateFilter, setComplaintDateFilter] = useState('');
  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
  const [txForm, setTxForm] = useState({ studentId: '', amount: '', status: 'Unpaid' });

  useEffect(() => {
    if (activeSection === 'finances') {
      setActiveTab('finances');
    } else {
      if (activeTab === 'finances' || activeTab === 'followups') setActiveTab('overview');
    }
  }, [activeSection]);

  const totalStudents = db?.users?.filter(u => u.role === 'student').length || 0;
  const totalTutors = db?.users?.filter(u => u.role === 'tutor').length || 0;
  const totalRevenue = db?.transactions
    ?.filter(tx => tx.status === 'Paid')
    .reduce((acc, curr) => acc + parseInt(curr.amount || 0), 0) || 0;
  
  const activeAssignments = db?.users?.filter(u => u.role === 'student' && u.assignedTutorId).length || 0;

  const handleAssign = async (studentId, tutorId) => {
    const student = db?.users?.find(u => u.id === studentId);
    if (!student) return;
    await updateDoc(doc(getColRef('users'), student.firestoreId), { assignedTutorId: parseInt(tutorId) });
  };

  const handleSaveTransaction = async () => {
    if (!txForm.studentId || !txForm.amount) return;
    const student = db?.users?.find(u => u.id === parseInt(txForm.studentId));
    
    const nextId = db.transactions.length > 0 ? Math.max(...db.transactions.map(t => t.id)) + 1 : 101;

    await addDoc(getColRef('transactions'), {
      id: nextId,
      date: new Date().toISOString().split('T')[0],
      student: student ? student.name : 'Unknown Student',
      studentId: parseInt(txForm.studentId),
      amount: parseInt(txForm.amount),
      status: txForm.status,
      timestamp: Date.now()
    });

    setIsTransactionModalOpen(false);
    setTxForm({ studentId: '', amount: '', status: 'Unpaid' });
  };

  const handleMarkPaid = async (tx) => {
    await updateDoc(doc(getColRef('transactions'), tx.firestoreId), { status: 'Paid' });
  };

  const handleComplaintStatus = async (id, currentStatus) => {
     let newStatus = 'Open';
     if (currentStatus === 'Open') newStatus = 'Acknowledged';
     else if (currentStatus === 'Acknowledged') newStatus = 'Resolved';
     else if (currentStatus === 'Resolved') newStatus = 'Open';

     await updateDoc(doc(getColRef('complaints'), id), { status: newStatus });
  };

  const handleApproveRequest = async (req) => {
    const student = db?.users?.find(u => u.id === req.studentId);
    if (student) {
      await updateDoc(doc(getColRef('users'), student.firestoreId), { assignedTutorId: req.tutorId });
    }
    await updateDoc(doc(getColRef('requests'), req.firestoreId), { status: 'Approved' });
  };

  const handleRejectRequest = async (req) => {
    await updateDoc(doc(getColRef('requests'), req.firestoreId), { status: 'Rejected' });
  };

  const pendingRequests = db?.requests?.filter(r => r.status === 'Pending') || [];

  return (
    <FadeSlideTransition>
      <div className="space-y-6 pb-20">
        
        {activeSection !== 'finances' && activeSection !== 'followups' && (
          <div className="mb-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-800 edu-text-primary transition-colors duration-300">Admin Control</h2>
              <p className="text-slate-500 text-sm font-medium transition-colors duration-300">System Management Dashboard</p>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { id: 'overview', label: 'Overview', icon: LayoutList, color: 'text-violet-600 dark:text-violet-400' },
                { id: 'students', label: 'Students', icon: GraduationCap, color: 'text-teal-600 dark:text-teal-400' },
                { id: 'tutors', label: 'Tutors', icon: Briefcase, color: 'text-purple-600 dark:text-purple-400' },
                { id: 'assignments', label: 'Assignments', icon: BookOpen, color: 'text-amber-600 dark:text-amber-400' },
                { id: 'complaints', label: 'Complaints', icon: MessageSquare, color: 'text-red-600 dark:text-red-400' },
                { id: 'feedback', label: 'Feedback', icon: ThumbsUp, color: 'text-indigo-600 dark:text-indigo-400' },
              ].map(tab => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex flex-col items-center justify-center p-4 rounded-[1.5rem] border transition-all duration-300 ease-in-out group ${
                      isActive 
                        ? `bg-violet-600 border-violet-600 text-white shadow-md scale-105` 
                        : `bg-white edu-card-bg border-slate-100 edu-border-sm text-slate-500 edu-text-muted hover:bg-slate-50 edu-hover hover:-translate-y-1 hover:shadow-sm`
                    }`}
                  >
                    <div className={`mb-2 p-2.5 rounded-xl transition-colors duration-300 ${isActive ? 'bg-white edu-card-bg/20' : 'bg-slate-50 group-hover:bg-violet-50 dark:group-hover:bg-violet-500/[0.08] group-hover:text-violet-600 dark:group-hover:text-violet-400 ' + tab.color}`}>
                      <Icon size={20} />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        
        {activeSection === 'finances' && (
          <div className="mb-6 flex flex-col">
             <h2 className="text-2xl font-bold text-slate-800 edu-text-primary transition-colors duration-300 flex items-center gap-2"><Banknote className="text-violet-600 dark:text-violet-400"/> Revenue Center</h2>
             <p className="text-slate-500 text-sm font-medium transition-colors duration-300">Financial Management</p>
          </div>
        )}

        {activeTab === 'overview' && (
          // Card colors: PRIMARY violet for students, purple for tutors, amber for assignments, SECONDARY teal for revenue
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <Card title="Total Students" value={totalStudents} icon={GraduationCap} color="bg-violet-100" />
            <Card title="Total Tutors" value={totalTutors} icon={Briefcase} color="bg-purple-100" />
            <Card title="Active Assignments" value={activeAssignments} icon={BookOpen} color="bg-amber-100" />
            <Card 
              title="Total Revenue" 
              value={`PKR ${totalRevenue.toLocaleString()}`} 
              icon={Banknote} 
              color="bg-teal-100" 
              subtext="All time" 
            />
          </div>
        )}

        {activeTab === 'students' && (
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-slate-800 edu-text-primary px-1">Enrolled Students ({totalStudents})</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {db.users.filter(u => u.role === 'student').map(student => (
                <div key={student.firestoreId} className="bg-white edu-card-bg p-5 rounded-[1.5rem] border border-slate-100 edu-border-sm shadow-sm transition-all hover:shadow-md">
                   <div className="flex items-center space-x-3 mb-4">
                      <div className="h-10 w-10 bg-violet-100 edu-chip-violet rounded-xl flex items-center justify-center font-bold text-violet-600 dark:text-violet-400">{student?.name?.charAt(0)}</div>
                      <div className="flex-1 overflow-hidden">
                        <h4 className="font-bold text-slate-800 edu-text-primary truncate">{student.name}</h4>
                        <p className="text-xs text-slate-400 edu-text-faint truncate">{student.email}</p>
                      </div>
                   </div>
                   <div className="grid grid-cols-2 gap-2 mb-4 text-xs font-medium">
                      <div className="bg-slate-50 p-2 rounded-lg text-slate-600 edu-text-secondary">Grade: {student.grade}</div>
                      <div className="bg-slate-50 p-2 rounded-lg text-slate-600 edu-text-secondary">Mode: {student.mode || 'N/A'}</div>
                   </div>
                   <div className="text-xs text-slate-500 edu-text-muted bg-violet-50 edu-chip-violet p-2 rounded-lg truncate">
                      Subjects: {Array.isArray(student?.enrolledSubjects) ? student.enrolledSubjects.join(', ') : (student?.enrolledSubjects || 'General')}
                   </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'tutors' && (
          <div className="space-y-4">
             <h3 className="text-lg font-bold text-slate-800 edu-text-primary px-1">Verified Tutors ({totalTutors})</h3>
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {db.users.filter(u => u.role === 'tutor').map(tutor => (
                <div key={tutor.firestoreId} className="bg-white edu-card-bg p-5 rounded-[1.5rem] border border-slate-100 edu-border-sm shadow-sm transition-all hover:shadow-md">
                   <div className="flex items-center space-x-3 mb-4">
                      <div className="h-10 w-10 bg-purple-100 edu-chip-purple rounded-xl flex items-center justify-center font-bold text-purple-600 dark:text-purple-400">{tutor?.name?.charAt(0)}</div>
                      <div className="flex-1 overflow-hidden">
                        <h4 className="font-bold text-slate-800 edu-text-primary truncate">{tutor.name}</h4>
                        <p className="text-xs text-slate-400 edu-text-faint truncate">{tutor.email}</p>
                      </div>
                   </div>
                   <div className="space-y-2 mb-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {Array.isArray(tutor?.subjects) ? tutor.subjects.map((s,i) => <span key={i} className="bg-slate-100 edu-elevated-bg px-2 py-1 rounded text-[10px] font-bold text-slate-600 edu-text-secondary">{s}</span>) : <span className="bg-slate-100 edu-elevated-bg px-2 py-1 rounded text-[10px] font-bold text-slate-600 edu-text-secondary">{tutor.subjects}</span>}
                      </div>
                      <div className="text-[10px] font-medium text-slate-500 edu-text-muted line-clamp-2 italic leading-relaxed">{tutor.bio || 'No bio provided'}</div>
                   </div>
                   <div className="text-[10px] font-bold text-violet-600 dark:text-violet-400 flex items-center gap-1">
                      <Monitor size={12}/> Mode: {tutor.mode || 'N/A'}
                   </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'assignments' && (
          <div className="space-y-6">
            {pendingRequests.length > 0 && (
              <div className="space-y-4">
                <h4 className="font-bold text-amber-700 dark:text-amber-500 text-sm flex items-center gap-2 px-1">
                  <AlertTriangle size={18}/> Action Required: Tutor Requests ({pendingRequests.length})
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {pendingRequests.map(req => (
                    <div key={req.firestoreId} className="bg-amber-50 p-5 rounded-[1.5rem] border border-amber-100">
                       <div className="flex justify-between items-start mb-4">
                          <div>
                            <p className="text-[10px] font-bold text-amber-600 uppercase mb-1">Request From</p>
                            <h4 className="font-bold text-slate-800 edu-text-primary text-sm">{req.studentName}</h4>
                          </div>
                       </div>
                       <div className="mb-6">
                          <p className="text-[10px] font-bold text-slate-400 edu-text-faint uppercase mb-1">Requested Tutor</p>
                          <p className="text-sm font-bold text-violet-600 dark:text-violet-400">{req.tutorName}</p>
                       </div>
                       <div className="flex gap-2">
                          <button onClick={() => handleApproveRequest(req)} className="flex-1 bg-teal-600 text-white py-2 rounded-xl text-xs font-bold shadow-sm">Approve</button>
                          <button onClick={() => handleRejectRequest(req)} className="flex-1 bg-red-600 text-white py-2 rounded-xl text-xs font-bold shadow-sm">Reject</button>
                       </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-4">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 px-1">
                <h3 className="font-bold text-slate-800 edu-text-primary text-sm">Manage Active Assignments</h3>
                <div className="relative w-full md:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 edu-text-faint" size={14} />
                  <input type="text" placeholder="Search students..." className="w-full pl-9 pr-4 py-2 bg-white edu-card-bg border border-slate-200 edu-border rounded-xl text-xs" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}/>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {db.users.filter(u => u.role === 'student' && u.name.toLowerCase().includes(searchTerm.toLowerCase())).map(student => (
                  <div key={student.firestoreId} className="bg-white edu-card-bg p-5 rounded-[1.5rem] border border-slate-100 edu-border-sm shadow-sm flex flex-col justify-between">
                     <div className="mb-4">
                        <h4 className="font-bold text-slate-800 edu-text-primary text-sm mb-1 truncate">{student.name}</h4>
                        <div className="flex items-center gap-2 mb-4">
                          <span className="text-[10px] font-bold text-slate-400 edu-text-faint uppercase">Assigned To:</span>
                          {student.assignedTutorId ? (
                            <span className="text-[10px] font-bold text-violet-600 dark:text-violet-400">{db.users.find(u => u.id === student.assignedTutorId)?.name || 'Unknown'}</span>
                          ) : <span className="text-[10px] font-bold text-red-400 italic">None</span>}
                        </div>
                     </div>
                     <div className="space-y-1">
                        <p className="text-[10px] font-bold text-slate-400 edu-text-faint uppercase ml-1">Change Assignment</p>
                        <select 
                          className="w-full border border-slate-200 edu-border rounded-xl px-3 py-2.5 text-xs font-medium bg-slate-50 edu-page-bg text-slate-700 edu-text-secondary outline-none" 
                          value={student.assignedTutorId || ''} 
                          onChange={(e) => handleAssign(student.id, e.target.value)}
                        >
                          <option value="">Select Tutor</option>
                          {db.users.filter(u => u.role === 'tutor').map(tutor => (
                            <option key={tutor.id} value={tutor.id}>{tutor?.name}</option>
                          ))}
                        </select>
                     </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'finances' && (
          <div className="bg-white edu-card-bg rounded-xl shadow-sm border border-slate-100 edu-border-sm overflow-hidden transition-colors duration-300">
            <div className="p-6 border-b border-slate-100 edu-border-sm flex justify-between items-center transition-colors duration-300">
              <h3 className="font-bold text-slate-800 edu-text-primary text-sm transition-colors duration-300">Transaction History</h3>
              <button onClick={() => setIsTransactionModalOpen(true)} className="flex items-center space-x-2 bg-teal-600 text-white px-4 py-2.5 rounded-xl text-xs font-bold hover:bg-teal-700 hover:shadow-md active:scale-95 transition-all duration-300 ease-in-out">
                <PlusCircle size={14} /><span>Record Payment</span>
              </button>
            </div>
            <div className="p-4 md:p-0">
              {db.transactions.length === 0 ? <div className="p-12 text-center text-slate-500 edu-text-muted text-sm italic transition-colors duration-300">No transactions yet.</div> : (
                <>
                  <div className="hidden md:block overflow-x-auto">
                     <table className="w-full text-left text-sm text-slate-600 edu-text-secondary">
                       <thead className="bg-slate-50/50 edu-elevated-bg text-slate-500 edu-text-muted font-semibold border-b border-slate-100 edu-border-sm transition-colors duration-300">
                         <tr><th className="p-5">ID</th><th className="p-5">Date</th><th className="p-5">Student</th><th className="p-5">Amount</th><th className="p-5 text-right">Status</th></tr>
                       </thead>
                       <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
                         {db.transactions.map(tx => (
                           <tr key={tx.firestoreId} className="hover:bg-slate-50/30 transition-colors duration-300 group">
                             <td className="p-5 font-mono text-xs text-slate-400 edu-text-faint transition-colors duration-300">#{tx?.id}</td>
                             <td className="p-5 flex items-center font-medium"><Calendar size={14} className="mr-2 text-slate-400 edu-text-faint"/> {tx?.date}</td>
                             <td className="p-5 font-semibold text-slate-800 edu-text-primary transition-colors duration-300">{tx?.student}</td>
                             <td className="p-5 font-bold text-teal-600 dark:text-teal-400 transition-colors duration-300">+PKR {tx?.amount?.toLocaleString()}</td>
                             <td className="p-5 text-right">
                                {tx?.status === 'Paid' ? <Badge status="Paid" /> : <button onClick={() => handleMarkPaid(tx)} className="inline-flex items-center text-xs font-bold bg-teal-50 edu-chip-teal text-teal-700 dark:text-teal-400 px-3 py-1.5 rounded-lg hover:bg-teal-600 hover:text-white dark:hover:bg-teal-600 dark:hover:text-white transition-all duration-300"><CheckCircle2 size={12} className="mr-1" /> Mark Paid</button>}
                             </td>
                           </tr>
                         ))}
                       </tbody>
                     </table>
                  </div>
                  <div className="md:hidden space-y-4">
                    {db.transactions.map(tx => (
                      <div key={tx.firestoreId} className="bg-white edu-card-bg p-5 rounded-xl border border-slate-200 edu-border shadow-sm transition-colors duration-300">
                         <div className="flex justify-between items-start mb-3">
                           <span className="font-mono text-xs text-slate-500 edu-text-muted bg-slate-100 edu-elevated-bg px-2 py-1 rounded-md">#{tx?.id}</span>
                           <span className="text-xs font-medium text-slate-400 edu-text-faint flex items-center"><Calendar size={12} className="mr-1"/>{tx?.date}</span>
                         </div>
                         <div className="font-semibold text-lg text-slate-800 edu-text-primary mb-3 transition-colors duration-300">{tx?.student}</div>
                         <div className="flex justify-between items-center border-t border-slate-100 edu-border-sm pt-4 transition-colors duration-300">
                           <span className="font-bold text-teal-600 dark:text-teal-400 text-lg transition-colors duration-300">PKR {tx?.amount?.toLocaleString()}</span>
                           {tx?.status === 'Paid' ? <Badge status="Paid" /> : <button onClick={() => handleMarkPaid(tx)} className="inline-flex items-center text-xs font-bold bg-teal-50 edu-chip-teal text-teal-700 dark:text-teal-400 px-3 py-1.5 rounded-lg hover:bg-teal-600 hover:text-white transition-all duration-300"><CheckCircle2 size={12} className="mr-1" /> Mark Paid</button>}
                         </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* --- RECORD PAYMENT POPUP BOX --- */}
        {isTransactionModalOpen && (
          <div className="fixed inset-0 bg-black/50/70 backdrop-blur-sm flex items-center justify-center z-[60] p-4 transition-all duration-500 ease-out">
            <div className="bg-white edu-card-bg rounded-[2rem] shadow-2xl w-full max-w-md overflow-hidden border border-slate-100 edu-border-sm animate-in zoom-in-95 duration-300 ease-out">
              <div className="p-5 border-b border-slate-100 edu-border-sm flex justify-between items-center bg-slate-50/50 edu-elevated-bg transition-colors duration-300">
                <h3 className="font-bold text-slate-800 edu-text-primary flex items-center gap-2 transition-colors duration-300">
                  <Banknote size={18} className="text-teal-600 dark:text-teal-400"/> Record Student Payment
                </h3>
                <button onClick={() => setIsTransactionModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 edu-text-faint p-2 hover:bg-slate-100 edu-hover rounded-full transition-all duration-300 ease-in-out active:scale-95"><X size={20}/></button>
              </div>
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 edu-text-secondary mb-1.5 ml-1 transition-colors duration-300">Select Student</label>
                  <select 
                    className="w-full p-3 bg-slate-50 edu-input-bg border border-slate-200 edu-border rounded-xl text-sm focus:ring-2 focus:ring-teal-500 outline-none transition-all duration-300"
                    value={txForm.studentId}
                    onChange={(e) => setTxForm({...txForm, studentId: e.target.value})}
                  >
                    <option value="">Select Student</option>
                    {db.users.filter(u => u.role === 'student').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <InputField 
                  label="Amount (PKR)" 
                  icon={Banknote} 
                  type="number" 
                  placeholder="e.g. 5000" 
                  value={txForm.amount} 
                  onChange={(e) => setTxForm({...txForm, amount: e.target.value})} 
                />
                <button 
                  onClick={handleSaveTransaction}
                  className="w-full mt-2 bg-teal-600 text-white py-3.5 rounded-xl font-bold hover:bg-teal-700 active:scale-95 transition-all duration-300 shadow-lg shadow-teal-500/20 flex items-center justify-center gap-2"
                >
                  <Save size={18}/> Confirm Transaction
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'complaints' && (
          <div className="space-y-4">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 px-1">
              <h3 className="text-lg font-bold text-slate-800 edu-text-primary">Complaints Log ({db.complaints.length})</h3>
              <div className="flex items-center gap-2 bg-white edu-card-bg border border-slate-100 edu-border-sm p-2 rounded-xl">
                <Filter size={14} className="text-slate-400 ml-1"/>
                <input 
                  type="date" 
                  className="bg-transparent text-xs font-bold text-slate-600 edu-text-secondary outline-none" 
                  value={complaintDateFilter} 
                  onChange={(e) => setComplaintDateFilter(e.target.value)}
                />
                {complaintDateFilter && <button onClick={() => setComplaintDateFilter('')} className="text-slate-400 p-1"><X size={12}/></button>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {db.complaints
                .filter(c => !complaintDateFilter || c.date === complaintDateFilter)
                .map(c => (
                  <div key={c.firestoreId} className="bg-white edu-card-bg p-5 rounded-[1.5rem] border border-slate-100 edu-border-sm shadow-sm transition-all hover:shadow-md flex flex-col justify-between">
                    <div className="mb-4">
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center space-x-3">
                           <div className="h-10 w-10 bg-red-100 edu-chip-red rounded-xl flex items-center justify-center font-bold text-red-600 dark:text-red-400">{c?.fromName?.charAt(0)}</div>
                           <div>
                             <h4 className="font-bold text-slate-800 edu-text-primary text-sm truncate max-w-[120px]">{c?.fromName}</h4>
                             <p className="text-[10px] font-bold text-slate-400 edu-text-faint uppercase">{c?.fromRole}</p>
                           </div>
                        </div>
                        <Badge status={c?.status} />
                      </div>
                      <div className="space-y-2">
                        <p className="text-sm font-bold text-slate-800 edu-text-primary line-clamp-1">{c?.subject}</p>
                        <p className="text-xs text-slate-500 edu-text-muted line-clamp-3 leading-relaxed italic">"{c?.description}"</p>
                      </div>
                    </div>
                    <div className="flex justify-between items-center pt-4 border-t border-slate-50 edu-border-sm transition-colors duration-300">
                      <div className="text-[10px] font-medium text-slate-400 edu-text-faint flex items-center gap-1">
                        <Calendar size={12}/> {c?.date}
                      </div>
                      <button 
                        onClick={() => handleComplaintStatus(c.firestoreId, c.status)} 
                        className={`text-[10px] px-3 py-2 rounded-lg font-bold transition-all duration-300 flex items-center gap-1.5 shadow-sm active:scale-95 ${c.status === 'Open' ? 'bg-violet-600 text-white hover:bg-violet-700' : c.status === 'Acknowledged' ? 'bg-teal-600 text-white hover:bg-teal-700' : 'bg-slate-100 edu-elevated-bg text-slate-600 edu-text-secondary hover:bg-slate-200'}`}
                      >
                        {c.status === 'Open' ? <><CheckSquare size={12}/> Acknowledge</> : c.status === 'Acknowledged' ? <><CheckCircle2 size={12}/> Resolve</> : <><RotateCcw size={12}/> Re-open</>}
                      </button>
                    </div>
                  </div>
                ))
              }
              {db.complaints.filter(c => !complaintDateFilter || c.date === complaintDateFilter).length === 0 && (
                 <div className="col-span-full p-12 text-center text-slate-500 edu-text-muted text-sm font-medium">No complaints found for the selected date.</div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'feedback' && (
          <div className="bg-white edu-card-bg rounded-xl shadow-sm border border-slate-100 edu-border-sm overflow-hidden transition-colors duration-300">
             <div className="p-6 border-b border-slate-100 edu-border-sm bg-slate-50/50 edu-elevated-bg/30 transition-colors duration-300"><h3 className="font-bold text-slate-800 edu-text-primary text-sm transition-colors duration-300">App Feedback</h3></div>
             {db.feedbacks.length === 0 ? <div className="p-12 text-center text-slate-500 edu-text-muted text-sm italic transition-colors duration-300">No feedback received.</div> : (
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
                 {db.feedbacks.map(f => (
                   <div key={f.firestoreId} className="bg-slate-50/50 edu-elevated-bg p-6 rounded-xl border border-slate-100 edu-border-sm hover:shadow-md transition-all duration-300 ease-in-out group">
                     <div className="flex justify-between items-start mb-4">
                       <div className="flex items-center space-x-3">
                         <span className="font-semibold text-slate-800 edu-text-primary transition-colors duration-300">{f?.userName}</span>
                         <span className="text-[10px] font-bold bg-violet-100 edu-chip-violet text-violet-700 dark:text-violet-400 px-2 py-1 rounded-md uppercase transition-colors duration-300">{f?.userRole}</span>
                       </div>
                       <span className="text-xs font-medium text-slate-400 edu-text-faint transition-colors duration-300">{f?.date}</span>
                     </div>
                     <p className="text-slate-600 text-sm leading-relaxed transition-colors duration-300 group-hover:text-slate-800 dark:group-hover:text-slate-100">{f?.text}</p>
                   </div>
                 ))}
               </div>
             )}
          </div>
        )}
      </div>
    </FadeSlideTransition>
  );
};

const TutorDashboard = ({ currentUser, db, onSendPush }) => {
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [messageModalOpen, setMessageModalOpen] = useState(false);
  const [targetStudent, setTargetStudent] = useState(null);

  const myStudents = db?.users?.filter(u => u.role === 'student' && u.assignedTutorId === currentUser?.id) || [];

  const handleMessageClick = (student) => {
    setTargetStudent(student);
    setMessageModalOpen(true);
  };

  return (
    <FadeSlideTransition>
      <div className="space-y-8">
        <h2 className="text-2xl font-bold text-slate-800 edu-text-primary transition-colors duration-300">Tutor Portal</h2>
        
        <div className="bg-white edu-card-bg p-6 rounded-xl shadow-sm border border-slate-100 edu-border-sm relative overflow-hidden transition-all duration-300 ease-in-out">
          <div className="absolute top-0 right-0 w-32 h-32 bg-purple-50 edu-chip-purple rounded-bl-full -mr-8 -mt-8 z-0 transition-colors duration-500"></div>
          <div className="flex items-start space-x-6 relative z-10">
            <div className="h-20 w-20 bg-purple-100 edu-chip-purple rounded-xl flex items-center justify-center text-purple-600 dark:text-purple-400 text-3xl font-bold border-4 border-white shadow-sm transition-colors duration-300">
              {currentUser?.name?.charAt(0) || 'T'}
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-bold text-slate-800 edu-text-primary transition-colors duration-300">{currentUser?.name}</h3>
              <p className="text-slate-500 mb-2 flex items-center text-sm transition-colors duration-300"><Mail size={14} className="mr-2"/> {currentUser?.email}</p>
               <p className="text-slate-500 mb-4 flex items-center text-sm transition-colors duration-300"><MapPin size={14} className="mr-2"/> {currentUser?.address || 'Address not set'}</p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm mt-4 pt-4 border-t border-slate-50 edu-border-sm transition-colors duration-300">
                <div>
                  <p className="text-slate-400 text-xs font-semibold mb-1 transition-colors duration-300">Teaching Subjects</p>
                  <div className="flex flex-wrap gap-2">
                    {Array.isArray(currentUser?.subjects) ? currentUser.subjects.map((sub, i) => <span key={i} className="bg-purple-50 text-purple-700 dark:text-purple-400 px-2 py-1 rounded text-xs font-bold transition-colors duration-300">{sub}</span>) : currentUser?.subjects && <span className="bg-purple-50 text-purple-700 dark:text-purple-400 px-2 py-1 rounded text-xs font-bold transition-colors duration-300">{currentUser.subjects}</span>}
                  </div>
                </div>
                <div>
                  <button 
                    onClick={() => setScheduleModalOpen(true)}
                    className="flex items-center space-x-2 bg-violet-600 text-white px-4 py-2.5 rounded-lg text-xs font-bold hover:bg-violet-700 active:scale-95 transition-all duration-300 ease-in-out shadow-sm"
                  >
                    <Edit size={14} />
                    <span>Manage Schedule</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-bold text-slate-800 edu-text-primary mb-4 flex items-center transition-colors duration-300">
            <Users className="mr-2 text-purple-600 dark:text-purple-400" size={20} />
            My Students ({myStudents.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myStudents.length > 0 ? myStudents.map(student => (
              <div key={student.firestoreId} className="bg-white edu-card-bg p-4 rounded-xl border border-slate-100 edu-border-sm flex flex-col hover:shadow-md transition-all duration-300 ease-in-out group">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-3">
                    <div className="h-10 w-10 rounded-lg bg-violet-50 edu-chip-violet text-violet-600 dark:text-violet-400 flex items-center justify-center font-bold group-hover:bg-violet-600 group-hover:text-white transition-colors duration-300 ease-in-out">
                      {student?.name?.charAt(0) || 'S'}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800 edu-text-primary transition-colors duration-300">{student?.name}</p>
                      <p className="text-xs text-slate-500 edu-text-muted transition-colors duration-300">{student?.grade}</p>
                    </div>
                  </div>
                  <button onClick={() => handleMessageClick(student)} className="p-2 text-slate-400 edu-text-faint hover:text-violet-600 dark:hover:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-900/30 rounded-lg transition-all duration-300 active:scale-95">
                    <MessageSquare size={18} />
                  </button>
                </div>
                
                <div className="mt-2 pt-2 border-t border-slate-50 edu-border-sm text-xs space-y-2 transition-colors duration-300">
                  <div className="flex items-start text-slate-600 edu-text-secondary transition-colors duration-300">
                    <MapPin size={14} className="mr-2 mt-0.5 text-slate-400 edu-text-faint" />
                    <span className="font-medium">{student?.address || 'No address provided'}</span>
                  </div>
                   <div className="flex items-start text-slate-600 edu-text-secondary transition-colors duration-300">
                    <BookOpen size={14} className="mr-2 mt-0.5 text-slate-400 edu-text-faint" />
                    <span className="font-medium line-clamp-1">Enrolled: {Array.isArray(student?.enrolledSubjects) ? student.enrolledSubjects.join(', ') : (student?.enrolledSubjects || 'General')}</span>
                  </div>
                  
                  {student?.mode && (
                    <div className="flex items-center text-[10px] font-bold text-violet-600 dark:text-violet-400 bg-violet-50 edu-chip-violet p-1.5 rounded w-fit border border-violet-100 mt-2 transition-colors duration-300">
                      {student.mode === 'Online' && <Monitor size={12} className="mr-1.5"/>}
                      {student.mode === 'Offline' && <Building2 size={12} className="mr-1.5"/>}
                      {student.mode === 'Both' && <Layers size={12} className="mr-1.5"/>}
                      {student.mode} Student
                    </div>
                  )}
                </div>
              </div>
            )) : (
              <div className="col-span-full text-center py-12 bg-white edu-card-bg rounded-xl border border-dashed border-slate-200 edu-border transition-colors duration-300">
                <p className="text-slate-500 font-medium transition-colors duration-300">No students assigned yet</p>
              </div>
            )}
          </div>
        </div>
        
        <ScheduleModal 
          isOpen={scheduleModalOpen} 
          onClose={() => setScheduleModalOpen(false)} 
          user={currentUser} 
          isEditable={true} 
        />
        
        <MessageModal 
          isOpen={messageModalOpen} 
          onClose={() => setMessageModalOpen(false)} 
          currentUser={currentUser} 
          targetUser={targetStudent} 
          db={db}
          onSendPush={onSendPush}
        />
      </div>
    </FadeSlideTransition>
  );
};

const StudentDashboard = ({ currentUser, db, onSendPush }) => {
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [messageModalOpen, setMessageModalOpen] = useState(false);
  // Search & filter state for the unassigned tutor browse section
  const [tutorSearchQuery, setTutorSearchQuery] = useState('');   // FREE-TEXT: matches against tutor subjects
  const [modeFilter, setModeFilter] = useState('All');             // MODE FILTER: 'All' | 'Online' | 'Offline' | 'Both'
  
  const myTutor = db?.users?.find(u => u.id === currentUser?.assignedTutorId);
  
  const tutorRatings = db?.ratings?.filter(r => r.tutorId === myTutor?.id) || [];
  const avgRating = tutorRatings.length > 0 
    ? (tutorRatings.reduce((acc, curr) => acc + curr.stars, 0) / tutorRatings.length).toFixed(1) 
    : 'New';

  const myRating = tutorRatings.find(r => r.studentId === currentUser?.id)?.stars || 0;

  const handleRateTutor = async (stars) => {
    if (!myTutor) return;
    const existingRating = db?.ratings?.find(r => r.tutorId === myTutor.id && r.studentId === currentUser.id);
    
    if (existingRating) {
      await updateDoc(doc(getColRef('ratings'), existingRating.firestoreId), { stars });
    } else {
      await addDoc(getColRef('ratings'), {
        tutorId: myTutor.id, 
        studentId: currentUser.id, 
        stars 
      });
    }
  };

  const handleRequestTutor = async (tutor) => {
    await addDoc(getColRef('requests'), {
      studentId: currentUser.id,
      studentName: currentUser.name,
      tutorId: tutor.id,
      tutorName: tutor.name,
      status: 'Pending',
      timestamp: Date.now()
    });
  };

  return (
    <FadeSlideTransition>
      <div className="space-y-8">
        <h2 className="text-2xl font-bold text-slate-800 edu-text-primary transition-colors duration-300">Student Portal</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-1 bg-white edu-card-bg p-6 rounded-xl shadow-sm border border-slate-100 edu-border-sm text-center h-fit transition-all duration-300 ease-in-out">
            <div className="h-24 w-24 bg-violet-100 edu-chip-violet rounded-xl flex items-center justify-center text-violet-600 dark:text-violet-400 text-3xl font-bold mx-auto mb-4 border-4 border-white shadow-sm transition-colors duration-300">
              {currentUser?.name?.charAt(0) || 'S'}
            </div>
            <h3 className="text-xl font-bold text-slate-800 edu-text-primary transition-colors duration-300">{currentUser?.name}</h3>
            <p className="text-slate-500 text-sm mb-1 transition-colors duration-300">{currentUser?.email}</p>
            <p className="text-slate-400 text-xs mb-4 flex items-center justify-center font-medium transition-colors duration-300"><MapPin size={10} className="mr-1"/>{currentUser?.address || 'No address'}</p>
            
            <div className="inline-block bg-violet-50 edu-chip-violet px-4 py-1.5 rounded-md text-sm font-bold text-violet-700 dark:text-violet-400 mb-4 transition-colors duration-300">
              {currentUser?.grade}
            </div>
            
            <div className="text-left bg-slate-50/50 edu-elevated-bg p-3 rounded-lg text-xs transition-colors duration-300">
              <p className="font-semibold text-slate-600 edu-text-secondary mb-1 transition-colors duration-300">Enrolled Subjects:</p>
              <div className="flex flex-wrap gap-2">
                {Array.isArray(currentUser?.enrolledSubjects) && currentUser.enrolledSubjects.length > 0 
                  ? currentUser.enrolledSubjects.map((sub, i) => <span key={i} className="bg-white edu-card-bg text-slate-700 edu-text-secondary border border-slate-200 edu-border px-2 py-1 rounded text-xs font-medium">{sub}</span>) 
                  : <span className="text-slate-400 italic text-xs">Not set</span>}
              </div>
            </div>
          </div>

          <div className="md:col-span-2 bg-white edu-card-bg p-6 rounded-xl shadow-sm border border-slate-100 edu-border-sm flex flex-col justify-center transition-colors duration-300">
            <h3 className="text-lg font-bold text-slate-800 edu-text-primary mb-4 flex items-center transition-colors duration-300">
               <GraduationCap className="mr-2 text-violet-600 dark:text-violet-400" size={20} />
               My Assigned Tutor
            </h3>
            
            {myTutor ? (
              <div className="flex flex-col sm:flex-row items-start space-y-4 sm:space-y-0 sm:space-x-6 p-4 bg-slate-50/50 edu-elevated-bg rounded-xl border border-slate-100 edu-border-sm transition-colors duration-300">
                <div className="h-16 w-16 rounded-xl bg-purple-100 edu-chip-purple text-purple-600 dark:text-purple-400 flex-shrink-0 flex items-center justify-center font-bold text-xl relative group transition-colors duration-300">
                  {myTutor?.name?.charAt(0) || 'T'}
                  <div className="absolute -bottom-2 -right-2 bg-white edu-card-bg px-1.5 py-0.5 rounded-md shadow-sm border border-purple-100 flex items-center text-[10px] font-bold text-slate-700 edu-text-secondary transition-colors duration-300">
                    <Star size={10} className="text-yellow-400 fill-current mr-0.5" />
                    {avgRating}
                  </div>
                </div>
                <div className="flex-1 w-full">
                  <div className="flex justify-between items-start">
                    <div>
                        <h4 className="font-bold text-slate-800 edu-text-primary text-lg transition-colors duration-300">{myTutor?.name}</h4>
                        <div className="flex items-center space-x-2 text-sm text-slate-500 edu-text-muted mb-2 transition-colors duration-300">
                           <Briefcase size={14} />
                           <span className="font-medium">{Array.isArray(myTutor?.subjects) ? myTutor.subjects.join(', ') : (myTutor?.subjects || 'General')}</span>
                        </div>
                    </div>
                    <div className="bg-white edu-card-bg px-2 py-1 rounded border border-slate-200 edu-border text-xs font-bold text-slate-500 edu-text-muted transition-colors duration-300">
                      Active
                    </div>
                  </div>
                  
                  <div className="mt-2 mb-4 space-y-2">
                     <p className="text-slate-600 text-sm transition-colors duration-300 font-medium">{myTutor?.bio}</p>
                     <div className="flex items-center text-xs text-violet-600 dark:text-violet-400 bg-violet-50 edu-chip-violet p-2 rounded w-fit transition-colors duration-300">
                        <Layers size={14} className="mr-2" />
                        <span className="font-semibold">Teaches: {Array.isArray(myTutor?.targetGrades) ? myTutor.targetGrades.join(', ') : (myTutor?.targetGrades || 'All grades')}</span>
                     </div>
                     {myTutor?.mode && (
                       <div className="flex items-center text-xs font-bold text-teal-700 dark:text-teal-400 bg-teal-50 edu-chip-teal p-2 rounded w-fit mt-1 border border-teal-100 transition-colors duration-300">
                          {myTutor.mode === 'Online' && <Monitor size={14} className="mr-2"/>}
                          {myTutor.mode === 'Offline' && <Building2 size={14} className="mr-2"/>}
                          {myTutor.mode === 'Both' && <Layers size={14} className="mr-2"/>}
                          <span>{myTutor.mode} Teaching</span>
                       </div>
                     )}
                  </div>

                  <div className="mb-4">
                    <p className="text-xs font-semibold text-slate-400 edu-text-faint mb-1 transition-colors duration-300">Rate your tutor:</p>
                    <div className="flex space-x-1">
                      {[1, 2, 3, 4, 5].map(star => (
                        <button 
                          key={star}
                          onClick={() => handleRateTutor(star)}
                          className="hover:scale-110 transition-transform duration-200 focus:outline-none"
                        >
                          <Star 
                            size={18} 
                            className={`${star <= myRating ? 'text-yellow-400 fill-current' : 'text-slate-200 edu-empty-star'} transition-colors duration-300`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  <div className="flex space-x-3">
                    <button 
                      onClick={() => setMessageModalOpen(true)}
                      className="flex-1 bg-violet-600 text-white px-4 py-2.5 rounded-lg hover:bg-violet-700 text-sm font-bold active:scale-95 transition-all duration-300 ease-in-out shadow-sm"
                    >
                      Send Message
                    </button>
                    <button 
                      onClick={() => setScheduleModalOpen(true)}
                      className="flex-1 bg-white edu-card-bg border border-slate-200 edu-border text-slate-700 edu-text-secondary px-4 py-2.5 rounded-lg hover:bg-slate-50 edu-hover text-sm font-bold active:scale-95 transition-all duration-300 ease-in-out"
                    >
                      View Schedule
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* No-tutor notice banner — amber functional color */}
                <div className="text-center py-10 bg-amber-50 edu-chip-amber rounded-xl border border-amber-100 shadow-sm transition-colors duration-300">
                  <div className="mx-auto bg-amber-100 edu-chip-amber w-12 h-12 rounded-full flex items-center justify-center mb-3 text-amber-600 dark:text-amber-500 transition-colors duration-300">
                    <Briefcase size={24} />
                  </div>
                  <p className="text-amber-800 dark:text-amber-500 font-bold transition-colors duration-300">No tutor assigned</p>
                  <p className="text-amber-700 dark:text-amber-600 text-sm mt-1 px-8 font-medium transition-colors duration-300">Your account is pending assignment. Browse available educators below.</p>
                </div>

                {/* ── TUTOR BROWSER ─────────────────────────────────────────────── */}
                <div className="bg-slate-50/50 edu-elevated-bg p-6 rounded-xl border border-slate-100 edu-border-sm transition-colors duration-300">
                  <h4 className="font-bold text-slate-800 edu-text-primary mb-5 text-sm transition-colors duration-300">Available Instructors</h4>

                  {/* ── SEARCH + FILTER CONTROLS ── */}
                  <div className="flex flex-col gap-3 mb-6">

                    {/* Subject search — PRIMARY violet focus ring */}
                    <div className="relative">
                      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 edu-text-faint pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Search by subject (e.g. Math, Physics)…"
                        value={tutorSearchQuery}
                        onChange={e => setTutorSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 bg-white edu-card-bg border border-slate-200 edu-border rounded-xl text-xs font-medium text-slate-700 edu-text-secondary placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all duration-300"
                      />
                      {/* Clear button — only shown when there is a query */}
                      {tutorSearchQuery && (
                        <button
                          onClick={() => setTutorSearchQuery('')}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 edu-text-faint hover:text-slate-600 dark:hover:text-slate-200 edu-text-xfaint transition-colors"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    {/* Mode filter pills — 'All' | 'Online' | 'Offline' | 'Both'
                        Active pill: PRIMARY violet-600 fill
                        Inactive pill: BASE slate border + hover */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold text-slate-400 edu-text-faint uppercase tracking-wider mr-1">Mode:</span>
                      {['All', 'Online', 'Offline', 'Both'].map(mode => (
                        <button
                          key={mode}
                          onClick={() => setModeFilter(mode)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all duration-200 border ${
                            modeFilter === mode
                              ? 'bg-violet-600 border-violet-600 text-white shadow-sm shadow-violet-500/20'    // PRIMARY active
                              : 'bg-white edu-card-bg border-slate-200 edu-border text-slate-500 edu-text-muted hover:border-violet-400 dark:hover:border-violet-600 hover:text-violet-600 dark:hover:text-violet-400'  // BASE inactive
                          }`}
                        >
                          {mode === 'Online'  && <Monitor  size={11} />}
                          {mode === 'Offline' && <Building2 size={11} />}
                          {mode === 'Both'    && <Layers    size={11} />}
                          {mode === 'All'     && <Filter    size={11} />}
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* ── FILTERED TUTOR GRID ── */}
                  {(() => {
                    // --- FILTER LOGIC ---
                    // 1. Start with all tutors
                    // 2. Apply subject search: query words must appear in at least one of the tutor's subjects (case-insensitive)
                    // 3. Apply mode filter: skip if modeFilter !== 'All' and tutor's mode doesn't match
                    const query = tutorSearchQuery.trim().toLowerCase();

                    const filteredTutors = (db?.users?.filter(u => u.role === 'tutor') || []).filter(tutor => {
                      // Subject filter
                      if (query) {
                        const tutorSubjects = (
                          Array.isArray(tutor?.subjects)
                            ? tutor.subjects
                            : (tutor?.subjects ? tutor.subjects.split(',').map(s => s.trim()) : [])
                        ).map(s => s.toLowerCase());

                        // Match if any tutor subject contains the search query as a substring
                        const subjectMatch = tutorSubjects.some(s => s.includes(query));
                        if (!subjectMatch) return false;
                      }

                      // Mode filter
                      if (modeFilter !== 'All') {
                        // 'Both' mode tutors should appear under any mode filter
                        // A tutor whose mode is 'Both' is available for Online and Offline
                        if (tutor?.mode === 'Both') {
                          // Only exclude if modeFilter is 'Both' and tutor mode isn't 'Both' — handled below
                        } else if (tutor?.mode !== modeFilter) {
                          return false;
                        }
                      }

                      return true;
                    });

                    // Pre-compute per-tutor average rating from db.ratings
                    const getTutorAvgRating = (tutorId) => {
                      const ratings = db?.ratings?.filter(r => r.tutorId === tutorId) || [];
                      if (ratings.length === 0) return null;
                      const avg = ratings.reduce((acc, r) => acc + r.stars, 0) / ratings.length;
                      return avg.toFixed(1);
                    };

                    const hasAnyRequest = db?.requests?.some(r => r.studentId === currentUser.id && r.status === 'Pending');

                    return (
                      <>
                        {/* Result count label */}
                        <p className="text-[11px] font-semibold text-slate-400 edu-text-faint mb-4 transition-colors duration-300">
                          {filteredTutors.length === 0
                            ? 'No tutors match your search.'
                            : `${filteredTutors.length} instructor${filteredTutors.length !== 1 ? 's' : ''} found`}
                        </p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {filteredTutors.map(tutor => {
                            const isRequested = db?.requests?.some(r => r.studentId === currentUser.id && r.tutorId === tutor.id && r.status === 'Pending');
                            const avgRating = getTutorAvgRating(tutor.id);
                            const tutorSubjects = Array.isArray(tutor?.subjects)
                              ? tutor.subjects
                              : (tutor?.subjects ? tutor.subjects.split(',').map(s => s.trim()) : []);
                            // Round avg to nearest integer for star fill display
                            const filledStars = avgRating ? Math.round(parseFloat(avgRating)) : 0;

                            return (
                              <div key={tutor.firestoreId} className="bg-white edu-card-bg p-5 rounded-xl border border-slate-200 edu-border flex flex-col justify-between hover:shadow-md hover:border-violet-200 dark:hover:border-violet-800/40 transition-all duration-300 ease-in-out">
                                <div className="mb-4">

                                  {/* ── TUTOR HEADER ROW ── */}
                                  <div className="flex justify-between items-start mb-3">
                                    <div className="flex items-center gap-3">
                                      {/* Avatar — PRIMARY violet tint */}
                                      <div className="h-11 w-11 bg-violet-50 edu-chip-violet text-violet-600 dark:text-violet-400 rounded-xl flex items-center justify-center font-bold text-lg shadow-sm transition-colors duration-300">
                                        {tutor?.name?.charAt(0) || 'T'}
                                      </div>
                                      <div>
                                        <h5 className="font-bold text-slate-800 edu-text-primary text-sm transition-colors duration-300">{tutor?.name}</h5>
                                        <p className="text-[10px] font-semibold text-slate-500 edu-text-muted mt-0.5 flex items-center gap-1 transition-colors duration-300">
                                          <MapPin size={10}/>{tutor?.address || 'Anywhere'}
                                        </p>
                                      </div>
                                    </div>
                                    {/* Mode badge — SECONDARY teal tint */}
                                    {tutor?.mode && (
                                      <span className="text-[10px] font-bold bg-teal-50 edu-chip-teal text-teal-600 dark:text-teal-400 px-2 py-1 rounded-lg border border-teal-100 flex items-center gap-1 transition-colors duration-300">
                                        {tutor.mode === 'Online'  && <Monitor   size={10} />}
                                        {tutor.mode === 'Offline' && <Building2 size={10} />}
                                        {tutor.mode === 'Both'    && <Layers    size={10} />}
                                        {tutor.mode}
                                      </span>
                                    )}
                                  </div>

                                  {/* ── STAR RATING ROW ──
                                      Yellow stars for rating, BASE slate for empty stars.
                                      Shows numeric average alongside filled stars. */}
                                  <div className="flex items-center gap-2 mb-3">
                                    <div className="flex items-center gap-0.5">
                                      {[1, 2, 3, 4, 5].map(star => (
                                        <Star
                                          key={star}
                                          size={13}
                                          className={star <= filledStars
                                            ? 'text-yellow-400 fill-current'          // rated star — always yellow
                                            : 'text-slate-200 edu-empty-star'}   // empty star — BASE slate
                                        />
                                      ))}
                                    </div>
                                    {avgRating !== null ? (
                                      <span className="text-[11px] font-bold text-slate-600 edu-text-secondary transition-colors duration-300">
                                        {avgRating}
                                        <span className="font-medium text-slate-400 edu-text-faint ml-0.5">
                                          / 5
                                        </span>
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-semibold text-slate-400 edu-text-faint italic transition-colors duration-300">No ratings yet</span>
                                    )}
                                  </div>

                                  {/* Bio */}
                                  <p className="text-xs text-slate-600 edu-text-secondary mb-3 line-clamp-2 font-medium leading-relaxed transition-colors duration-300">
                                    {tutor?.bio || 'Professional educator ready to assist in academic excellence.'}
                                  </p>

                                  {/* Subject tags — highlight matching subject when query is active */}
                                  <div className="flex flex-wrap gap-1.5">
                                    {tutorSubjects.map((sub, i) => {
                                      // Highlight the tag if it matches the current search query — PRIMARY violet tint
                                      const isMatch = query && sub.toLowerCase().includes(query);
                                      return (
                                        <span
                                          key={i}
                                          className={`text-[10px] font-bold px-2 py-1 rounded transition-colors duration-300 ${
                                            isMatch
                                              ? 'bg-violet-100 border border-violet-300 text-violet-700 dark:text-violet-300'  // matching subject — PRIMARY highlight
                                              : 'bg-slate-50 border border-slate-200 edu-border text-slate-600 edu-text-secondary'              // non-matching — BASE
                                          }`}
                                        >
                                          {sub}
                                        </span>
                                      );
                                    })}
                                  </div>
                                </div>

                                {/* Request button — PRIMARY violet / amber pending / BASE disabled */}
                                <button
                                  onClick={() => handleRequestTutor(tutor)}
                                  disabled={hasAnyRequest}
                                  className={`w-full py-2.5 rounded-lg font-bold text-xs transition-all duration-300 ease-in-out ${
                                    isRequested
                                      ? 'bg-amber-100 text-amber-700 dark:text-amber-400 cursor-default'        // already requested — amber warning
                                      : hasAnyRequest
                                      ? 'bg-slate-100 edu-elevated-bg text-slate-400 edu-text-faint cursor-not-allowed'       // another request pending — BASE disabled
                                      : 'bg-violet-600 text-white hover:bg-violet-700 active:scale-95 shadow-sm shadow-violet-500/20' // available — PRIMARY violet
                                  }`}
                                >
                                  {isRequested ? 'Request Pending…' : 'Request Assistance'}
                                </button>
                              </div>
                            );
                          })}
                        </div>

                        {/* Empty state when filters return nothing */}
                        {filteredTutors.length === 0 && (
                          <div className="flex flex-col items-center justify-center py-12 text-center">
                            <div className="h-14 w-14 bg-slate-100 edu-elevated-bg rounded-2xl flex items-center justify-center mb-4 text-slate-300 edu-text-faint transition-colors duration-300">
                              <Search size={26} />
                            </div>
                            <p className="text-slate-500 font-semibold text-sm mb-1 transition-colors duration-300">No tutors found</p>
                            <p className="text-slate-400 text-xs font-medium transition-colors duration-300">
                              Try a different subject or change the mode filter.
                            </p>
                            <button
                              onClick={() => { setTutorSearchQuery(''); setModeFilter('All'); }}
                              className="mt-4 text-xs font-bold text-violet-600 dark:text-violet-400 hover:underline transition-colors"
                            >
                              Clear all filters
                            </button>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        </div>
        
        <ScheduleModal 
          isOpen={scheduleModalOpen} 
          onClose={() => setScheduleModalOpen(false)} 
          user={myTutor} 
          isEditable={false} 
        />

        <MessageModal 
          isOpen={messageModalOpen} 
          onClose={() => setMessageModalOpen(false)} 
          currentUser={currentUser} 
          targetUser={myTutor} 
          db={db}
          onSendPush={onSendPush}
        />
      </div>
    </FadeSlideTransition>
  );
};

// --- MAIN APP COMPONENT ---
export default function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      // Unique build identifier. Incrementing this (or on a fresh install)
      // triggers the onboarding slides + login flow automatically.
      const currentBuild = '20260531-2316';
      const savedBuild = localStorage.getItem('edumanage_build_id');
      if (savedBuild !== currentBuild) {
        localStorage.removeItem('edumanage_current_user');
        localStorage.removeItem('edumanage_has_onboarded');
        localStorage.setItem('edumanage_build_id', currentBuild);
        return null;
      }
      const saved = localStorage.getItem('edumanage_current_user');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const [db, setDb] = useState(EMPTY_DB);
  const [view, setView] = useState('splash'); 
  const [targetView, setTargetView] = useState(null); 
  const [selectedRole, setSelectedRole] = useState(null); 
  const [activeSection, setActiveSection] = useState('dashboard');
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Safety timeout — if Firestore never responds (WebView network issue, first launch)
  // force-unblock after 6 seconds so the app always shows something.
  useEffect(() => {
    const t = setTimeout(() => setIsLoading(false), 6000);
    return () => clearTimeout(t);
  }, []);

  // Sync session state changes to localStorage
  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem('edumanage_current_user', JSON.stringify(currentUser));
        localStorage.setItem('edumanage_user_email', currentUser.email);
      } else {
        localStorage.removeItem('edumanage_current_user');
        localStorage.removeItem('edumanage_user_email');
      }
    } catch (e) {}
  }, [currentUser]);

  // NOTE: theme state is now managed entirely by ThemeProvider / ThemeContext above.
  // The old [theme, setTheme] useState and its two useEffects have been removed.

  const prevMessageIdsRef      = useRef(new Set());
  const prevRequestIdsRef      = useRef(new Set());
  const prevAssignedTutorIdRef = useRef(undefined);
  // Tracks whether the first scan for messages/requests has completed.
  // A user with 0 existing messages would keep prevMessageIdsRef.size===0,
  // making every subsequent message look like an "initial load" and suppressing it.
  const msgScanDoneRef = useRef(false);
  const reqScanDoneRef = useRef(false);

  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) { await signInWithCustomToken(auth, __initial_auth_token); } 
        else { await signInAnonymously(auth); }
      } catch(e) {}
    };
    initAuth();
    const unsubscribeAuth = onAuthStateChanged(auth, setUser);
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!user) return;
    const collections = ['users', 'transactions', 'complaints', 'feedbacks', 'messages', 'ratings', 'followups', 'requests'];
    const unsubscribes = collections.map(colName => 
      onSnapshot(getColRef(colName), (snapshot) => {
        const data = snapshot.docs.map(doc => ({ ...doc.data(), firestoreId: doc.id }));
        setDb(prev => ({ ...prev, [colName]: data }));
        setIsLoading(false);
      }, () => setIsLoading(false))
    );
    return () => unsubscribes.forEach(unsub => unsub());
  }, [user]);

  // Decides whether to route to the onboarding flow, login screen, or directly to the dashboard
  useEffect(() => {
    if (currentUser) {
      setTargetView('app');
    } else if (!isLoading && targetView === null) {
      try {
        const hasOnboarded = localStorage.getItem('edumanage_has_onboarded');
        setTargetView(hasOnboarded ? 'role-selection' : 'onboarding');
      } catch (e) { setTargetView('role-selection'); }
    }
  }, [isLoading, currentUser, targetView]);

  // Sync user profile updates from database
  useEffect(() => {
    if (!isLoading && currentUser && db.users.length > 0) {
      const syncedUser = db.users.find(u => u.id === currentUser.id);
      if (syncedUser) {
        if (JSON.stringify(syncedUser) !== JSON.stringify(currentUser)) {
          setCurrentUser(syncedUser);
        }
      } else {
        // Account deleted from database — force logout
        setCurrentUser(null);
        setSelectedRole(null);
        setView('role-selection');
      }
    }
  }, [isLoading, db.users, currentUser]);

  const handleSplashFinish = () => setView(targetView || 'role-selection');

  // ==========================================================================
  // NOTIFICATION SYSTEM — Android System Tray + Desktop
  // ==========================================================================
  //
  // Android Chrome REQUIRES a real Service Worker (sw.js) served at the same
  // origin as the page. The SW must be a physical file — blob: URLs, inline
  // scripts, and new Notification() all fail on Android.
  //
  // ARCHITECTURE:
  //
  //  1. SW Registration (on mount, once):
  //     Register /sw.js. Store the ServiceWorkerRegistration in swRegRef.
  //     If already registered/active, reuse the existing registration.
  //     Works on HTTP localhost and HTTPS (required for production Android).
  //
  //  2. sendAppNotification(title, body):
  //     A. ALWAYS show in-app toast (guaranteed, no permission needed)
  //     B. If permission === 'granted' and SW is ready:
  //        → reg.showNotification() → appears in Android notification panel ✓
  //     C. If no SW (desktop fallback):
  //        → new Notification() → desktop system notification ✓
  //
  //  3. Permission request:
  //     Must be called from a user click (button onClick). Android Chrome
  //     ignores requestPermission() called outside a user gesture.
  //
  //  WHAT THIS ACHIEVES:
  //  - Android (installed PWA or tab open): notification panel + in-app toast
  //  - Android (tab in background): notification panel (SW handles it)
  //  - Desktop Chrome/Edge/Firefox: OS notification + in-app toast
  //  - No SW / no permission: in-app toast always fires as fallback
  // ==========================================================================

  const [notifPermission, setNotifPermission] = useState(() => {
    try { return typeof window.Notification !== 'undefined' ? window.Notification.permission : 'unsupported'; }
    catch { return 'unsupported'; }
  });
  const [showNotifBanner, setShowNotifBanner] = useState(false);
  const [swStatus, setSwStatus]               = useState('pending'); // 'pending'|'ready'|'failed'
  const swRegRef                               = useRef(null);

  // In-app toast queue — always fires, no permission required
  const [toasts, setToasts]   = useState([]);
  const toastIdRef             = useRef(0);
  const toastTimersRef         = useRef({});

  // ── Step 1: Resolve SW registration on mount ────────────────────────────
  // For an INSTALLED PWA the SW is already registered from a previous session.
  // getRegistration() returns the existing registration IMMEDIATELY — no hanging,
  // no re-registration needed. This is the key fix for installed PWA notifications.
  useEffect(() => {
    const origin = window.location.origin || '';
    const isLocalOrHybrid = 
      window.Capacitor || 
      origin.indexOf('localhost') !== -1 || 
      origin.indexOf('127.0.0.1') !== -1 || 
      origin.indexOf('192.168.') !== -1 || 
      origin.startsWith('capacitor://') || 
      origin.startsWith('file://') || 
      navigator.userAgent.indexOf('Electron') !== -1;

    if (isLocalOrHybrid) {
      setSwStatus('failed');
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          for (let registration of registrations) {
            registration.unregister();
          }
        }).catch(() => {});
      }
      return;
    }

    if (!('serviceWorker' in navigator)) {
      setSwStatus('failed');
      return;
    }

    const resolveRegistration = async () => {
      try {
        // 1. Check if a SW is already controlling this page (installed PWA)
        const existing = await navigator.serviceWorker.getRegistration('/');
        if (existing) {
          // SW already registered — wait for it to be active if it isn't yet
          if (existing.active) {
            swRegRef.current = existing;
            setSwStatus('ready');
            return;
          }
          // Waiting or installing — wait for it to activate (max 4s)
          await Promise.race([
            new Promise(resolve => {
              const sw = existing.installing || existing.waiting;
              if (!sw) { resolve(); return; }
              sw.addEventListener('statechange', function h(e) {
                if (e.target.state === 'activated') { sw.removeEventListener('statechange', h); resolve(); }
              });
            }),
            new Promise(resolve => setTimeout(resolve, 4000)),
          ]);
          swRegRef.current = existing;
          setSwStatus('ready');
          return;
        }

        // 2. No existing SW — fresh install of sw.js
        const reg = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
          updateViaCache: 'none',
        });

        // Wait for it to activate (max 5s) — don't block the app
        await Promise.race([
          new Promise(resolve => {
            if (reg.active) { resolve(); return; }
            const sw = reg.installing || reg.waiting;
            if (!sw) { resolve(); return; }
            sw.addEventListener('statechange', function h(e) {
              if (e.target.state === 'activated') { sw.removeEventListener('statechange', h); resolve(); }
            });
          }),
          new Promise(resolve => setTimeout(resolve, 5000)),
        ]);

        swRegRef.current = reg;
        setSwStatus('ready');
      } catch {
        setSwStatus('failed');
      }
    };

    resolveRegistration();
  }, []);

  // ── Step 2: Send user session to SW + register Periodic Background Sync ─────
  //
  // HOW BACKGROUND NOTIFICATIONS WORK (no server, no Blaze plan needed):
  //
  //  When app IS open:
  //    Firestore listeners detect new messages → sendAppNotification() → toast + SW showNotification()
  //
  //  When app is CLOSED (installed PWA on Android Chrome):
  //    The browser wakes the SW periodically via Periodic Background Sync.
  //    The SW calls the Firestore REST API directly (no server needed) to check
  //    for messages newer than the last one it already notified about.
  //    If it finds new ones → showNotification() → Android notification panel.
  //
  //  The SW needs two things to do this autonomously:
  //    1. The user's Firestore credentials (userId, projectId, appId, authToken)
  //    2. The timestamp of the last message it already showed
  //
  //  Both are stored in the SW via Cache API so they survive SW restarts.
  //  We send fresh credentials every time the app opens (postMessage to SW).
  //
  //  IMPORTANT: Periodic Background Sync only works on Chrome Android for
  //  installed PWAs (added to home screen). The browser controls the actual
  //  wakeup interval — requesting 5 minutes but browser may stretch to ~15-30min.
  //  This is a platform limitation, not a code limitation.

  // Send user credentials to SW whenever user logs in or SW becomes ready
  useEffect(() => {
    if (!currentUser?.id) return;
    if (swStatus !== 'ready') return;

    const sendSessionToSW = async () => {
      try {
        const reg = swRegRef.current || await navigator.serviceWorker.getRegistration('/');
        if (!reg?.active) return;

        // Get the current Firebase Auth ID token for Firestore REST API calls
        const idToken = await auth.currentUser?.getIdToken?.() || null;

        reg.active.postMessage({
          type:      'SET_SESSION',
          userId:    currentUser.id,
          projectId: 'edumanage-a7524',
          appId:     appId,
          idToken,   // used by SW to authenticate Firestore REST calls
        });
      } catch { /* SW not available — foreground notifications still work */ }
    };

    sendSessionToSW();

    // Refresh the token every 55 minutes (Firebase tokens expire after 60min)
    const tokenRefreshInterval = setInterval(sendSessionToSW, 55 * 60 * 1000);
    return () => clearInterval(tokenRefreshInterval);
  }, [currentUser?.id, swStatus]);

  // Register Periodic Background Sync once SW is ready + permission granted
  useEffect(() => {
    if (swStatus !== 'ready') return;
    if (typeof window.Notification === 'undefined' || window.Notification.permission !== 'granted') return;

    const registerPeriodicSync = async () => {
      try {
        const reg = swRegRef.current || await navigator.serviceWorker.getRegistration('/');
        if (!reg) return;

        // Check if Periodic Background Sync is supported (Chrome Android only)
        if (!('periodicSync' in reg)) return;

        // Request the minimum interval — browser may grant longer intervals
        // (typically 5–30 minutes depending on site engagement score)
        await reg.periodicSync.register('edumanage-check-messages', {
          minInterval: 5 * 60 * 1000, // request every 5 minutes
        });
      } catch { /* Periodic sync not supported or permission denied — fine */ }
    };

    registerPeriodicSync();
  }, [swStatus, notifPermission]);

  // Clear SW session on logout so it stops checking for that user
  useEffect(() => {
    if (currentUser) return;
    const clearSession = async () => {
      try {
        const reg = await navigator.serviceWorker.getRegistration?.('/');
        if (reg?.active) reg.active.postMessage({ type: 'CLEAR_SESSION' });
      } catch {}
    };
    clearSession();
  }, [currentUser?.id]);

  // ==========================================================================
  // ONESIGNAL — Free background push notifications (app fully closed)
  // ==========================================================================
  //
  // WHY THIS IS NEEDED:
  //  When the app is closed, all JavaScript stops. The Firestore listeners
  //  and the Service Worker periodic sync cannot run. The ONLY way to wake
  //  a closed Android app is a push server. OneSignal provides this FREE
  //  (no credit card, up to 10,000 devices).
  //
  // HOW THIS WORKS (no server needed):
  //  1. When the recipient opens the app, OneSignal registers their device
  //     and saves the unique "Player ID" to their Firestore user document.
  //  2. When the sender taps Send, their device looks up the recipient's
  //     Player ID from Firestore and calls OneSignal's REST API directly.
  //  3. OneSignal delivers the push to the recipient's device even when
  //     the app is completely closed.
  //
  // SETUP (one time, takes ~5 minutes):
  //  1. Sign up FREE at https://onesignal.com → "New App/Website"
  //  2. Choose "Web Push" platform
  //  3. For "Site URL" enter your deployed HTTPS domain
  //     (or http://localhost for testing)
  //  4. Copy your "App ID" and "REST API Key" from:
  //     Dashboard → Settings → Keys & IDs
  //  5. Paste them below replacing the placeholder strings
  //  6. Download OneSignalSDKWorker.js from your OneSignal dashboard
  //     and place it at the ROOT of your web server (next to sw.js)
  //
  // ==========================================================================

  // ── OneSignal config — paste your values from onesignal.com ──────────────
  const ONESIGNAL_APP_ID   = import.meta.env.VITE_ONESIGNAL_APP_ID || 'YOUR_ONESIGNAL_APP_ID';
  const ONESIGNAL_REST_KEY = import.meta.env.VITE_ONESIGNAL_REST_KEY || 'YOUR_ONESIGNAL_REST_KEY';
  const oneSignalReadyRef  = useRef(false);

  // ── Load OneSignal SDK and initialise ─────────────────────────────────────
  useEffect(() => {
    // Skip if not configured yet
    if (ONESIGNAL_APP_ID === 'YOUR_ONESIGNAL_APP_ID') return;
    // Skip if already loaded
    if (window.OneSignal || document.getElementById('onesignal-sdk')) return;

    const script = document.createElement('script');
    script.id  = 'onesignal-sdk';
    script.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
    script.async = true;
    script.onload = () => {
      window.OneSignalDeferred = window.OneSignalDeferred || [];
      window.OneSignalDeferred.push(async (OneSignal) => {
        try {
          await OneSignal.init({
            appId: ONESIGNAL_APP_ID,
            // Ask for permission automatically when the user first opens the app
            // This is what shows the NATIVE Android OS permission dialog
            promptOptions: {
              slidedown: {
                prompts: [{
                  type: 'push',
                  autoPrompt: true,
                  text: {
                    actionMessage:   'EduManage needs permission to send you message alerts.',
                    acceptButton:    'Allow',
                    cancelButton:    'Later',
                  },
                  delay: { pageViews: 1, timeDelay: 3 },
                }],
              },
            },
            welcomeNotification: {
              title:   '🎓 EduManage',
              message: "Notifications are on! You'll be alerted for new messages.",
            },
          });
          oneSignalReadyRef.current = true;
        } catch { /* OneSignal init failed — SW/in-app toasts still work */ }
      });
    };
    document.head.appendChild(script);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Save OneSignal Player ID to current user's Firestore document ──────────
  // The Player ID is how we target a specific device when sending a push.
  // We save it here so that when anyone sends a message to this user, they
  // can look up the ID and call the OneSignal API to push to this device.
  const oneSignalPlayerIdSavedRef = useRef(false);
  useEffect(() => {
    if (!currentUser?.id) return;
    if (ONESIGNAL_APP_ID === 'YOUR_ONESIGNAL_APP_ID') return;
    if (oneSignalPlayerIdSavedRef.current) return;

    const savePlayerId = async () => {
      try {
        // Wait for OneSignal SDK to be ready (up to 8 seconds)
        let attempts = 0;
        while (!window.OneSignal && attempts < 16) {
          await new Promise(r => setTimeout(r, 500));
          attempts++;
        }
        if (!window.OneSignal) return;

        const playerId = await window.OneSignal.getUserId?.();
        if (!playerId) return;

        // Save to the user's Firestore document
        const usersRef = getColRef('users');
        const q        = query(usersRef, where('id', '==', currentUser.id));
        const snap     = await getDocs(q);
        if (!snap.empty) {
          await updateDoc(snap.docs[0].ref, { oneSignalPlayerId: playerId });
          oneSignalPlayerIdSavedRef.current = true;
        }
      } catch { /* Non-fatal — notifications still work while app is open */ }
    };

    // Slight delay to let OneSignal finish registering
    const t = setTimeout(savePlayerId, 3000);
    return () => clearTimeout(t);
  }, [currentUser?.id, notifPermission]); // re-run after permission is granted

  // Reset on logout so next user gets their ID saved
  useEffect(() => {
    if (!currentUser) oneSignalPlayerIdSavedRef.current = false;
  }, [currentUser?.id]);

  // ── sendOneSignalPush — called by sender to wake up recipient's device ─────
  // This is client-triggered push: the SENDER'S device calls the OneSignal
  // REST API to deliver a push to the RECIPIENT'S device, even when closed.
  const sendOneSignalPush = useCallback(async (recipientUserId, title, body) => {
    if (ONESIGNAL_REST_KEY === 'YOUR_ONESIGNAL_REST_KEY') return;
    if (!recipientUserId) return;
    try {
      // Look up the recipient's Player ID from Firestore
      const usersRef = getColRef('users');
      const q        = query(usersRef, where('id', '==', recipientUserId));
      const snap     = await getDocs(q);
      if (snap.empty) return;

      const playerId = snap.docs[0].data().oneSignalPlayerId;
      if (!playerId) return; // recipient hasn't enabled notifications yet

      // Call OneSignal REST API from the sender's browser — no server needed
      await fetch('https://onesignal.com/api/v1/notifications', {
        method: 'POST',
        headers: {
          'Content-Type':  'application/json',
          'Authorization': `Basic ${ONESIGNAL_REST_KEY}`,
        },
        body: JSON.stringify({
          app_id:              ONESIGNAL_APP_ID,
          include_player_ids: [playerId],
          headings:            { en: title },
          contents:            { en: body  },
          android_channel_id:  'edumanage_messages',
          priority:            10,
          ttl:                 86400, // expire after 24h if device unreachable
          url:                 window.location.origin,
        }),
      });
    } catch { /* Network error — in-app toast already shown */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── showToast: always-on in-app notification card ────────────────────────
  const showToast = useCallback((title, body) => {
    const id = ++toastIdRef.current;
    setToasts(prev => [...prev.slice(-2), { id, title, body }]);
    toastTimersRef.current[id] = setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
      delete toastTimersRef.current[id];
    }, 5000);
  }, []);

  const dismissToast = useCallback((id) => {
    clearTimeout(toastTimersRef.current[id]);
    delete toastTimersRef.current[id];
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // ── sendAppNotification: toast + system notification ─────────────────────
  // Critical fix: never rely solely on swRegRef (async race). Always try
  // getRegistration() as a live lookup — returns immediately for installed PWA.
  const sendAppNotification = useCallback((title, body) => {
    // A — Always show in-app toast (guaranteed, works even offline / no permission)
    showToast(title, body);

    // B — OS system notification (Android notification panel)
    if (typeof window.Notification === 'undefined') return;
    if (window.Notification.permission !== 'granted') return;

    const opts = {
      body,
      icon:     '/favicon.ico',
      badge:    '/favicon.ico',
      vibrate:  [200, 100, 200],
      tag:      'edu-' + Date.now(),
      renotify: true,
      data:     { url: window.location.origin },
    };

    const fireSystemNotif = async () => {
      try {
        // Use cached reg first, then live-lookup as fallback (handles race condition
        // where sendAppNotification fires before the registration useEffect completes)
        let reg = swRegRef.current;
        if (!reg || !reg.active) {
          reg = await navigator.serviceWorker.getRegistration('/') || null;
        }

        if (reg && reg.active) {
          // ✓ SW active — Android system tray notification
          await reg.showNotification(title, opts);
        } else {
          // No SW — desktop fallback (Chrome/Firefox on desktop)
          // Android Chrome throws TypeError here, caught below
          new window.Notification(title, { body, icon: '/favicon.ico' });
        }
      } catch {
        // Android TypeError from new Notification(), or SW failure
        // In-app toast already shown above — user is notified
      }
    };

    fireSystemNotif();
  }, [showToast]);

  // ── Request permission: MUST be called from a user gesture (onClick) ─────
  // CRITICAL FIX: Must NOT be an async function.
  // async/await creates a Promise microtask gap between the tap and the
  // requestPermission() call. Android WebViews expire the "user activation"
  // flag during that gap → OS dialog never appears, permission stays 'default'.
  // Solution: call requestPermission() synchronously in the event handler,
  // handle the result via callback (most WebView-compatible) + Promise fallback.
  const requestNotifPermission = useCallback(() => {
    if (typeof window.Notification === 'undefined') return;
    try {
      const handleResult = (result) => {
        setNotifPermission(result); // triggers the periodic sync registration effect
        setShowNotifBanner(false);
        if (result === 'granted') {
          setTimeout(() => sendAppNotification(
            '🎓 EduManage Notifications On',
            "You'll get alerts for new messages, tutor assignments and requests."
          ), 400);
        }
      };

      // Call requestPermission() synchronously within the gesture handler.
      // Pass a callback — this is the oldest form and most widely supported
      // in Android WebViews. Modern browsers also return a Promise.
      const maybePromise = window.Notification.requestPermission(handleResult);

      // If the browser returned a Promise (Chrome 47+, Firefox, Safari 15+),
      // handle it too — the callback may not be called in those browsers.
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(handleResult).catch(() => setShowNotifBanner(false));
      }
    } catch {
      setShowNotifBanner(false);
    }
  }, [sendAppNotification]);

  // ── Show permission banner 2s after login ────────────────────────────────
  useEffect(() => {
    if (!currentUser) { setShowNotifBanner(false); return; }
    if (typeof window.Notification === 'undefined') return;
    const perm = window.Notification.permission;
    setNotifPermission(perm);
    if (perm === 'default') {
      const t = setTimeout(() => setShowNotifBanner(true), 2000);
      return () => clearTimeout(t);
    }
  }, [currentUser?.id]);

  // ── Reset seen-sets + scan flags when logged-in user changes ─────────────
  useEffect(() => {
    prevMessageIdsRef.current      = new Set();
    prevRequestIdsRef.current      = new Set();
    prevAssignedTutorIdRef.current = undefined;
    msgScanDoneRef.current         = false;
    reqScanDoneRef.current         = false;
  }, [currentUser?.id]);

  // ── Effect 3: Message notifications ──────────────────────────────────────
  useEffect(() => {
    if (!currentUser) return;
    if (!db.messages || db.messages.length === 0) {
      msgScanDoneRef.current = true;
      return;
    }
    const isInitialScan = !msgScanDoneRef.current;

    // Find the newest message timestamp for this user so the background SW
    // knows not to re-notify anything the user already saw while the app was open
    const myMessages = db.messages.filter(m => m.toId === currentUser.id);
    const newestTs = myMessages.reduce((max, m) => Math.max(max, m.timestamp || 0), 0);

    // Tell the SW the latest timestamp so it skips already-seen messages
    if (newestTs > 0) {
      navigator.serviceWorker?.getRegistration?.('/').then(reg => {
        if (reg?.active) reg.active.postMessage({ type: 'UPDATE_LAST_TS', ts: newestTs });
      }).catch(() => {});
    }

    myMessages.forEach(msg => {
      if (!prevMessageIdsRef.current.has(msg.firestoreId)) {
        if (!isInitialScan) {
          const sender  = db.users?.find(u => u.id === msg.fromId);
          const name    = sender?.name || 'Someone';
          const role    = sender?.role ? ` (${sender.role})` : '';
          const preview = msg.text?.length > 80 ? msg.text.slice(0, 80) + '…' : (msg.text || '');
          sendAppNotification(`💬 Message from ${name}${role}`, preview);
        }
        prevMessageIdsRef.current.add(msg.firestoreId);
      }
    });
    msgScanDoneRef.current = true;
  }, [db.messages, currentUser?.id, db.users, sendAppNotification]);

  // ── Effect 4: Tutor-assigned notification (students only) ─────────────────
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'student') return;
    const currentId = currentUser.assignedTutorId;
    if (prevAssignedTutorIdRef.current === undefined) {
      prevAssignedTutorIdRef.current = currentId;
      return;
    }
    if (prevAssignedTutorIdRef.current == null && currentId != null) {
      const name = db.users?.find(u => u.id === currentId)?.name || 'a tutor';
      sendAppNotification('🎓 Tutor Assigned!',
        `You've been matched with ${name}. Open your dashboard to connect.`);
    }
    prevAssignedTutorIdRef.current = currentId;
  }, [currentUser?.assignedTutorId, currentUser?.role, currentUser?.id, db.users, sendAppNotification]);

  // ── Effect 5: New request notifications (tutors only) ────────────────────
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'tutor') return;
    if (!db.requests || db.requests.length === 0) {
      reqScanDoneRef.current = true;
      return;
    }
    const isInitialScan = !reqScanDoneRef.current;
    db.requests.filter(r => r.tutorId === currentUser.id && r.status === 'Pending').forEach(req => {
      if (!prevRequestIdsRef.current.has(req.firestoreId)) {
        if (!isInitialScan) {
          sendAppNotification('📋 New Student Request',
            `${req.studentName || 'A student'} wants you as their tutor.`);
        }
        prevRequestIdsRef.current.add(req.firestoreId);
      }
    });
    reqScanDoneRef.current = true;
  }, [db.requests, currentUser?.id, currentUser?.role, sendAppNotification]);
  const handleOnboardingFinish = () => { try { localStorage.setItem('edumanage_has_onboarded', 'true'); } catch(e){} setView('role-selection'); };
  const handleRoleSelect = (role) => { setSelectedRole(role); setView('login'); };

  const handleLogin = (email, password, role) => {
    const foundUser = db.users.find(u => u.email === email && u.password === password && u.role === role);
    if (foundUser) { setCurrentUser(foundUser); try { localStorage.setItem('edumanage_user_email', email); } catch(e){} setView('app'); setActiveSection('dashboard'); return true; }
    return false;
  };

  // --- CHANGE: handleSignup now checks for duplicate email across ALL roles before creating the account.
  // If an account with the same email already exists (regardless of role), it returns an error object.
  // SignupScreen reads this error object and displays the message to the user.
  const handleSignup = async (userData) => {
    const emailAlreadyExists = db.users.some(
      u => u.email.trim().toLowerCase() === userData.email.trim().toLowerCase()
    );

    if (emailAlreadyExists) {
      return { 
        error: 'An account with this email address already exists. Please use a different email or sign in to your existing account.' 
      };
    }

    const nextId = db.users.length > 0 ? Math.max(...db.users.map(u => u.id)) + 1 : 1;
    const newUser = { 
      id: nextId, 
      name: userData.name, 
      email: userData.email, 
      password: userData.password, 
      role: userData.role, 
      phone: userData.phone || '', 
      address: '', 
      ...(userData.role === 'student' 
        ? { grade: userData.grade, assignedTutorId: null, enrolledSubjects: [] } 
        : { subjects: [], bio: userData.bio, targetGrades: [] }
      ) 
    };

    const docRef = await addDoc(getColRef('users'), newUser);
    setCurrentUser({ ...newUser, firestoreId: docRef.id });
    try { localStorage.setItem('edumanage_user_email', userData.email); } catch(e){}
    setView('app'); 
    setActiveSection('settings');
    return null;
  };

  const handleLogout = () => { setCurrentUser(null); setSelectedRole(null); try { localStorage.removeItem('edumanage_user_email'); } catch(e){} setView('role-selection'); };

  const renderScreen = () => {
    const activeView = view === 'splash' ? targetView : view;
    if (!activeView) {
      // Still initialising — show a minimal spinner instead of blank white screen
      return (
        <div style={{
          minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: '#0f0a1e',
        }}>
          <div style={{
            width: 40, height: 40, borderRadius: '50%',
            border: '3px solid rgba(124,58,237,0.25)',
            borderTopColor: '#7c3aed',
            animation: 'spin 0.8s linear infinite',
          }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      );
    }
    if (activeView === 'onboarding') return <OnboardingScreen onComplete={handleOnboardingFinish} />;
    if (activeView === 'role-selection') return <RoleSelectionScreen onSelectRole={handleRoleSelect} />;
    if (activeView === 'login') return <LoginScreen role={selectedRole} onLogin={handleLogin} onSwitchToSignup={() => setView('signup')} onBack={() => { setView('role-selection'); setSelectedRole(null); }} />;
    if (activeView === 'signup') return <SignupScreen role={selectedRole} onSignup={handleSignup} onSwitchToLogin={() => setView('login')} onBack={() => setView('login')} />;
    if (activeView === 'app') return (
      <div className="flex overflow-hidden" style={{ height: '100dvh', minHeight: '100vh', animation: 'appFadeIn 0.35s ease-out both' }}>
        {isSidebarOpen && (
          <div 
            className="fixed inset-0 bg-black/30 edu-overlay backdrop-blur-md z-30 transition-all duration-300 ease-in-out animate-in fade-in"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}
        {/* Sidebar — edu-sidebar-bg handles dark/light */}
        <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-white edu-card-bg edu-sidebar-bg backdrop-blur-lg border-r border-slate-200 edu-border flex flex-col transition-all duration-300 md:relative md:translate-x-0 ${isSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`}>
          {/* Sidebar header */}
          <div className="p-6 border-b border-slate-100 edu-border flex justify-between items-center transition-colors duration-300">
             <div className="flex items-center space-x-3 text-violet-600 font-bold text-xl">
               <BookOpen size={24} /><span>EduManage</span>
             </div>
             <button onClick={() => setIsSidebarOpen(false)} className="md:hidden p-2 rounded-full edu-hover transition-colors"><X size={20} className="edu-text-muted" /></button>
          </div>
          {/* Nav */}
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto no-scrollbar">
            <p className="px-3 py-2 text-xs font-semibold edu-text-faint uppercase tracking-wider">Workspace</p>
            {[
              { key: 'dashboard', icon: Users, label: 'Dashboard', show: true },
              { key: 'followups', icon: ClipboardList, label: 'Follow-ups', show: true },
              { key: 'finances', icon: Banknote, label: 'Finances', show: currentUser?.role === 'admin' },
            ].filter(i => i.show).map(item => (
              <button key={item.key} onClick={() => { setActiveSection(item.key); setIsSidebarOpen(false); }}
                className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl font-bold text-sm transition-all duration-200 ${activeSection === item.key ? 'bg-violet-600 text-white shadow-md shadow-violet-500/25' : 'edu-text-muted edu-hover'}`}>
                <item.icon size={18} /><span>{item.label}</span>
              </button>
            ))}
            {currentUser?.role !== 'admin' && (
              <>
                <p className="mt-5 px-3 py-2 text-xs font-semibold edu-text-faint uppercase tracking-wider border-t edu-border pt-5">Support</p>
                {[
                  { key: 'complaints', icon: MessageSquare, label: 'Complaints', active: 'bg-red-600 text-white shadow-md' },
                  { key: 'feedback', icon: ThumbsUp, label: 'Feedback', active: 'bg-violet-600 text-white shadow-md shadow-violet-500/25' },
                  { key: 'settings', icon: Settings, label: 'Settings', active: 'bg-violet-600 text-white shadow-md shadow-violet-500/25' },
                ].map(item => (
                  <button key={item.key} onClick={() => { setActiveSection(item.key); setIsSidebarOpen(false); }}
                    className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl font-bold text-sm transition-all duration-200 ${activeSection === item.key ? item.active : 'edu-text-muted edu-hover'}`}>
                    <item.icon size={18} /><span>{item.label}</span>
                  </button>
                ))}
              </>
            )}
          </nav>
          {/* Sidebar footer */}
          <div className="p-4 border-t edu-border transition-colors duration-300 space-y-2">
            {/* Theme Toggle */}
            <ThemeToggleButton />
            {/* User chip */}
            <div className="flex items-center p-3 space-x-3 rounded-xl edu-elevated-bg border edu-border">
              <div className="h-10 w-10 rounded-lg bg-violet-100 edu-chip-violet flex-shrink-0 flex items-center justify-center font-bold text-violet-600">
                {currentUser?.name?.charAt(0) || 'U'}
              </div>
              <div className="overflow-hidden min-w-0">
                <p className="text-sm font-bold edu-text-primary truncate">{currentUser?.name}</p>
                <p className="text-xs font-semibold edu-text-faint capitalize">{currentUser?.role}</p>
              </div>
            </div>
            <button onClick={handleLogout} className="w-full flex items-center justify-center space-x-2 text-red-500 text-sm font-bold hover:bg-red-50 edu-chip-red py-3 rounded-xl transition-all active:scale-95">
              <LogOut size={16} /><span>Sign Out</span>
            </button>
          </div>
        </aside>
        <div className="flex-1 flex flex-col h-screen overflow-hidden relative edu-page-bg">
          {/* Header */}
          <header className="bg-white edu-card-bg edu-header-bg p-4 border-b border-slate-100 edu-border flex justify-between items-center z-20 transition-colors duration-300">
            <div className="flex items-center gap-3 md:hidden">
              <button onClick={() => setIsSidebarOpen(true)} className="edu-text-muted p-2 rounded-lg transition-all active:scale-95"><Menu size={24} /></button>
              <div className="font-bold edu-text-primary text-lg">EduManage</div>
            </div>
            <div className="hidden md:block font-bold edu-text-faint uppercase text-xs tracking-wider">{activeSection.replace('-',' ')}</div>
            <div className="h-8 w-8 rounded-lg bg-violet-100 edu-chip-violet flex items-center justify-center font-bold text-sm text-violet-600">{currentUser?.name?.charAt(0) || 'U'}</div>
          </header>

          {/* ── NOTIFICATION PERMISSION BANNER ──────────────────────────────── */}
          {/* Shown when permission is 'default' (not yet decided).
              The "Enable" button triggers requestPermission() inside an onClick
              handler — satisfying Android Chrome's user-gesture requirement.
              Without this gesture requirement, the system prompt never appears
              on mobile. Dismissible; never nags again once acted on. */}
          {showNotifBanner && notifPermission === 'default' && (
            <div
              className="relative z-10 flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold animate-in slide-in-from-top duration-500"
              style={{
                background: 'linear-gradient(135deg, rgba(124,58,237,0.12) 0%, rgba(79,70,229,0.10) 100%)',
                borderBottom: '1px solid rgba(124,58,237,0.20)',
                color: 'var(--edu-text-primary)',
              }}
            >
              {/* Bell icon */}
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="h-8 w-8 rounded-lg flex-shrink-0 flex items-center justify-center"
                  style={{ background: 'rgba(124,58,237,0.18)' }}
                >
                  <span style={{ fontSize: '1rem' }}>🔔</span>
                </div>
                <div className="min-w-0">
                  <p className="font-bold edu-text-primary leading-tight">Enable Notifications</p>
                  <p className="text-xs edu-text-muted font-medium leading-tight">
                    Get alerts for new messages, tutor assignments &amp; requests
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={requestNotifPermission}
                  className="px-4 py-1.5 rounded-lg text-xs font-bold text-white active:scale-95 transition-all"
                  style={{ background: '#7c3aed' }}
                >
                  Allow
                </button>
                <button
                  onClick={() => setShowNotifBanner(false)}
                  className="p-1.5 rounded-lg edu-hover transition-colors"
                  aria-label="Dismiss"
                >
                  <X size={14} className="edu-text-faint" />
                </button>
              </div>
            </div>
          )}

          <main className="flex-1 overflow-y-auto p-4 md:p-8 transition-colors duration-300">
            <div className="max-w-6xl mx-auto">
              {activeSection === 'settings' && <SettingsProfile currentUser={currentUser} onSave={setCurrentUser} notifPermission={notifPermission} onRequestNotif={requestNotifPermission} onTestNotif={() => sendAppNotification('🔔 Test Notification', 'Notifications are working correctly on this device.')} />}
              {activeSection === 'complaints' && <ComplaintsSection currentUser={currentUser} db={db} />}
              {activeSection === 'feedback' && <FeedbackSection currentUser={currentUser} />}
              {activeSection === 'followups' && <FollowupSection currentUser={currentUser} db={db} />}
              {activeSection === 'dashboard' && (<>{currentUser?.role === 'admin' && <AdminDashboard db={db} activeSection={activeSection} />}{currentUser?.role === 'tutor' && <TutorDashboard currentUser={currentUser} db={db} onSendPush={sendOneSignalPush} />}{currentUser?.role === 'student' && <StudentDashboard currentUser={currentUser} db={db} onSendPush={sendOneSignalPush} />}</>)}
              {activeSection === 'finances' && currentUser?.role === 'admin' && <AdminDashboard db={db} activeSection={activeSection} />}
            </div>
          </main>
        </div>
      </div>
    );
  };
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <div className="w-full min-h-screen bg-slate-50 edu-page-bg edu-text-primary font-sans transition-colors duration-300 overflow-x-hidden relative flex flex-col">
          <div className="flex-1 w-full h-full relative z-0">{renderScreen()}</div>
          {view === 'splash' && <SplashScreen isReady={targetView !== null} onFinish={handleSplashFinish} />}

          {/* ── IN-APP TOAST NOTIFICATION STACK ──────────────────────────────
              Appears top-right on desktop, top-centre on mobile.
              Always fires — no permission or Service Worker required.
              This is the primary delivery mechanism on Android, and a
              supplement to system notifications on desktop. */}
          <style>{`
            @keyframes _toast_slide_in {
              from { opacity:0; transform:translateX(72px) scale(0.93); }
              to   { opacity:1; transform:translateX(0)    scale(1);    }
            }
            @keyframes _toast_slide_out {
              from { opacity:1; transform:translateX(0) scale(1); max-height:120px; margin-bottom:0; }
              to   { opacity:0; transform:translateX(72px) scale(0.93); max-height:0; margin-bottom:-12px; }
            }
          `}</style>
          <div
            aria-live="polite"
            aria-atomic="false"
            style={{
              position:'fixed', top:'16px', right:'16px', zIndex:9999,
              display:'flex', flexDirection:'column', gap:'10px',
              pointerEvents:'none',
              width:'min(340px, calc(100vw - 32px))',
            }}
          >
            {toasts.map(t => (
              <div key={t.id} style={{
                pointerEvents:'auto',
                background:'linear-gradient(135deg,rgba(12,8,24,0.97) 0%,rgba(28,20,52,0.97) 100%)',
                border:'1px solid rgba(139,92,246,0.38)',
                borderRadius:'16px', padding:'13px 14px',
                boxShadow:'0 12px 40px rgba(0,0,0,0.55), 0 0 0 1px rgba(139,92,246,0.10)',
                backdropFilter:'blur(24px)',
                display:'flex', alignItems:'flex-start', gap:'11px',
                animation:'_toast_slide_in 320ms cubic-bezier(0.34,1.56,0.64,1) forwards',
              }}>
                <div style={{
                  width:'38px', height:'38px', borderRadius:'11px', flexShrink:0,
                  background:'linear-gradient(135deg,#7c3aed,#5b21b6)',
                  display:'flex', alignItems:'center', justifyContent:'center',
                  fontSize:'19px', boxShadow:'0 4px 14px rgba(124,58,237,0.45)',
                }}>🎓</div>
                <div style={{ flex:1, minWidth:0 }}>
                  <p style={{
                    margin:0, color:'#f1f5f9', fontSize:'13px', fontWeight:700,
                    lineHeight:1.3, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis',
                  }}>{t.title}</p>
                  <p style={{
                    margin:'3px 0 0', color:'rgba(203,213,225,0.82)',
                    fontSize:'12px', lineHeight:1.45,
                    display:'-webkit-box', WebkitLineClamp:2,
                    WebkitBoxOrient:'vertical', overflow:'hidden',
                  }}>{t.body}</p>
                </div>
                <button
                  onClick={() => dismissToast(t.id)}
                  aria-label="Dismiss"
                  style={{
                    flexShrink:0, background:'none', border:'none', cursor:'pointer',
                    color:'rgba(148,163,184,0.65)', fontSize:'18px',
                    lineHeight:1, padding:'0 2px', marginTop:'-1px',
                  }}
                >×</button>
              </div>
            ))}
          </div>
        </div>
      </ThemeProvider>
    </ErrorBoundary>
  );
}