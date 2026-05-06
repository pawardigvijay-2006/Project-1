// app.js — LaundryPro Firebase core
// Booking logic is now handled inline in book.html
// Tracking logic is now handled inline in tracking.html
// This file is kept for any shared Firebase utilities

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyD1afwdQ28-HpDhfOi8Iuh7cNFU4I-Q_44",
  authDomain: "laundry-booking-system-1086d.firebaseapp.com",
  projectId: "laundry-booking-system-1086d",
  storageBucket: "laundry-booking-system-1086d.firebasestorage.app",
  messagingSenderId: "200596469748",
  appId: "1:200596469748:web:cd3f22f4791975b3d26ba1"
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);