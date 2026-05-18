import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import cron from 'node-cron';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import path from 'path';
import taskRoutes from './routes/tasks.js';
import userRoutes from './routes/user.js';
import { sendTaskEmail, sendTaskSMS } from './lib/notifier.js';
import { db, auth } from './lib/firebase.js';
import admin from './lib/firebase.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' }
});

// Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));
app.use(compression());
app.use('/api/', limiter);
const allowedOrigins = [
  process.env.FRONTEND_URL || 'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
  'http://127.0.0.1:5175'
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (
      allowedOrigins.indexOf(origin) !== -1 || 
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    ) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
app.use(express.json());
app.use(morgan('dev'));

// Static files
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), {
  maxAge: '1y',
  etag: true,
  lastModified: true
}));

// Routes
app.use('/api/tasks', taskRoutes);
app.use('/api/user', userRoutes);

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// ─── CRON JOB: every minute check for tasks starting/ending ──────────────────
cron.schedule('* * * * *', async () => {
  if (!db || !auth) return;

  const now = new Date();
  const oneMinuteLater = new Date(now.getTime() + 60000);
  const dateStr = now.toISOString().split('T')[0];

  try {
    const plansSnapshot = await db.collection('daily_plans')
      .where('date', '==', dateStr)
      .get();

    for (const doc of plansSnapshot.docs) {
      const plan = doc.data();
      const userId = plan.user_id;
      const tasks = plan.tasks || [];

      for (const task of tasks) {
        if (task.isCompleted || task.isSkipped) continue;

        const startTime = new Date(task.scheduledStart);
        const endTime   = new Date(task.scheduledEnd);

        if (startTime >= now && startTime < oneMinuteLater) {
          await processNotification(userId, task.title, task.scheduledStart, 'starts');
        }
        if (endTime >= now && endTime < oneMinuteLater) {
          await processNotification(userId, task.title, task.scheduledEnd, 'ends');
        }
      }
    }
  } catch (error) {
    console.error('Notification cron error:', error);
  }
});

// ─── Push notification helper ─────────────────────────────────────────────────
const processNotification = async (
  userId: string,
  taskName: string,
  timeStr: string,
  type: 'starts' | 'ends'
) => {
  try {
    if (!auth || !db) return;

    const userRecord = await auth.getUser(userId);
    const title = type === 'starts' ? `⏰ Task Starting Now` : `✅ Task Ending Soon`;
    const body  = type === 'starts'
      ? `"${taskName}" is starting now. Stay focused!`
      : `"${taskName}" is ending soon. Wrap up!`;

    // 1. FCM Push Notification (mobile/background)
    try {
      const profileDoc = await db.collection('profiles').doc(userId).get();
      const fcmTokens: string[] = profileDoc.exists ? (profileDoc.data()?.fcmTokens || []) : [];

      if (fcmTokens.length > 0 && admin.apps.length) {
        const messaging = admin.messaging();
        const validTokens: string[] = [];
        const invalidTokens: string[] = [];

        await Promise.allSettled(
          fcmTokens.map(async (fcmToken) => {
            try {
              await messaging.send({
                token: fcmToken,
                notification: { title, body },
                data: { taskName, type, time: timeStr },
                webpush: {
                  notification: {
                    title,
                    body,
                    icon: '/pwa-192x192.png',
                    badge: '/pwa-192x192.png',
                    vibrate: [200, 100, 200],
                    requireInteraction: true,
                    actions: [{ action: 'open', title: 'Open App' }]
                  },
                  fcmOptions: { link: '/dashboard' }
                },
                android: {
                  notification: {
                    title,
                    body,
                    icon: 'notification_icon',
                    color: '#6366f1',
                    priority: 'high',
                    channelId: 'task_reminders'
                  },
                  priority: 'high'
                }
              });
              validTokens.push(fcmToken);
            } catch (err: any) {
              // Remove expired/invalid tokens
              if (err.code === 'messaging/registration-token-not-registered' ||
                  err.code === 'messaging/invalid-registration-token') {
                invalidTokens.push(fcmToken);
              }
            }
          })
        );

        // Clean up invalid tokens from Firestore
        if (invalidTokens.length > 0) {
          await db.collection('profiles').doc(userId).update({
            fcmTokens: admin.firestore.FieldValue.arrayRemove(...invalidTokens)
          });
        }

        console.log(`FCM sent to ${validTokens.length} devices for user ${userId}`);
      }
    } catch (fcmError) {
      console.error('FCM send error:', fcmError);
    }

    // 2. Email fallback (Google login users)
    if (userRecord.email && type === 'starts') {
      await sendTaskEmail(userRecord.email, taskName, timeStr);
    }

    // 3. SMS fallback (phone login users)
    if (userRecord.phoneNumber) {
      await sendTaskSMS(
        userRecord.phoneNumber,
        taskName,
        type === 'starts' ? 'starts' : 'ends',
        timeStr
      );
    }
  } catch (error) {
    console.error(`Failed to process notification for user ${userId}:`, error);
  }
};
