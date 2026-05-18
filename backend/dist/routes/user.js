"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_js_1 = require("../middleware/auth.js");
const firebase_js_1 = require("../lib/firebase.js");
const firebase_admin_1 = __importDefault(require("firebase-admin"));
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const router = (0, express_1.Router)();
// Multer storage configuration
const storage = multer_1.default.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path_1.default.extname(file.originalname));
    }
});
const upload = (0, multer_1.default)({
    storage,
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        }
        else {
            cb(new Error('Only images are allowed'));
        }
    }
});
// Upload profile photo
router.post('/upload-avatar', auth_js_1.requireAuth, upload.single('avatar'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }
        const userId = req.user.id;
        // Construct fully qualified absolute URL dynamically using request origin
        const protocol = req.protocol;
        const host = req.get('host');
        const absoluteAvatarUrl = `${protocol}://${host}/uploads/${req.file.filename}`;
        const promises = [];
        // Gracefully attempt Firebase Auth update concurrently
        if (firebase_js_1.auth) {
            promises.push(firebase_js_1.auth.updateUser(userId, { photoURL: absoluteAvatarUrl })
                .catch((authErr) => {
                console.warn('Could not update avatar in Firebase Auth (likely project mismatch):', authErr.message);
            }));
        }
        // Gracefully attempt Firestore update concurrently
        if (firebase_js_1.db) {
            promises.push(firebase_js_1.db.collection('profiles').doc(userId).set({
                avatar_url: absoluteAvatarUrl,
                updated_at: new Date().toISOString()
            }, { merge: true })
                .catch((dbErr) => {
                console.warn('Could not update avatar in Firestore (likely project mismatch):', dbErr.message);
            }));
        }
        // Await all parallel operations
        await Promise.all(promises);
        res.json({ message: 'Avatar uploaded successfully', avatarUrl: absoluteAvatarUrl });
    }
    catch (error) {
        console.error('Avatar upload error:', error);
        res.status(500).json({ error: 'Failed to upload avatar' });
    }
});
// Update profile name
router.patch('/update-name', auth_js_1.requireAuth, async (req, res) => {
    try {
        const { name } = req.body;
        const userId = req.user.id;
        if (!name)
            return res.status(400).json({ error: 'Name is required' });
        if (!firebase_js_1.db || !firebase_js_1.auth)
            return res.status(500).json({ error: 'Firebase services unavailable' });
        await firebase_js_1.auth.updateUser(userId, { displayName: name });
        await firebase_js_1.db.collection('profiles').doc(userId).set({
            full_name: name,
            updated_at: new Date().toISOString()
        }, { merge: true });
        res.json({ message: 'Profile name updated successfully' });
    }
    catch (error) {
        console.error('Update name error:', error);
        res.status(500).json({ error: 'Failed to update name' });
    }
});
// Save/update FCM push token for this device
router.post('/fcm-token', auth_js_1.requireAuth, async (req, res) => {
    try {
        const { fcmToken } = req.body;
        const userId = req.user.id;
        if (!fcmToken)
            return res.status(400).json({ error: 'FCM token is required' });
        if (!firebase_js_1.db)
            return res.status(500).json({ error: 'Database not initialized' });
        const profileRef = firebase_js_1.db.collection('profiles').doc(userId);
        // Ensure profile document exists
        await profileRef.set({ fcmTokens: [], updated_at: new Date().toISOString() }, { merge: true });
        // Add token to array without duplicates using FieldValue.arrayUnion
        await profileRef.update({
            fcmTokens: firebase_admin_1.default.firestore.FieldValue.arrayUnion(fcmToken),
            updated_at: new Date().toISOString()
        });
        res.json({ message: 'FCM token saved successfully' });
    }
    catch (error) {
        console.error('Save FCM token error:', error);
        res.status(500).json({ error: 'Failed to save FCM token' });
    }
});
exports.default = router;
