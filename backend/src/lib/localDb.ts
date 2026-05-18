import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const DB_PATH = path.join(__dirname, '../../db.json');

interface LocalData {
  daily_plans: any[];
  profiles: Record<string, any>;
}

const getEmptyData = (): LocalData => ({ daily_plans: [], profiles: {} });

const readDb = (): LocalData => {
  try {
    if (!fs.existsSync(DB_PATH)) {
      fs.writeFileSync(DB_PATH, JSON.stringify(getEmptyData(), null, 2));
      return getEmptyData();
    }
    const content = fs.readFileSync(DB_PATH, 'utf-8');
    return JSON.parse(content);
  } catch (err) {
    console.error('Error reading local db:', err);
    return getEmptyData();
  }
};

const writeDb = (data: LocalData) => {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('Error writing local db:', err);
  }
};

export const localDb = {
  getPlan: (userId: string, date: string) => {
    const data = readDb();
    return data.daily_plans.find(p => p.user_id === userId && p.date === date) || null;
  },
  getHistory: (userId: string) => {
    const data = readDb();
    return data.daily_plans
      .filter(p => p.user_id === userId)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 30);
  },
  savePlan: (userId: string, plan: any) => {
    const data = readDb();
    let planId = plan.id;
    if (!planId) {
      const existing = data.daily_plans.find(p => p.user_id === userId && p.date === plan.date);
      planId = existing ? existing.id : crypto.randomUUID();
    }
    
    const idx = data.daily_plans.findIndex(p => p.id === planId);
    const planToSave = {
      ...plan,
      id: planId,
      user_id: userId,
      updated_at: new Date().toISOString()
    };
    
    if (idx >= 0) {
      data.daily_plans[idx] = { ...data.daily_plans[idx], ...planToSave };
    } else {
      data.daily_plans.push(planToSave);
    }
    writeDb(data);
    return planToSave;
  },
  updateTask: (userId: string, planId: string, taskIndex: number, updates: any) => {
    const data = readDb();
    const plan = data.daily_plans.find(p => p.user_id === userId && p.id === planId);
    if (!plan) return null;
    if (!plan.tasks || taskIndex < 0 || taskIndex >= plan.tasks.length) return null;
    
    plan.tasks[taskIndex] = { ...plan.tasks[taskIndex], ...updates };
    const completed = plan.tasks.filter((t: any) => t.isCompleted).length;
    plan.productivityScore = Math.round((completed / plan.tasks.length) * 100);
    
    writeDb(data);
    return plan;
  },
  deletePlan: (userId: string, planId: string) => {
    const data = readDb();
    const initialLen = data.daily_plans.length;
    data.daily_plans = data.daily_plans.filter(p => !(p.user_id === userId && p.id === planId));
    writeDb(data);
    return data.daily_plans.length < initialLen;
  },
  saveProfile: (userId: string, profileUpdates: any) => {
    const data = readDb();
    data.profiles[userId] = {
      ...(data.profiles[userId] || {}),
      ...profileUpdates,
      updated_at: new Date().toISOString()
    };
    writeDb(data);
    return data.profiles[userId];
  }
};
