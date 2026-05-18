import { Router } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth.js';
import { db, auth as firebaseAuth } from '../lib/firebase.js';
import admin from 'firebase-admin';
import multer from 'multer';
import path from 'path';

const router = Router();

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only images are allowed'));
    }
  }
});

// Upload profile photo
router.post('/upload-avatar', requireAuth, upload.single('avatar'), async (req: AuthRequest, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const userId = req.user.id;
    
    // Construct fully qualified absolute URL dynamically using request origin
    const protocol = req.protocol;
    const host = req.get('host');
    const absoluteAvatarUrl = `${protocol}://${host}/uploads/${req.file.filename}`;

    const promises: Promise<any>[] = [];

    // Gracefully attempt Firebase Auth update concurrently
    if (firebaseAuth) {
      promises.push(
        firebaseAuth.updateUser(userId, { photoURL: absoluteAvatarUrl })
          .catch((authErr: any) => {
            console.warn('Could not update avatar in Firebase Auth (likely project mismatch):', authErr.message);
          })
      );
    }

    // Gracefully attempt Firestore update concurrently
    if (db) {
      promises.push(
        db.collection('profiles').doc(userId).set({
          avatar_url: absoluteAvatarUrl,
          updated_at: new Date().toISOString()
        }, { merge: true })
          .catch((dbErr: any) => {
            console.warn('Could not update avatar in Firestore (likely project mismatch):', dbErr.message);
          })
      );
    }

    // Await all parallel operations
    await Promise.all(promises);

    res.json({ message: 'Avatar uploaded successfully', avatarUrl: absoluteAvatarUrl });
  } catch (error: any) {
    console.error('Avatar upload error:', error);
    res.status(500).json({ error: 'Failed to upload avatar' });
  }
});

// Update profile name
router.patch('/update-name', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { name } = req.body;
    const userId = req.user.id;

    if (!name) return res.status(400).json({ error: 'Name is required' });
    if (!db || !firebaseAuth) return res.status(500).json({ error: 'Firebase services unavailable' });

    await firebaseAuth.updateUser(userId, { displayName: name });

    await db.collection('profiles').doc(userId).set({
      full_name: name,
      updated_at: new Date().toISOString()
    }, { merge: true });

    res.json({ message: 'Profile name updated successfully' });
  } catch (error: any) {
    console.error('Update name error:', error);
    res.status(500).json({ error: 'Failed to update name' });
  }
});

// Save/update FCM push token for this device
router.post('/fcm-token', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { fcmToken } = req.body;
    const userId = req.user.id;

    if (!fcmToken) return res.status(400).json({ error: 'FCM token is required' });
    if (!db) return res.status(500).json({ error: 'Database not initialized' });

    const profileRef = db.collection('profiles').doc(userId);

    // Ensure profile document exists
    await profileRef.set({ fcmTokens: [], updated_at: new Date().toISOString() }, { merge: true });

    // Add token to array without duplicates using FieldValue.arrayUnion
    await profileRef.update({
      fcmTokens: admin.firestore.FieldValue.arrayUnion(fcmToken),
      updated_at: new Date().toISOString()
    });

    res.json({ message: 'FCM token saved successfully' });
  } catch (error: any) {
    console.error('Save FCM token error:', error);
    res.status(500).json({ error: 'Failed to save FCM token' });
  }
});

export default router;
