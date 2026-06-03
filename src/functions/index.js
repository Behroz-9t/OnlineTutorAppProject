/**
 * EduManage Cloud Functions — functions/index.js
 * ─────────────────────────────────────────────────────────────────────────────
 * This is the SERVER-SIDE component that enables background Android notifications.
 *
 * WHAT THIS DOES:
 *   Watches the Firestore `messages` collection. When a new message is created,
 *   it finds the recipient's FCM token from their user document and sends a
 *   Firebase Cloud Messaging (FCM) push notification to their Android device.
 *   The device's Service Worker receives the push and shows it in the Android
 *   notification panel — even when the app is completely closed.
 *
 * SETUP STEPS:
 *   1. Install Firebase CLI:          npm install -g firebase-tools
 *   2. Login:                         firebase login
 *   3. Init functions in project:     firebase init functions
 *      (choose JavaScript, install deps)
 *   4. Replace this file at:          functions/index.js
 *   5. Install deps:                  cd functions && npm install
 *   6. Deploy:                        firebase deploy --only functions
 *
 * FIRESTORE PATH USED BY THE APP:
 *   artifacts/{appId}/public/data/messages
 *   artifacts/{appId}/public/data/users
 *   (appId defaults to 'local-tutor-app' when not running inside Claude)
 * ─────────────────────────────────────────────────────────────────────────────
 */

const functions  = require('firebase-functions');
const admin      = require('firebase-admin');

admin.initializeApp();

const db = admin.firestore();

// The appId used by the React app (matches the __app_id variable in the frontend).
// Change this to match your actual deployment appId if different.
const APP_ID = 'local-tutor-app';

const usersPath    = `artifacts/${APP_ID}/public/data/users`;
const messagesPath = `artifacts/${APP_ID}/public/data/messages`;

// ─────────────────────────────────────────────────────────────────────────────
// Trigger: onNewMessage
// Fires whenever a new document is created in the messages collection.
// Sends an FCM push to the recipient's device.
// ─────────────────────────────────────────────────────────────────────────────
exports.onNewMessage = functions
  .runWith({ timeoutSeconds: 30, memory: '128MB' })
  .firestore
  .document(`${messagesPath}/{messageId}`)
  .onCreate(async (snap, context) => {
    const message = snap.data();

    const { fromId, toId, text, date } = message;
    if (!toId || !fromId) return null;

    // ── 1. Get recipient's FCM token ─────────────────────────────────────────
    const recipientSnap = await db
      .collection(usersPath)
      .where('id', '==', toId)
      .limit(1)
      .get();

    if (recipientSnap.empty) {
      console.log(`onNewMessage: recipient ${toId} not found`);
      return null;
    }

    const recipient = recipientSnap.docs[0].data();
    const fcmToken  = recipient.fcmToken;

    if (!fcmToken) {
      console.log(`onNewMessage: recipient ${toId} has no FCM token (notifications not enabled)`);
      return null; // User hasn't granted permission or opened the app yet
    }

    // ── 2. Get sender's name ─────────────────────────────────────────────────
    let senderName = 'Someone';
    let senderRole = '';
    try {
      const senderSnap = await db
        .collection(usersPath)
        .where('id', '==', fromId)
        .limit(1)
        .get();
      if (!senderSnap.empty) {
        const sender = senderSnap.docs[0].data();
        senderName = sender.name || 'Someone';
        senderRole = sender.role ? ` (${sender.role})` : '';
      }
    } catch (e) {
      console.warn('onNewMessage: could not fetch sender', e);
    }

    // ── 3. Build notification payload ────────────────────────────────────────
    const preview = text && text.length > 100 ? text.slice(0, 100) + '…' : (text || '');
    const title   = `💬 ${senderName}${senderRole}`;
    const body    = preview || '(sent a message)';

    const fcmPayload = {
      token: fcmToken,

      // `notification` block — shown by Android directly, even in background
      notification: {
        title,
        body,
      },

      // `data` block — available to the Service Worker for custom handling
      data: {
        title,
        body,
        fromId:    String(fromId),
        toId:      String(toId),
        messageId: context.params.messageId,
        url:       '/',  // deep link — open the app
      },

      // Android-specific channel and priority
      android: {
        priority:     'high',
        notification: {
          channelId:   'edumanage_messages',
          icon:        'ic_notification',  // must exist in Android res/drawable
          color:       '#7c3aed',
          sound:       'default',
          clickAction: 'FLUTTER_NOTIFICATION_CLICK',
        },
      },

      // Web push config (for PWA on Android Chrome)
      webpush: {
        headers:     { Urgency: 'high' },
        notification: {
          title,
          body,
          icon:  '/favicon.ico',
          badge: '/favicon.ico',
          vibrate: [200, 100, 200],
          requireInteraction: false,
          data: { url: '/' },
        },
        fcmOptions: { link: '/' },
      },
    };

    // ── 4. Send the push ─────────────────────────────────────────────────────
    try {
      const response = await admin.messaging().send(fcmPayload);
      console.log(`onNewMessage: push sent to ${recipient.name || toId} — response: ${response}`);
      return null;
    } catch (err) {
      // If the token is stale/invalid, clean it up so we don't keep trying
      if (
        err.code === 'messaging/registration-token-not-registered' ||
        err.code === 'messaging/invalid-registration-token'
      ) {
        console.log(`onNewMessage: stale token for ${toId} — clearing`);
        await recipientSnap.docs[0].ref.update({ fcmToken: admin.firestore.FieldValue.delete() });
      } else {
        console.error('onNewMessage: FCM send error', err);
      }
      return null;
    }
  });

// ─────────────────────────────────────────────────────────────────────────────
// Trigger: onTutorAssigned
// Fires when a student's assignedTutorId field changes from null/undefined to
// a real tutor ID. Notifies the student that a tutor has been matched to them.
// ─────────────────────────────────────────────────────────────────────────────
exports.onTutorAssigned = functions
  .runWith({ timeoutSeconds: 30, memory: '128MB' })
  .firestore
  .document(`${usersPath}/{userId}`)
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after  = change.after.data();

    // Only care about tutor assignment changes for students
    if (after.role !== 'student') return null;
    if (before.assignedTutorId === after.assignedTutorId) return null;
    if (!after.assignedTutorId) return null; // tutor removed — no notification
    if (before.assignedTutorId) return null;  // was already assigned — no re-notification

    const fcmToken = after.fcmToken;
    if (!fcmToken) return null;

    // Get tutor name
    let tutorName = 'a tutor';
    try {
      const tutorSnap = await db
        .collection(usersPath)
        .where('id', '==', after.assignedTutorId)
        .limit(1)
        .get();
      if (!tutorSnap.empty) tutorName = tutorSnap.docs[0].data().name || 'a tutor';
    } catch {}

    const title = '🎓 Tutor Assigned!';
    const body  = `You've been matched with ${tutorName}. Open the app to connect.`;

    try {
      await admin.messaging().send({
        token: fcmToken,
        notification: { title, body },
        data:         { title, body, url: '/' },
        webpush: {
          headers: { Urgency: 'high' },
          notification: { title, body, icon: '/favicon.ico', badge: '/favicon.ico', vibrate: [200, 100, 200] },
          fcmOptions: { link: '/' },
        },
      });
    } catch (err) {
      if (err.code === 'messaging/registration-token-not-registered') {
        await change.after.ref.update({ fcmToken: admin.firestore.FieldValue.delete() });
      }
    }
    return null;
  });