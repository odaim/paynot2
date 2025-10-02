require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const twilio = require('twilio');
const cron = require('node-cron');
const app = express();

// Twilio setup (optional)
let twilioClient = null;
if (process.env.TWILIO_SID && process.env.TWILIO_SID.startsWith('AC')) {
  twilioClient = twilio(process.env.TWILIO_SID, process.env.TWILIO_AUTH_TOKEN);
}

// Email transporter (optional)
let transporter = null;
if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
}

app.use(cors({
  origin: ['http://localhost:5001', 'http://127.0.0.1:5001', 'http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'Origin', 'X-Requested-With']
}));
app.use(express.json());

// Serve static files from client directory
app.use(express.static('client'));

// Serve static files from client directory with no cache
app.use(express.static('client', {
  setHeaders: (res, path) => {
    if (path.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
  }
}));

// Use in-memory storage for development when MongoDB is not available
let users = [];
let debts = [];
let payments = [];
let ratings = [];
let subscriptions = [];

// Simple in-memory database functions
const inMemoryDB = {
  users: {
    findOne: (query) => {
      const user = users.find(user => {
        if (query.email) return user.email === query.email;
        if (query._id) return user._id === query._id;
        return false;
      });
      if (user) {
        // Add comparePassword method to the user object
        user.comparePassword = async (candidatePassword) => {
          try {
            const bcrypt = require('bcryptjs');
            return await bcrypt.compare(candidatePassword, user.password);
          } catch (error) {
            // Fallback to plain text comparison if bcrypt is not available
            return candidatePassword === user.password;
          }
        };
      }
      return user;
    },
    find: (query) => {
      if (!query) return users;
      if (query._id) return users.filter(user => user._id === query._id);
      return users;
    },
    findById: (id) => users.find(user => user._id === id),
    findByIdAndUpdate: (id, update, options) => {
      const userIndex = users.findIndex(user => user._id === id);
      if (userIndex !== -1) {
        users[userIndex] = { ...users[userIndex], ...update };
        return users[userIndex];
      }
      return null;
    },
    create: async (userData) => {
      // Hash password if bcrypt is available
      let hashedPassword = userData.password;
      try {
        const bcrypt = require('bcryptjs');
        hashedPassword = await bcrypt.hash(userData.password, 10);
      } catch (error) {
        console.log('bcrypt not available, using plain password');
      }

      const newUser = {
        ...userData,
        _id: Date.now().toString(),
        password: hashedPassword
      };
      users.push(newUser);
      return newUser;
    },
    // Add password comparison method
    comparePassword: async (candidatePassword, hashedPassword) => {
      try {
        const bcrypt = require('bcryptjs');
        return await bcrypt.compare(candidatePassword, hashedPassword);
      } catch (error) {
        // Fallback to plain text comparison if bcrypt is not available
        return candidatePassword === hashedPassword;
      }
    }
  },
  debts: {
    find: (query) => {
      if (!query) return debts;
      return debts.filter(debt => {
        if (query.creditor) return debt.creditor === query.creditor;
        if (query.debtor) return debt.debtor === query.debtor;
        return true;
      });
    },
    findById: (id) => debts.find(debt => debt._id === id),
    findByIdAndUpdate: (id, update) => {
      const debtIndex = debts.findIndex(debt => debt._id === id);
      if (debtIndex !== -1) {
        debts[debtIndex] = { ...debts[debtIndex], ...update };
        return debts[debtIndex];
      }
      return null;
    },
    findByIdAndDelete: (id) => {
      const debtIndex = debts.findIndex(debt => debt._id === id);
      if (debtIndex !== -1) {
        return debts.splice(debtIndex, 1)[0];
      }
      return null;
    },
    create: (debtData) => {
      const newDebt = { ...debtData, _id: Date.now().toString() };
      debts.push(newDebt);
      return newDebt;
    },
    countDocuments: (query) => {
      if (!query) return debts.length;
      return debts.filter(debt => {
        if (query.creditor) return debt.creditor === query.creditor;
        if (query.createdAt) return debt.createdAt >= query.createdAt.$gte;
        return true;
      }).length;
    },
    deleteMany: (query) => {
      const initialLength = debts.length;
      debts = debts.filter(debt => {
        if (query.parentContract) return debt.parentContract !== query.parentContract;
        return true;
      });
      return { deletedCount: initialLength - debts.length };
    }
  }
};

// Connect to MongoDB or use in-memory fallback
let dbConnected = false;
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/debt-management', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  serverSelectionTimeoutMS: 5000 // Timeout after 5s instead of 30s
}).then(() => {
  console.log('✅ Connected to MongoDB');
  dbConnected = true;
}).catch((error) => {
  console.log('⚠️ MongoDB connection failed, using in-memory database:', error.message);
  console.log('✅ In-memory database is ready for development');
  dbConnected = false;
});

// Use models if MongoDB is connected, otherwise use in-memory
let User, Debt, Payment, Rating, Subscription;

if (dbConnected) {
  User = require('./models/User');
  Debt = require('./models/Debt');
  Payment = require('./models/Payment');
  Rating = require('./models/Rating');
  Subscription = require('./models/Subscription');
} else {
  // In-memory models
  User = inMemoryDB.users;
  Debt = inMemoryDB.debts;
  Payment = {
    find: () => [],
    findById: () => null,
    create: (data) => ({ ...data, _id: Date.now().toString() })
  };
  Rating = {
    find: () => [],
    findOne: () => null,
    findById: () => null,
    create: (data) => ({ ...data, _id: Date.now().toString() })
  };
  Subscription = {
    findOne: () => null,
    create: (data) => ({ ...data, _id: Date.now().toString() })
  };
}

// Middleware for authentication
const authenticate = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Access denied' });
  try {
    const verified = jwt.verify(token, process.env.JWT_SECRET || 'secret');
    req.user = verified;
    next();
  } catch (error) {
    res.status(400).json({ error: 'Invalid token' });
  }
};

// Function to send reminder
async function sendReminder(debt) {
  try {
    const message = `تذكير: يرجى سداد الدين بمبلغ ${debt.amount} دينار، مستحق في ${new Date(debt.dueDate).toLocaleDateString('ar')}`;

    if (debt.phone) {
      await twilioClient.messages.create({
        body: message,
        from: process.env.TWILIO_PHONE,
        to: debt.phone
      });
      console.log(`Reminder sent to ${debt.phone} for debt ${debt._id}`);
    }

    // Update last reminder sent
    await Debt.findByIdAndUpdate(debt._id, { lastReminderSent: new Date() });
  } catch (error) {
    console.error('Error sending reminder:', error);
  }
}

// Cron job to send automatic reminders
cron.schedule('0 9 * * *', async () => { // Every day at 9 AM
  try {
    const now = new Date();

    // Daily reminders
    const dailyDebts = await Debt.find({
      reminderFrequency: 'daily',
      status: { $ne: 'paid' },
      $or: [
        { lastReminderSent: { $exists: false } },
        { lastReminderSent: { $lt: new Date(now.getTime() - 24 * 60 * 60 * 1000) } }
      ]
    }).populate('debtor');

    for (const debt of dailyDebts) {
      await sendReminder(debt);
    }

    // Weekly reminders
    const weeklyDebts = await Debt.find({
      reminderFrequency: 'weekly',
      status: { $ne: 'paid' },
      $or: [
        { lastReminderSent: { $exists: false } },
        { lastReminderSent: { $lt: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) } }
      ]
    }).populate('debtor');

    for (const debt of weeklyDebts) {
      await sendReminder(debt);
    }

    // Monthly reminders
    const monthlyDebts = await Debt.find({
      reminderFrequency: 'monthly',
      status: { $ne: 'paid' },
      $or: [
        { lastReminderSent: { $exists: false } },
        { lastReminderSent: { $lt: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) } }
      ]
    }).populate('debtor');

    for (const debt of monthlyDebts) {
      await sendReminder(debt);
    }

    console.log('Automatic reminders sent successfully');
  } catch (error) {
    console.error('Error in cron job:', error);
  }
});

// Auth Routes
app.post('/register', async (req, res) => {
  try {
    console.log('=== REGISTRATION REQUEST ===');
    console.log('Registration request received:', req.body);
    console.log('Headers:', req.headers);

    const { name, email, password, phone, businessName, currency, language } = req.body;

    // Validate required fields
    if (!name || !email || !password || !currency || !language) {
      console.log('❌ Missing required fields');
      console.log('Name:', !!name, 'Email:', !!email, 'Password:', !!password, 'Currency:', !!currency, 'Language:', !!language);
      return res.status(400).json({
        error: 'جميع الحقول مطلوبة',
        details: 'يرجى التأكد من ملء الاسم والبريد الإلكتروني وكلمة المرور والعملة واللغة'
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      console.log('❌ Invalid email format:', email);
      return res.status(400).json({ error: 'صيغة البريد الإلكتروني غير صحيحة' });
    }

    // Check if user already exists
    console.log('🔍 Checking if user exists...');
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      console.log('❌ User already exists:', email);
      return res.status(400).json({ error: 'البريد الإلكتروني مستخدم بالفعل' });
    }

    console.log('✅ Creating new user...');
    let user;
    try {
      if (dbConnected) {
        console.log('📊 Using MongoDB for user creation');
        user = new User({ name, email, password, phone, businessName, currency, language });
        await user.save();
      } else {
        console.log('💾 Using in-memory database for user creation');
        user = await User.create({ name, email, password, phone, businessName, currency, language });
      }
      console.log('✅ User saved successfully:', user._id);
    } catch (saveError) {
      console.error('❌ Error saving user:', saveError);
      return res.status(500).json({
        error: 'فشل في حفظ المستخدم',
        details: saveError.message
      });
    }

    const token = jwt.sign({ _id: user._id }, process.env.JWT_SECRET || 'secret');
    console.log('✅ JWT token generated');

    // Return user data without password
    const userResponse = {
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      businessName: user.businessName,
      currency: user.currency,
      language: user.language
    };

    console.log('✅ Registration successful for:', email);
    console.log('=== REGISTRATION COMPLETE ===');
    res.json({ user: userResponse, token });
  } catch (error) {
    console.error('❌ Registration error:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({
      error: 'حدث خطأ في التسجيل',
      message: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

app.post('/login', async (req, res) => {
  try {
    console.log('Login request received for:', req.body.email);

    const { email, password } = req.body;

    // Validate required fields
    if (!email || !password) {
      console.log('Missing email or password');
      return res.status(400).json({ error: 'البريد الإلكتروني وكلمة المرور مطلوبان' });
    }

    const user = await User.findOne({ email });
    console.log('User found:', user ? 'Yes' : 'No');

    if (!user) {
      console.log('User not found:', email);
      return res.status(400).json({ error: 'البريد الإلكتروني غير مسجل' });
    }

    const isPasswordValid = await user.comparePassword(password);
    console.log('Password valid:', isPasswordValid);

    if (!isPasswordValid) {
      console.log('Invalid password for user:', email);
      return res.status(400).json({ error: 'كلمة المرور غير صحيحة' });
    }

    const token = jwt.sign({ _id: user._id }, process.env.JWT_SECRET || 'secret');
    console.log('Login successful for:', email);

    // Return user data without password
    const userResponse = {
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      businessName: user.businessName,
      currency: user.currency,
      language: user.language
    };

    res.json({ user: userResponse, token });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/auth/me', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    res.json({ user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/auth/update-profile', authenticate, async (req, res) => {
  try {
    const { name, email, phone, businessName, language } = req.body;

    // Check if email is already taken by another user
    if (email) {
      const existingUser = await User.findOne({ email, _id: { $ne: req.user._id } });
      if (existingUser) {
        return res.status(400).json({ error: 'البريد الإلكتروني مستخدم بالفعل' });
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { name, email, phone, businessName, language },
      { new: true, runValidators: true }
    );

    if (!updatedUser) {
      return res.status(404).json({ error: 'المستخدم غير موجود' });
    }

    res.json({ user: updatedUser });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: error.message });
  }
});

// Routes
console.log('🚀 Registering search endpoint...');
app.get('/users/search', async (req, res) => {
  console.log('🔍 Search endpoint called with query:', req.query);
  try {
    const { name } = req.query;
    console.log('🔍 Searching for user with name:', name);
    const user = await User.findOne({ name: new RegExp(name, 'i') });
    console.log('🔍 Search result:', user ? 'Found' : 'Not found', user);
    res.json(user);
  } catch (error) {
    console.error('❌ Search error:', error);
    res.status(500).json({ error: error.message });
  }
});
console.log('✅ Search endpoint registered');

app.post('/users', async (req, res) => {
  try {
    const user = new User(req.body);
    await user.save();
    res.json(user);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/debts', authenticate, async (req, res) => {
  try {
    const debts = await Debt.find({ creditor: req.user._id }).populate('creditor debtor');
    res.json(debts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/debts', authenticate, async (req, res) => {
  try {
    console.log('Creating debt with data:', req.body);

    // Check subscription limits
    const subscription = await Subscription.findOne({ user: req.user._id }) ||
      new Subscription({ user: req.user._id, plan: 'trial', trialEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) });

    // Check if trial expired
    if (subscription.plan === 'trial' && subscription.trialEndsAt < new Date()) {
      return res.status(400).json({
        error: 'انتهت الفترة التجريبية. يرجى الاشتراك في إحدى الخطط.',
        upgradeRequired: true
      });
    }

    // Get plan limits
    const planLimits = {
      trial: 5,
      starter: 100,
      professional: 500,
      enterprise: 2000,
      unlimited: -1
    };

    const maxDebts = planLimits[subscription.plan] || 5;

    // Count current month's debts
    const currentMonth = new Date();
    const startOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const debtsThisMonth = await Debt.countDocuments({
      creditor: req.user._id,
      createdAt: { $gte: startOfMonth }
    });

    if (maxDebts !== -1 && debtsThisMonth >= maxDebts) {
      return res.status(400).json({
        error: `لقد وصلت للحد الأقصى من الديون هذا الشهر (${maxDebts}). يرجى الترقية لخطة أعلى.`,
        upgradeRequired: true,
        currentPlan: subscription.plan,
        maxDebts
      });
    }

    const debt = new Debt({ ...req.body, creditor: req.user._id });
    console.log('Debt object before save:', debt);
    await debt.save();
    console.log('Debt saved successfully:', debt._id);

    // Update subscription usage
    if (subscription.debtsUsed !== undefined) {
      subscription.debtsUsed += 1;
      await subscription.save();
    }

    res.json(debt);
  } catch (error) {
    console.error('Error creating debt:', error);
    res.status(400).json({ error: error.message });
  }
});

app.patch('/debts/:id', authenticate, async (req, res) => {
  try {
    const debt = await Debt.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(debt);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/debts/:id', authenticate, async (req, res) => {
  try {
    console.log('Delete request for debt ID:', req.params.id);
    console.log('User ID:', req.user._id);

    const debt = await Debt.findById(req.params.id);
    console.log('Found debt:', debt);

    if (!debt) {
      console.log('Debt not found');
      return res.status(404).json({ error: 'الدين غير موجود' });
    }

    if (debt.creditor.toString() !== req.user._id.toString()) {
      console.log('User is not the creditor. Debt creditor:', debt.creditor, 'User:', req.user._id);
      return res.status(403).json({ error: 'لا تملك صلاحية حذف هذا الدين' });
    }

    // If it's a rental contract installment, don't allow deletion of individual installments
    if (debt.parentContract) {
      console.log('Cannot delete rental installment');
      return res.status(400).json({ error: 'لا يمكن حذف دفعة فردية من عقد إيجار. احذف العقد الرئيسي.' });
    }

    // If it's a main rental contract (reference record), delete all installments too
    if (debt.debtType === 'rent' && debt.contractValue && debt.amount === 0) {
      console.log('Deleting rental contract installments');
      await Debt.deleteMany({ parentContract: debt._id });
    }

    await Debt.findByIdAndDelete(req.params.id);
    console.log('Debt deleted successfully');
    res.json({ message: 'تم حذف الدين بنجاح' });
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/payments', async (req, res) => {
  try {
    const payment = new Payment(req.body);
    await payment.save();
    res.json(payment);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Reminder routes
app.post('/debts/:id/remind', authenticate, async (req, res) => {
  try {
    const debt = await Debt.findById(req.params.id).populate('debtor');
    if (!debt || debt.creditor.toString() !== req.user._id.toString()) {
      return res.status(404).json({ error: 'Debt not found' });
    }
    const { type } = req.body; // 'sms', 'whatsapp', 'email'
    const phone = debt.phone || debt.debtor.phone;
    const email = debt.debtor.email;
    const message = `تذكير: يرجى سداد الدين بمبلغ ${debt.amount} دينار، مستحق في ${new Date(debt.dueDate).toLocaleDateString('ar')}`;

    if (type === 'sms' && phone && twilioClient) {
      await twilioClient.messages.create({
        body: message,
        from: process.env.TWILIO_PHONE,
        to: phone
      });
    } else if (type === 'whatsapp' && phone && twilioClient) {
      await twilioClient.messages.create({
        body: message,
        from: `whatsapp:${process.env.TWILIO_WHATSAPP}`,
        to: `whatsapp:${phone}`
      });
    } else if (type === 'email' && email && transporter) {
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: email,
        subject: 'تذكير بسداد الدين',
        text: message
      });
    } else {
      return res.status(400).json({ error: 'Service not configured or invalid type' });
    }
    res.json({ message: 'Reminder sent' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Rating routes
app.post('/ratings', authenticate, async (req, res) => {
  try {
    const { debtor, rating, comment } = req.body;
    const existingRating = await Rating.findOne({ creditor: req.user._id, debtor });
    if (existingRating) {
      existingRating.rating = rating;
      existingRating.comment = comment;
      await existingRating.save();
      res.json(existingRating);
    } else {
      const newRating = new Rating({ creditor: req.user._id, debtor, rating, comment });
      await newRating.save();
      res.json(newRating);
    }
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/ratings/:debtorId', authenticate, async (req, res) => {
  try {
    const rating = await Rating.findOne({ creditor: req.user._id, debtor: req.params.debtorId });
    if (!rating) return res.status(404).json({ error: 'Rating not found' });
    res.json(rating);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get average rating for a debtor
app.get('/ratings/average/:debtorId', async (req, res) => {
  try {
    const ratings = await Rating.find({ debtor: req.params.debtorId });
    if (ratings.length === 0) return res.json({ average: 0 });
    const average = ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length;
    res.json({ average: average.toFixed(1) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Automatic rating calculation
app.post('/ratings/auto/:debtorId', authenticate, async (req, res) => {
  try {
    const debts = await Debt.find({ debtor: req.params.debtorId, creditor: req.user._id });
    const totalDebts = debts.length;
    const paidDebts = debts.filter(d => d.status === 'paid').length;
    const overdueDebts = debts.filter(d => d.status === 'overdue').length;

    let autoRating = 5; // Default excellent
    if (overdueDebts > totalDebts * 0.5) autoRating = 1; // Poor
    else if (overdueDebts > totalDebts * 0.3) autoRating = 2; // Bad
    else if (overdueDebts > totalDebts * 0.1) autoRating = 3; // Fair
    else if (paidDebts < totalDebts * 0.8) autoRating = 4; // Good

    // Update or create rating
    const existingRating = await Rating.findOne({ creditor: req.user._id, debtor: req.params.debtorId });
    if (existingRating) {
      existingRating.rating = autoRating;
      existingRating.comment = `تقييم تلقائي: ${paidDebts}/${totalDebts} مدفوعة، ${overdueDebts} متأخرة`;
      await existingRating.save();
      res.json(existingRating);
    } else {
      const newRating = new Rating({
        creditor: req.user._id,
        debtor: req.params.debtorId,
        rating: autoRating,
        comment: `تقييم تلقائي: ${paidDebts}/${totalDebts} مدفوعة، ${overdueDebts} متأخرة`
      });
      await newRating.save();
      res.json(newRating);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Paid reports
app.get('/reports/:debtorId', authenticate, async (req, res) => {
  try {
    // In real app, check if user has paid for this report
    const debtor = await User.findById(req.params.debtorId);
    const ratings = await Rating.find({ debtor: req.params.debtorId });
    const debts = await Debt.find({ debtor: req.params.debtorId, creditor: req.user._id });
    const averageRating = ratings.length > 0 ? ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length : 0;
    const totalDebts = debts.length;
    const paidDebts = debts.filter(d => d.status === 'paid').length;
    const overdueDebts = debts.filter(d => d.status === 'overdue').length;
    res.json({
      debtor: debtor.name,
      averageRating: averageRating.toFixed(1),
      totalDebts,
      paidDebts,
      overdueDebts,
      paymentHistory: debts.map(d => ({ amount: d.amount, status: d.status, dueDate: d.dueDate }))
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Subscription routes
app.post('/subscriptions', authenticate, async (req, res) => {
  try {
    const { plan } = req.body;

    // Check if user already has a subscription
    let subscription = await Subscription.findOne({ user: req.user._id });

    if (subscription) {
      // Update existing subscription
      subscription.plan = plan;
      subscription.status = 'active';

      // Set trial period for new subscriptions
      if (plan !== 'trial') {
        subscription.endDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000); // 1 year
      }

      await subscription.save();
    } else {
      // Create new subscription with trial
      const trialEndsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days trial
      subscription = new Subscription({
        user: req.user._id,
        plan: 'trial',
        trialEndsAt,
        status: 'active'
      });
      await subscription.save();
    }

    res.json(subscription);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/subscriptions', authenticate, async (req, res) => {
  try {
    let subscription = await Subscription.findOne({ user: req.user._id });

    // Create trial subscription if none exists
    if (!subscription) {
      const trialEndsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days trial
      subscription = new Subscription({
        user: req.user._id,
        plan: 'trial',
        trialEndsAt,
        status: 'active'
      });
      await subscription.save();
    }

    // Check if trial has expired
    if (subscription.plan === 'trial' && subscription.trialEndsAt < new Date()) {
      subscription.status = 'expired';
      await subscription.save();
    }

    res.json(subscription);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get subscription limits
app.get('/subscriptions/limits', authenticate, async (req, res) => {
  try {
    const subscription = await Subscription.findOne({ user: req.user._id });

    if (!subscription) {
      return res.json({
        plan: 'trial',
        maxDebts: 5,
        remainingDays: 30,
        isTrial: true,
        price: 0
      });
    }

    const planLimits = {
      trial: { maxDebts: 5, price: 0, name: 'تجريبي' },
      starter: { maxDebts: 100, price: 100, name: 'مبتدئ' },
      professional: { maxDebts: 500, price: 100, name: 'محترف' },
      enterprise: { maxDebts: 2000, price: 100, name: 'مؤسسي' },
      unlimited: { maxDebts: -1, price: 100, name: 'غير محدود' }
    };

    const limit = planLimits[subscription.plan];
    const isTrial = subscription.plan === 'trial';
    const remainingDays = isTrial ?
      Math.ceil((subscription.trialEndsAt - new Date()) / (1000 * 60 * 60 * 24)) : 0;

    res.json({
      plan: subscription.plan,
      maxDebts: limit.maxDebts,
      remainingDays,
      isTrial,
      price: limit.price,
      name: limit.name,
      status: subscription.status
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Global error handler:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
});

// Handle preflight requests
app.options('*', cors({
  origin: ['http://localhost:5001', 'http://127.0.0.1:5001', 'http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'Origin', 'X-Requested-With']
}));

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    await mongoose.connection.db.admin().ping();
    res.json({
      status: 'OK',
      database: 'Connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      status: 'Error',
      database: 'Disconnected',
      error: error.message
    });
  }
});

// Test endpoint
app.get('/test', (req, res) => {
  res.json({
    message: 'Server is working!',
    timestamp: new Date().toISOString()
  });
});

// Test user creation endpoint
app.get('/test-users', async (req, res) => {
  try {
    const users = await User.find().select('name email currency language createdAt').limit(10);
    res.json({
      message: 'Users retrieved successfully',
      count: users.length,
      users: users
    });
  } catch (error) {
    console.error('Error retrieving users:', error);
    res.status(500).json({ error: error.message });
  }
});

// Serve main page with no cache headers
app.get('/', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.sendFile(__dirname + '/client/landing.html');
});

// Serve client files directly
app.get('/client/:filename', (req, res) => {
  res.sendFile(__dirname + '/client/' + req.params.filename);
});

// Serve settings-updated page
app.get('/settings-updated', (req, res) => {
  res.sendFile(__dirname + '/client/settings-updated.html');
});

// Simple test for search
app.get('/test-search', async (req, res) => {
  try {
    const users = await User.find().limit(5);
    res.json({
      message: 'Search test successful',
      userCount: users.length,
      users: users.map(u => ({ name: u.name, email: u.email }))
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 404 handler - must be last
app.use((req, res) => {
  console.log('404 for:', req.method, req.url);
  res.status(404).json({ error: 'Route not found' });
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log('=== 🚀 PAYNOT SERVER STARTED ===');
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`🌐 Access the application at: http://localhost:${PORT}/`);
  console.log(`📊 Database status: ${dbConnected ? 'MongoDB Connected' : 'In-Memory Mode'}`);
  console.log(`🔧 CORS enabled for: http://localhost:${PORT}`);
  console.log(`📱 Ready for testing registration and login`);
  console.log('=== 🎯 SERVER READY ===');
});