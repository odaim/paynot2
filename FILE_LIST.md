# قائمة ملفات نظام إدارة الديون - PayMaster

## 📁 هيكل الملفات

### الخادم (Backend)
- `server.js` - الملف الرئيسي للخادم
- `package.json` - ملف إعدادات Node.js والتبعيات
- `.env` - متغيرات البيئة (يجب تعديلها)

### قاعدة البيانات (Models)
- `models/User.js` - نموذج المستخدمين
- `models/Debt.js` - نموذج الديون
- `models/Payment.js` - نموذج المدفوعات
- `models/Rating.js` - نموذج التقييمات
- `models/Subscription.js` - نموذج الاشتراكات

### الواجهة الأمامية (Frontend)
- `client/index.html` - الصفحة الرئيسية
- `client/add-debt.html` - صفحة إضافة الديون
- `client/reports.html` - صفحة التقارير
- `client/settings.html` - صفحة الإعدادات
- `client/app.js` - ملف JavaScript الرئيسي
- `client/logo.svg` - شعار النظام

### ملفات التشغيل والإدارة
- `QUICK_START.bat` - تشغيل سريع للخادم مع فحص المتطلبات
- `STOP_SERVER.bat` - إيقاف الخادم
- `DIAGNOSE.bat` - تشخيص حالة النظام
- `start-server.bat` - تشغيل الخادم (أساسي)
- `start-server.ps1` - سكريبت PowerShell للتشغيل
- `setup-autostart.bat` - إعداد المهام المجدولة (يتطلب صلاحيات مسؤول)
- `add-to-startup.bat` - إضافة لمجلد Startup (مستخدم)

### التوثيق
- `README.md` - دليل الاستخدام الشامل
- `AUTO_START_SETUP.md` - تعليمات التشغيل التلقائي
- `FILE_LIST.md` - هذا الملف

## 🚀 كيفية الاستخدام

1. **التشغيل السريع**: `QUICK_START.bat`
2. **التشخيص**: `DIAGNOSE.bat`
3. **الإيقاف**: `STOP_SERVER.bat`
4. **الوصول**: `http://localhost:5000/client/index.html`

## ⚙️ الإعدادات المهمة

### ملف .env
```env
MONGO_URI=mongodb://localhost:27017/debt-management
JWT_SECRET=your_secret_key_here
TWILIO_SID=your_twilio_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
TWILIO_PHONE=+1234567890
TWILIO_WHATSAPP=whatsapp:+1234567890
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_email_password
```

### متطلبات النظام
- Node.js 16+
- MongoDB (محلي أو Atlas)
- اتصال إنترنت (للرسائل)

## 📞 الدعم

للمساعدة، راجع:
- `README.md` للتعليمات الشاملة
- `AUTO_START_SETUP.md` للتشغيل التلقائي
- `DIAGNOSE.bat` لتشخيص المشاكل