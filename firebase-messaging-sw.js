
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyC-IIyMHkRTr-oy3EK1GyIoblMXok0unbI",
  authDomain: "portal-sdn-17-sb-kuala.firebaseapp.com",
  projectId: "portal-sdn-17-sb-kuala",
  storageBucket: "portal-sdn-17-sb-kuala.firebasestorage.app",
  messagingSenderId: "691876333564",
  appId: "1:691876333564:web:25d263095a92815c929479"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  // Pesan yang memiliki notification payload
  // ditampilkan otomatis oleh Firebase di latar belakang.
  if (payload.notification) return;

  const title = 'Portal SDN 17 Sarang Burung Kuala';

  self.registration.showNotification(title, {
    body: payload.data?.body || 'Ada permintaan aktivasi e-Rapor.',
    icon: '/favicon.ico',
    tag: 'erapor-request'
  });
});
