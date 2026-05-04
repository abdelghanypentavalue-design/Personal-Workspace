import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      // Navigation
      "Dashboard": "Dashboard",
      "Daily Setup": "Daily Setup",
      "Settings": "Settings",
      "Reports": "Reports",
      
      // Auth
      "Welcome": "Welcome to Personal Workspace",
      "Login": "Login",
      "Sign in to organize your day": "Sign in to organize your day",
      "Continue with Google": "Continue with Google",
      "Or": "Or",
      "Phone Number": "Phone Number",
      "Send OTP": "Send OTP",
      "Sending...": "Sending...",
      "Enter 6-digit OTP": "Enter 6-digit OTP",
      "Verify OTP": "Verify OTP",
      "Verifying...": "Verifying...",
      "Back to phone input": "Back to phone input",

      // Dashboard
      "Welcome back": "Welcome back",
      "Today's Schedule": "Today's Schedule",
      "No tasks scheduled": "No tasks scheduled for today yet.",
      "Go to Daily Setup": "Go to Daily Setup",
      "Tasks Completed": "Tasks Completed",
      "Tasks Remaining": "Tasks Remaining",
      "Productivity Score": "Productivity Score",
      "Time Remaining": "Time Remaining",
      "Current Task": "Current Task",
      "Start Task": "Start Task",
      "Complete Task": "Complete Task",
      "Skip Task": "Skip Task",

      // Daily Setup
      "Plan your day": "Plan your 4 most important tasks for the day.",
      "Start Time": "Start Time",
      "When do you want to start?": "When do you want to start your day?",
      "Your 4 Tasks": "Your 4 Tasks",
      "Task Title": "Task Title",
      "Optional description": "Optional description...",
      "Minutes": "Min",
      "Analyze & Generate Plan": "Analyze & Generate Plan",
      "Generating...": "Generating...",
      "AI Suggested Order": "AI Suggested Order",
      "Accept AI Order": "Accept AI Order",
      "Use My Order": "Use My Order",
      "Start My Day": "Start My Day",

      // Settings
      "Theme": "Theme",
      "Language": "Language",
      "Dark": "Dark",
      "Light": "Light",
      "English": "English",
      "Arabic": "Arabic",
      "Notifications": "Notifications",
      "Enable Notifications": "Enable Notifications",
      "Logout": "Logout",
      "Profile": "Profile",

      // Reports
      "Daily Report": "Daily Report",
      "Completed": "Completed",
      "Missed": "Missed",
      "Total Time": "Total Time",
      "No reports yet": "No reports yet. Complete a day to see your report.",
      "minutes": "minutes",
      "History": "History",
      "Edit Task": "Edit Task",
      "Save Changes": "Save Changes",
      "Cancel": "Cancel",
      "Description": "Description",
      "Duration": "Duration",
      "HH:MM": "HH:MM",
      "Saving...": "Saving...",
      "Please enter valid title and time formats (HH:MM)": "Please enter valid title and time formats (HH:MM)",
    }
  },
  ar: {
    translation: {
      // Navigation
      "Dashboard": "لوحة القيادة",
      "Daily Setup": "الإعداد اليومي",
      "Settings": "الإعدادات",
      "Reports": "التقارير",

      // Auth
      "Welcome": "مرحباً بك في مساحة العمل الشخصية",
      "Login": "تسجيل الدخول",
      "Sign in to organize your day": "سجّل الدخول لتنظيم يومك",
      "Continue with Google": "المتابعة بحساب جوجل",
      "Or": "أو",
      "Phone Number": "رقم الهاتف",
      "Send OTP": "إرسال رمز التحقق",
      "Sending...": "جاري الإرسال...",
      "Enter 6-digit OTP": "أدخل رمز التحقق المكون من 6 أرقام",
      "Verify OTP": "تحقق من الرمز",
      "Verifying...": "جاري التحقق...",
      "Back to phone input": "العودة لإدخال الهاتف",

      // Dashboard
      "Welcome back": "مرحباً بعودتك",
      "Today's Schedule": "جدول اليوم",
      "No tasks scheduled": "لا توجد مهام مجدولة لليوم بعد.",
      "Go to Daily Setup": "الذهاب للإعداد اليومي",
      "Tasks Completed": "المهام المكتملة",
      "Tasks Remaining": "المهام المتبقية",
      "Productivity Score": "نقاط الإنتاجية",
      "Time Remaining": "الوقت المتبقي",
      "Current Task": "المهمة الحالية",
      "Start Task": "بدء المهمة",
      "Complete Task": "إكمال المهمة",
      "Skip Task": "تخطي المهمة",

      // Daily Setup
      "Plan your day": "خطط لأهم 4 مهام في يومك.",
      "Start Time": "وقت البدء",
      "When do you want to start?": "متى تريد أن تبدأ يومك؟",
      "Your 4 Tasks": "مهامك الأربعة",
      "Task Title": "عنوان المهمة",
      "Optional description": "وصف اختياري...",
      "Minutes": "دقيقة",
      "Analyze & Generate Plan": "تحليل وإنشاء الخطة",
      "Generating...": "جاري الإنشاء...",
      "AI Suggested Order": "الترتيب المقترح بالذكاء الاصطناعي",
      "Accept AI Order": "قبول ترتيب الذكاء الاصطناعي",
      "Use My Order": "استخدام ترتيبي",
      "Start My Day": "ابدأ يومي",

      // Settings
      "Theme": "المظهر",
      "Language": "اللغة",
      "Dark": "داكن",
      "Light": "فاتح",
      "English": "الإنجليزية",
      "Arabic": "العربية",
      "Notifications": "الإشعارات",
      "Enable Notifications": "تفعيل الإشعارات",
      "Logout": "تسجيل الخروج",
      "Profile": "الملف الشخصي",

      // Reports
      "Daily Report": "التقرير اليومي",
      "Completed": "مكتملة",
      "Missed": "فائتة",
      "Total Time": "الوقت الإجمالي",
      "No reports yet": "لا توجد تقارير بعد. أكمل يومك لرؤية تقريرك.",
      "minutes": "دقيقة",
      "History": "السجل",
      "Edit Task": "تعديل المهمة",
      "Save Changes": "حفظ التغييرات",
      "Cancel": "إلغاء",
      "Description": "الوصف",
      "Duration": "المدة",
      "HH:MM": "س:د",
      "Saving...": "جاري الحفظ...",
      "Please enter valid title and time formats (HH:MM)": "يرجى إدخال عنوان وتنسيقات وقت صالحة (س:د)",
    }
  }
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: 'en',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false
    }
  });

export default i18n;
