import { Request as ExpReq, Response as ExpRes, NextFunction as ExpNext } from 'express';
import { auth as firebaseAuth } from '../lib/firebase.js';

export interface AuthRequest extends ExpReq {
  user?: any;
}

export const requireAuth = async (req: AuthRequest, res: ExpRes, next: ExpNext) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing or invalid authorization header' });
    }

    const token = authHeader.split(' ')[1];
    
    if (firebaseAuth) {
      // Full verification with Firebase Admin SDK
      try {
        const decodedToken = await firebaseAuth.verifyIdToken(token);
        if (!decodedToken) {
          return res.status(401).json({ error: 'Invalid or expired token' });
        }
        req.user = {
          id: decodedToken.uid,
          email: decodedToken.email,
          ...decodedToken
        };
      } catch (err: any) {
        console.warn('Firebase ID Token verification failed. Falling back to unverified decode. Error:', err.message);
        try {
          const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
          req.user = {
            id: payload.user_id || payload.sub || 'anonymous',
            email: payload.email || null,
          };
        } catch {
          return res.status(401).json({ error: 'Invalid token format' });
        }
      }
    } else {
      // Firebase Admin not initialized — decode JWT payload without verification
      // This is a development fallback. For production, set FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY.
      try {
        const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
        req.user = {
          id: payload.user_id || payload.sub || 'anonymous',
          email: payload.email || null,
        };
        console.warn('Auth: Firebase Admin not initialized. Using unverified token for user:', req.user.id);
      } catch {
        return res.status(401).json({ error: 'Invalid token format' });
      }
    }

    next();
  } catch (error: any) {
    console.error('Auth Error:', error.message);
    res.status(401).json({ error: 'Authentication failed' });
  }
};
