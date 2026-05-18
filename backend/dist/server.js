"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const dotenv_1 = __importDefault(require("dotenv"));
const node_cron_1 = __importDefault(require("node-cron"));
const compression_1 = __importDefault(require("compression"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const path_1 = __importDefault(require("path"));
const tasks_js_1 = __importDefault(require("./routes/tasks.js"));
const user_js_1 = __importDefault(require("./routes/user.js"));
const notifier_js_1 = require("./lib/notifier.js");
const firebase_js_1 = require("./lib/firebase.js");
const firebase_js_2 = __importDefault(require("./lib/firebase.js"));
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 3000;
// Rate limiting
const limiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later.' }
});
// Middleware
app.use((0, helmet_1.default)({
    crossOriginResourcePolicy: { policy: "cross-origin" }
}));
app.use((0, compression_1.default)());
app.use('/api/', limiter);
const allowedOrigins = [
    process.env.FRONTEND_URL || 'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:5175',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5174',
    'http://127.0.0.1:5175'
];
app.use((0, cors_1.default)({
    origin: (origin, callback) => {
        if (!origin)
            return callback(null, true);
        if (allowedOrigins.indexOf(origin) !== -1 ||
            /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
            callback(null, true);
        }
        else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true
}));
app.use(express_1.default.json());
app.use((0, morgan_1.default)('dev'));
// Static files
app.use('/uploads', express_1.default.static(path_1.default.join(__dirname, '../uploads'), {
    maxAge: '1y',
    etag: true,
    lastModified: true
}));
// Routes
app.use('/api/tasks', tasks_js_1.default);
app.use('/api/user', user_js_1.default);
// Health check
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});
// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something went wrong!' });
});
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
// ─── CRON JOB: every minute check for tasks starting/ending ──────────────────
node_cron_1.default.schedule('* * * * *', async () => {
    if (!firebase_js_1.db || !firebase_js_1.auth)
        return;
    const now = new Date();
    const oneMinuteLater = new Date(now.getTime() + 60000);
    const dateStr = now.toISOString().split('T')[0];
    try {
        const plansSnapshot = await firebase_js_1.db.collection('daily_plans')
            .where('date', '==', dateStr)
            .get();
        for (const doc of plansSnapshot.docs) {
            const plan = doc.data();
            const userId = plan.user_id;
            const tasks = plan.tasks || [];
            for (const task of tasks) {
                if (task.isCompleted || task.isSkipped)
                    continue;
                const startTime = new Date(task.scheduledStart);
                const endTime = new Date(task.scheduledEnd);
                if (startTime >= now && startTime < oneMinuteLater) {
                    await processNotification(userId, task.title, task.scheduledStart, 'starts');
                }
                if (endTime >= now && endTime < oneMinuteLater) {
                    await processNotification(userId, task.title, task.scheduledEnd, 'ends');
                }
            }
        }
    }
    catch (error) {
        console.error('Notification cron error:', error);
    }
});
// ─── Push notification helper ─────────────────────────────────────────────────
const processNotification = async (userId, taskName, timeStr, type) => {
    try {
        if (!firebase_js_1.auth || !firebase_js_1.db)
            return;
        const userRecord = await firebase_js_1.auth.getUser(userId);
        const title = type === 'starts' ? `⏰ Task Starting Now` : `✅ Task Ending Soon`;
        const body = type === 'starts'
            ? `"${taskName}" is starting now. Stay focused!`
            : `"${taskName}" is ending soon. Wrap up!`;
        // 1. FCM Push Notification (mobile/background)
        try {
            const profileDoc = await firebase_js_1.db.collection('profiles').doc(userId).get();
            const fcmTokens = profileDoc.exists ? (profileDoc.data()?.fcmTokens || []) : [];
            if (fcmTokens.length > 0 && firebase_js_2.default.apps.length) {
                const messaging = firebase_js_2.default.messaging();
                const validTokens = [];
                const invalidTokens = [];
                await Promise.allSettled(fcmTokens.map(async (fcmToken) => {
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
                    }
                    catch (err) {
                        // Remove expired/invalid tokens
                        if (err.code === 'messaging/registration-token-not-registered' ||
                            err.code === 'messaging/invalid-registration-token') {
                            invalidTokens.push(fcmToken);
                        }
                    }
                }));
                // Clean up invalid tokens from Firestore
                if (invalidTokens.length > 0) {
                    await firebase_js_1.db.collection('profiles').doc(userId).update({
                        fcmTokens: firebase_js_2.default.firestore.FieldValue.arrayRemove(...invalidTokens)
                    });
                }
                console.log(`FCM sent to ${validTokens.length} devices for user ${userId}`);
            }
        }
        catch (fcmError) {
            console.error('FCM send error:', fcmError);
        }
        // 2. Email fallback (Google login users)
        if (userRecord.email && type === 'starts') {
            await (0, notifier_js_1.sendTaskEmail)(userRecord.email, taskName, timeStr);
        }
        // 3. SMS fallback (phone login users)
        if (userRecord.phoneNumber) {
            await (0, notifier_js_1.sendTaskSMS)(userRecord.phoneNumber, taskName, type === 'starts' ? 'starts' : 'ends', timeStr);
        }
    }
    catch (error) {
        console.error(`Failed to process notification for user ${userId}:`, error);
    }
};
