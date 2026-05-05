import { Router } from 'express';
import { requireAuth, AuthRequest } from '../middleware/auth.js';
import { createClient } from '@supabase/supabase-js';
import multer from 'multer';
import path from 'path';

const router = Router();
const supabase = createClient(process.env.SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');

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
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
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
    const avatarUrl = `/uploads/${req.file.filename}`;

    // Update Supabase user metadata
    const { data, error } = await supabase.auth.admin.updateUserById(userId, {
      user_metadata: { avatar_url: avatarUrl }
    });

    if (error) throw error;

    res.json({ message: 'Avatar uploaded successfully', avatarUrl });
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

    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }

    const { data, error } = await supabase.auth.admin.updateUserById(userId, {
      user_metadata: { full_name: name }
    });

    if (error) throw error;

    res.json({ message: 'Profile name updated successfully' });
  } catch (error: any) {
    console.error('Update name error:', error);
    res.status(500).json({ error: 'Failed to update name' });
  }
});

export default router;
