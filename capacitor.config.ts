import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.edumanage.app',
  appName: 'EduManage',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    // Match the JS splash screen background so there is no colour flash
    // between the native Android splash and the WebView first paint.
    backgroundColor: '#000000',

    // Removes the "rubber band" overscroll glow effect on Android —
    // a dead giveaway that the app is a WebView wrapper.
    overScrollMode: 'never',

    // Allow mixing http/https only in Capacitor's internal loopback server.
    // All real network calls (Firebase etc.) go through HTTPS.
    allowMixedContent: false,

    // Capture console.log output in Android logcat during development.
    loggingBehavior: 'debug',
  },
};

export default config;