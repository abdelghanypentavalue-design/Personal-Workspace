"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.localDb = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const crypto_1 = __importDefault(require("crypto"));
const DB_PATH = path_1.default.join(__dirname, '../../db.json');
const getEmptyData = () => ({ daily_plans: [], profiles: {} });
const readDb = () => {
    try {
        if (!fs_1.default.existsSync(DB_PATH)) {
            fs_1.default.writeFileSync(DB_PATH, JSON.stringify(getEmptyData(), null, 2));
            return getEmptyData();
        }
        const content = fs_1.default.readFileSync(DB_PATH, 'utf-8');
        return JSON.parse(content);
    }
    catch (err) {
        console.error('Error reading local db:', err);
        return getEmptyData();
    }
};
const writeDb = (data) => {
    try {
        fs_1.default.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
    }
    catch (err) {
        console.error('Error writing local db:', err);
    }
};
exports.localDb = {
    getPlan: (userId, date) => {
        const data = readDb();
        return data.daily_plans.find(p => p.user_id === userId && p.date === date) || null;
    },
    getHistory: (userId) => {
        const data = readDb();
        return data.daily_plans
            .filter(p => p.user_id === userId)
            .sort((a, b) => b.date.localeCompare(a.date))
            .slice(0, 30);
    },
    savePlan: (userId, plan) => {
        const data = readDb();
        let planId = plan.id;
        if (!planId) {
            const existing = data.daily_plans.find(p => p.user_id === userId && p.date === plan.date);
            planId = existing ? existing.id : crypto_1.default.randomUUID();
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
        }
        else {
            data.daily_plans.push(planToSave);
        }
        writeDb(data);
        return planToSave;
    },
    updateTask: (userId, planId, taskIndex, updates) => {
        const data = readDb();
        const plan = data.daily_plans.find(p => p.user_id === userId && p.id === planId);
        if (!plan)
            return null;
        if (!plan.tasks || taskIndex < 0 || taskIndex >= plan.tasks.length)
            return null;
        plan.tasks[taskIndex] = { ...plan.tasks[taskIndex], ...updates };
        const completed = plan.tasks.filter((t) => t.isCompleted).length;
        plan.productivityScore = Math.round((completed / plan.tasks.length) * 100);
        writeDb(data);
        return plan;
    },
    deletePlan: (userId, planId) => {
        const data = readDb();
        const initialLen = data.daily_plans.length;
        data.daily_plans = data.daily_plans.filter(p => !(p.user_id === userId && p.id === planId));
        writeDb(data);
        return data.daily_plans.length < initialLen;
    },
    saveProfile: (userId, profileUpdates) => {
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
