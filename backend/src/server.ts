import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import cron from 'node-cron';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { createClient } from '@supabase/supabase-js';
import path from 'path';
import taskRoutes from './routes/tasks.js';
import userRoutes from './routes/user.js';
import { sendTaskEmail, sendTaskSMS } from './lib/notifier.js';

dotenv.config();

const supabase = createClient(process.env.SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');

const app = express();
const PORT = process.env.PORT || 3000;

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' }
});

// Middleware
app.use(helmet());
app.use(compression());
app.use('/api/', limiter);
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(morgan('dev'));

// Static files
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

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

// Run every minute to check for tasks starting/ending
cron.schedule('* * * * *', async () => {
  console.log('Checking for tasks to notify...');
  const now = new Date();
  const oneMinuteLater = new Date(now.getTime() + 60000);

  try {
    // 1. Fetch upcoming tasks starting in the next minute
    const { data: startingTasks, error: startError } = await supabase
      .from('task_schedule')
      .select('*, tasks(*), daily_plans(*)')
      .gte('scheduled_start_time', now.toISOString())
      .lt('scheduled_start_time', oneMinuteLater.toISOString());

    if (startError) throw startError;

    // 2. Fetch tasks ending in the next minute
    const { data: endingTasks, error: endError } = await supabase
      .from('task_schedule')
      .select('*, tasks(*), daily_plans(*)')
      .gte('scheduled_end_time', now.toISOString())
      .lt('scheduled_end_time', oneMinuteLater.toISOString());

    if (endError) throw endError;

    const processNotifications = async (tasks: any[], type: 'starts' | 'ends') => {
      for (const entry of tasks) {
        const userId = entry.user_id;
        const taskName = entry.tasks.title;
        const timeStr = type === 'starts' ? entry.scheduled_start_time : entry.scheduled_end_time;

        // Fetch user auth info to get provider and email/phone
        const { data: { user }, error: userError } = await supabase.auth.admin.getUserById(userId);
        if (userError || !user) continue;

        const provider = user.app_metadata.provider;

        if (provider === 'google' && user.email && type === 'starts') {
          // Send Email only for start
          await sendTaskEmail(user.email, taskName, timeStr);
        } else if (provider === 'phone' && user.phone) {
          // Send SMS for both start and end
          await sendTaskSMS(user.phone, taskName, type === 'starts' ? 'starts' : 'ends', timeStr);
        }
      }
    };

    if (startingTasks) await processNotifications(startingTasks, 'starts');
    if (endingTasks) await processNotifications(endingTasks, 'ends');

  } catch (error) {
    console.error('Notification cron error:', error);
  }
});
