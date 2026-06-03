/**
 * EduManage Service Worker — sw.js
 *
 * WHAT THIS DOES:
 *  1. Handles showNotification() calls from the React app (foreground).
 *  2. Wakes up via Periodic Background Sync (Chrome Android, installed PWA)
 *     and polls Firestore REST API for new messages — shows notifications even
 *     when the app is fully closed. No server, no Blaze plan needed.
 *
 * NOTE FOR CAPACITOR:
 *  In a Capacitor APK, this SW is NOT registered (Service Workers cannot be
 *  registered from https://localhost in Capacitor's WebView on all Android
 *  versions). The app gracefully handles SW absence — in-app toasts always fire.
 *  This SW is used when the app is installed as a PWA in Chrome.
 */

const CACHE_NAME  = 'edumanage-sw-v2';
const SESSION_KEY = 'edumanage-session';
const LAST_TS_KEY = 'edumanage-last-ts';
const SYNC_TAG    = 'edumanage-check-messages';

// ── Lifecycle ─────────────────────────────────────────────────────────────────
self.addEventListener('install',  e => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', e => e.waitUntil(
  Promise.all([
    clients.claim(),
    // Clean up old cache versions
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ),
  ])
));

// ── Cache helpers ─────────────────────────────────────────────────────────────
async function cacheWrite(key, value) {
  const cache = await caches.open(CACHE_NAME);
  await cache.put(key, new Response(JSON.stringify(value), {
    headers: { 'Content-Type': 'application/json' },
  }));
}

async function cacheRead(key) {
  try {
    const cache = await caches.open(CACHE_NAME);
    const res   = await cache.match(key);
    if (!res) return null;
    return await res.json();
  } catch { return null; }
}

async function cacheDelete(key) {
  const cache = await caches.open(CACHE_NAME);
  await cache.delete(key);
}

// ── Message handler: receive session from React app ───────────────────────────
self.addEventListener('message', async (event) => {
  const data = event.data;
  if (!data?.type) return;

  if (data.type === 'SET_SESSION') {
    await cacheWrite(SESSION_KEY, {
      userId:    data.userId,
      projectId: data.projectId,
      appId:     data.appId,
      idToken:   data.idToken,
      savedAt:   Date.now(),
    });
  }

  if (data.type === 'CLEAR_SESSION') {
    await cacheDelete(SESSION_KEY);
    await cacheDelete(LAST_TS_KEY);
  }

  if (data.type === 'UPDATE_LAST_TS') {
    await cacheWrite(LAST_TS_KEY, { ts: data.ts });
  }
});

// ── Periodic Background Sync ──────────────────────────────────────────────────
self.addEventListener('periodicsync', (event) => {
  if (event.tag === SYNC_TAG) {
    event.waitUntil(checkForNewMessages());
  }
});

async function checkForNewMessages() {
  const session = await cacheRead(SESSION_KEY);
  if (!session?.userId || !session?.projectId || !session?.appId) return;

  const tokenAge = Date.now() - (session.savedAt || 0);
  if (tokenAge > 58 * 60 * 1000) return;

  const lastTsData = await cacheRead(LAST_TS_KEY);
  const lastTs     = lastTsData?.ts || (Date.now() - 60 * 1000);

  try {
    const firestorePath = `projects/${session.projectId}/databases/(default)/documents`;

    const queryBody = {
      structuredQuery: {
        from: [{ collectionId: 'messages' }],
        where: {
          compositeFilter: {
            op: 'AND',
            filters: [
              {
                fieldFilter: {
                  field: { fieldPath: 'toId' },
                  op: 'EQUAL',
                  value: { stringValue: session.userId },
                },
              },
              {
                fieldFilter: {
                  field: { fieldPath: 'timestamp' },
                  op: 'GREATER_THAN',
                  value: { integerValue: String(lastTs) },
                },
              },
            ],
          },
        },
        orderBy: [{ field: { fieldPath: 'timestamp' }, direction: 'DESCENDING' }],
        limit: 10,
      },
    };

    const headers = { 'Content-Type': 'application/json' };
    if (session.idToken) headers['Authorization'] = `Bearer ${session.idToken}`;

    const response = await fetch(
      `https://firestore.googleapis.com/v1/${firestorePath}:runQuery`,
      { method: 'POST', headers, body: JSON.stringify(queryBody) }
    );

    if (!response.ok) return;

    const results = await response.json();
    const newMessages = results
      .filter(r => r.document?.fields)
      .map(r => {
        const f = r.document.fields;
        return {
          fromId:    f.fromId?.stringValue    || '',
          text:      f.text?.stringValue      || '',
          timestamp: parseInt(f.timestamp?.integerValue || '0', 10),
        };
      })
      .filter(m => m.timestamp > lastTs)
      .sort((a, b) => a.timestamp - b.timestamp);

    if (newMessages.length === 0) return;

    const toShow = newMessages.slice(-3);
    for (const msg of toShow) {
      const preview = msg.text.length > 80 ? msg.text.slice(0, 80) + '…' : msg.text;
      await self.registration.showNotification('💬 New Message', {
        body:               preview || '(sent a message)',
        icon:               '/favicon.ico',
        badge:              '/favicon.ico',
        vibrate:            [200, 100, 200],
        tag:                `edu-msg-${msg.timestamp}`,
        renotify:           true,
        requireInteraction: false,
        data:               { url: self.location.origin },
      });
    }

    const newestTs = Math.max(...newMessages.map(m => m.timestamp));
    await cacheWrite(LAST_TS_KEY, { ts: newestTs });

  } catch { /* Network error — try again next sync */ }
}

// ── Notification click ────────────────────────────────────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || self.location.origin;
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (new URL(client.url).origin === new URL(url).origin && 'focus' in client) {
          return client.focus();
        }
      }
      return clients.openWindow(url);
    })
  );
});

// ── Fetch: ONLY intercept same-origin non-navigation requests ─────────────────
// IMPORTANT: Do NOT intercept Capacitor internal requests (https://localhost/...)
// or Firebase API calls. Only intercept actual page asset requests.
self.addEventListener('fetch', (event) => {
  const url = event.request.url;
  // Skip cross-origin requests (Firebase, OneSignal, etc.)
  if (!url.startsWith(self.location.origin)) return;
  // Skip navigation requests — let browser handle page loads directly
  if (event.request.mode === 'navigate') return;
  // For same-origin assets: network-first, fall back gracefully
  event.respondWith(
    fetch(event.request).catch(() => {
      // Return empty response on network failure (don't crash)
      return new Response('', { status: 408, statusText: 'Network timeout' });
    })
  );
});