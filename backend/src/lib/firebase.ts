import admin from 'firebase-admin';
import dotenv from 'dotenv';

dotenv.config();

const getServiceAccount = () => {
  // Option 1: Use a JSON file path if provided
  if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH) {
    return process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  }

  // Option 2: Use individual environment variables (Production-ready)
  if (process.env.FIREBASE_PROJECT_ID) {
    return {
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    };
  }

  console.warn('Firebase configuration missing. Set FIREBASE_PROJECT_ID or FIREBASE_SERVICE_ACCOUNT_PATH.');
  return null;
};

const serviceAccount = getServiceAccount();

if (serviceAccount) {
  try {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount as any),
    });
    console.log('Firebase Admin initialized successfully');
  } catch (error) {
    console.error('Firebase Admin initialization failed:', error);
  }
}

export const db = admin.apps.length ? admin.firestore() : null;
export const auth = admin.apps.length ? admin.auth() : null;
export default admin;
