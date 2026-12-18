/**
 * Trusted Initial Admin Assignment Script (Firebase Admin SDK)
 * ----------------------------------------------------------
 * Run locally in a secure operator environment (NEVER inside frontend code)
 * after downloading a service account JSON from Firebase Console -> Project Settings -> Service Accounts
 * OR using Application Default Credentials (`gcloud auth application-default login`).
 *
 * Prerequisites:
 *   npm install firebase-admin
 *   export GOOGLE_APPLICATION_CREDENTIALS="/path/to/serviceAccountKey.json"
 *   export FIRESTORE_DATABASE_ID="ai-studio-41246608-7bb0-49a7-a4df-75066abc17d0"
 *
 * Usage:
 *   node scripts/set-admin.mjs owner@rjeycarrental.com
 */

import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const targetEmail = process.argv[2];
if (!targetEmail) {
  console.error('Usage: node scripts/set-admin.mjs <user-email>');
  process.exit(1);
}

const app = initializeApp({
  credential: applicationDefault(),
});

const auth = getAuth(app);
const databaseId = process.env.FIRESTORE_DATABASE_ID;
const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);

async function run() {
  const user = await auth.getUserByEmail(targetEmail);
  await auth.setCustomUserClaims(user.uid, { role: 'ADMIN' });

  await db.collection('admins').doc(user.uid).set({
    uid: user.uid,
    email: user.email,
    assignedBy: 'admin-sdk-cli',
    createdAt: FieldValue.serverTimestamp(),
  });

  await db.collection('users').doc(user.uid).set(
    {
      uid: user.uid,
      email: user.email,
      fullName: user.displayName || 'Administrator',
      role: 'ADMIN',
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  console.log(`Assigned ADMIN privileges to ${user.email} (UID: ${user.uid})`);
}

run().catch((err) => {
  console.error('Failed to assign admin:', err);
  process.exit(1);
});
