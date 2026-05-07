"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendTaskSMS = exports.sendTaskEmail = void 0;
const nodemailer_1 = __importDefault(require("nodemailer"));
const twilio_1 = __importDefault(require("twilio"));
// Email configuration (Placeholders - Use Environment Variables in Production)
const transporter = nodemailer_1.default.createTransport({
    host: process.env.SMTP_HOST || 'smtp.example.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: false,
    auth: {
        user: process.env.SMTP_USER || 'user@example.com',
        pass: process.env.SMTP_PASS || 'password'
    }
});
// SMS configuration (Placeholders - Use Environment Variables in Production)
const twilioClient = (0, twilio_1.default)(process.env.TWILIO_ACCOUNT_SID || 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', process.env.TWILIO_AUTH_TOKEN || 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx');
const TWILIO_PHONE_NUMBER = process.env.TWILIO_PHONE_NUMBER || '+1234567890';
const sendTaskEmail = async (email, taskName, startTime) => {
    try {
        const formattedTime = new Date(startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const mailOptions = {
            from: `"Personal Workspace" <${process.env.SMTP_USER || 'noreply@workspace.com'}>`,
            to: email,
            subject: `Reminder: ${taskName} starts at ${formattedTime}`,
            html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 12px; padding: 24px; background-color: #ffffff;">
          <h1 style="color: #6d28d9; margin-bottom: 16px;">Task Reminder</h1>
          <p style="font-size: 16px; color: #333333;">Hello,</p>
          <p style="font-size: 16px; color: #333333;">This is a reminder that your task <strong>"${taskName}"</strong> is scheduled to start at <strong>${formattedTime}</strong>.</p>
          <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #eeeeee; font-size: 12px; color: #888888; text-align: center;">
            © 2026 Personal Workspace. All rights reserved.
          </div>
        </div>
      `
        };
        const info = await transporter.sendMail(mailOptions);
        console.log('Email sent:', info.messageId);
        return true;
    }
    catch (error) {
        console.error('Failed to send email:', error);
        return false;
    }
};
exports.sendTaskEmail = sendTaskEmail;
const sendTaskSMS = async (phoneNumber, taskName, timeLabel, timeStr) => {
    try {
        const formattedTime = new Date(timeStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const message = await twilioClient.messages.create({
            body: `Personal Workspace Reminder: "${taskName}" ${timeLabel} at ${formattedTime}. Don't forget!`,
            from: TWILIO_PHONE_NUMBER,
            to: phoneNumber
        });
        console.log('SMS sent:', message.sid);
        return true;
    }
    catch (error) {
        console.error('Failed to send SMS:', error);
        return false;
    }
};
exports.sendTaskSMS = sendTaskSMS;
