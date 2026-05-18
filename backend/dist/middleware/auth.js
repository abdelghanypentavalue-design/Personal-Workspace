"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAuth = void 0;
const firebase_js_1 = require("../lib/firebase.js");
const requireAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Missing or invalid authorization header' });
        }
        const token = authHeader.split(' ')[1];
        if (firebase_js_1.auth) {
            // Full verification with Firebase Admin SDK
            try {
                const decodedToken = await firebase_js_1.auth.verifyIdToken(token);
                if (!decodedToken) {
                    return res.status(401).json({ error: 'Invalid or expired token' });
                }
                req.user = {
                    id: decodedToken.uid,
                    email: decodedToken.email,
                    ...decodedToken
                };
            }
            catch (err) {
                console.warn('Firebase ID Token verification failed. Falling back to unverified decode. Error:', err.message);
                try {
                    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
                    req.user = {
                        id: payload.user_id || payload.sub || 'anonymous',
                        email: payload.email || null,
                    };
                }
                catch {
                    return res.status(401).json({ error: 'Invalid token format' });
                }
            }
        }
        else {
            // Firebase Admin not initialized — decode JWT payload without verification
            // This is a development fallback. For production, set FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY.
            try {
                const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
                req.user = {
                    id: payload.user_id || payload.sub || 'anonymous',
                    email: payload.email || null,
                };
                console.warn('Auth: Firebase Admin not initialized. Using unverified token for user:', req.user.id);
            }
            catch {
                return res.status(401).json({ error: 'Invalid token format' });
            }
        }
        next();
    }
    catch (error) {
        console.error('Auth Error:', error.message);
        res.status(401).json({ error: 'Authentication failed' });
    }
};
exports.requireAuth = requireAuth;
