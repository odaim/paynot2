const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const path = require('path');
const app = express();

app.use(cors());
app.use(express.json());

// Serve static files from client directory
app.use('/client', express.static(path.join(__dirname, 'client')));

// Serve index.html for root path
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'client', 'index.html'));
});

// Serve settings-updated page
app.get('/settings-updated', (req, res) => {
  res.sendFile(path.join(__dirname, 'client', 'settings-updated.html'));
});

// In-memory storage for demo
let users = [];
let debts = [];
let ratings = [];
let payments = [];

// JWT Secret
const JWT_SECRET = 'demo_secret_key';

// Middleware for authentication
const authenticate = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Access denied' });
  try {
    const verified = jwt.verify(token, JWT_SECRET);
    req.user = verified;
    next();
  } catch (error) {
    res.status(400).json({ error: 'Invalid token' });
  }
};

// Auth routes
app.post('/register', (req, res) => {
   try {
     const { name, email, password, phone, businessName, language, currency } = req.body;
     console.log('Registration data received:', { name, email, phone, businessName, language, currency });

     const existingUser = users.find(u => u.email === email);
     if (existingUser) {
       return res.status(400).json({ error: 'User already exists' });
     }

     const user = {
       _id: Date.now().toString(),
       name,
       email,
       password, // In real app, hash this
       phone,
       businessName,
       language: language || 'ar',
       currency: currency || 'JOD',
       createdAt: new Date()
     };

     console.log('User created with preferences:', { language: user.language, currency: user.currency });
     users.push(user);
     const token = jwt.sign({ _id: user._id }, JWT_SECRET);
     res.json({ user, token });
   } catch (error) {
     res.status(400).json({ error: error.message });
   }
 });

app.post('/login', (req, res) => {
   try {
     const { email, password } = req.body;
     const user = users.find(u => u.email === email && u.password === password);
     if (!user) {
       return res.status(400).json({ error: 'Invalid credentials' });
     }
     console.log('User logged in:', { id: user._id, name: user.name, language: user.language, currency: user.currency });
     const token = jwt.sign({ _id: user._id }, JWT_SECRET);
     res.json({ user, token });
   } catch (error) {
     res.status(500).json({ error: error.message });
   }
 });

// Get current user info
app.get('/auth/me', authenticate, (req, res) => {
   try {
     const user = users.find(u => u._id === req.user._id);
     if (!user) {
       return res.status(404).json({ error: 'User not found' });
     }
     console.log('User info requested:', { id: user._id, name: user.name, language: user.language, currency: user.currency });
     res.json({ user });
   } catch (error) {
     res.status(500).json({ error: error.message });
   }
 });

// Update user profile
app.put('/auth/update-profile', authenticate, (req, res) => {
  try {
    const { name, email, phone, businessName, language } = req.body;
    const userIndex = users.findIndex(u => u._id === req.user._id);

    if (userIndex === -1) {
      return res.status(404).json({ error: 'المستخدم غير موجود' });
    }

    // Check if email is already taken by another user
    if (email) {
      const existingUser = users.find(u => u.email === email && u._id !== req.user._id);
      if (existingUser) {
        return res.status(400).json({ error: 'البريد الإلكتروني مستخدم بالفعل' });
      }
    }

    // Update user
    users[userIndex] = {
      ...users[userIndex],
      name: name || users[userIndex].name,
      email: email || users[userIndex].email,
      phone: phone || users[userIndex].phone,
      businessName: businessName || users[userIndex].businessName,
      language: language || users[userIndex].language
    };

    res.json({ user: users[userIndex] });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: error.message });
  }
});

// Debt routes
app.get('/debts', authenticate, (req, res) => {
  const userDebts = debts.filter(d => d.creditor === req.user._id);
  res.json(userDebts);
});

app.post('/debts', authenticate, (req, res) => {
  const debt = {
    _id: Date.now().toString(),
    ...req.body,
    creditor: req.user._id,
    status: 'pending',
    createdAt: new Date()
  };
  debts.push(debt);
  res.json(debt);
});

app.patch('/debts/:id', authenticate, (req, res) => {
  const debtIndex = debts.findIndex(d => d._id === req.params.id);
  if (debtIndex === -1) {
    return res.status(404).json({ error: 'Debt not found' });
  }
  debts[debtIndex] = { ...debts[debtIndex], ...req.body };
  res.json(debts[debtIndex]);
});

// Rating routes
app.post('/ratings', authenticate, (req, res) => {
  const { debtor, rating, comment } = req.body;
  const existingRating = ratings.find(r => r.creditor === req.user._id && r.debtor === debtor);
  if (existingRating) {
    existingRating.rating = rating;
    existingRating.comment = comment;
    res.json(existingRating);
  } else {
    const newRating = {
      _id: Date.now().toString(),
      creditor: req.user._id,
      debtor,
      rating,
      comment,
      createdAt: new Date()
    };
    ratings.push(newRating);
    res.json(newRating);
  }
});

app.get('/ratings/:debtorId', authenticate, (req, res) => {
  const rating = ratings.find(r => r.creditor === req.user._id && r.debtor === req.params.debtorId);
  if (!rating) return res.status(404).json({ error: 'Rating not found' });
  res.json(rating);
});

app.get('/ratings/average/:debtorId', (req, res) => {
  const debtorRatings = ratings.filter(r => r.debtor === req.params.debtorId);
  if (debtorRatings.length === 0) return res.json({ average: 0 });
  const average = debtorRatings.reduce((sum, r) => sum + r.rating, 0) / debtorRatings.length;
  res.json({ average: average.toFixed(1) });
});

// Payment routes
app.post('/payments', authenticate, (req, res) => {
  const payment = {
    _id: Date.now().toString(),
    ...req.body,
    date: new Date()
  };
  payments.push(payment);
  res.json(payment);
});

// User creation helper
app.post('/users', (req, res) => {
  const user = {
    _id: Date.now().toString(),
    ...req.body,
    createdAt: new Date()
  };
  users.push(user);
  res.json(user);
});

// Reports
app.get('/reports/:debtorId', authenticate, (req, res) => {
  const debtor = users.find(u => u._id === req.params.debtorId);
  const debtorDebts = debts.filter(d => d.debtor === req.params.debtorId && d.creditor === req.user._id);
  const debtorRatings = ratings.filter(r => r.debtor === req.params.debtorId);

  const averageRating = debtorRatings.length > 0 ?
    debtorRatings.reduce((sum, r) => sum + r.rating, 0) / debtorRatings.length : 0;

  res.json({
    debtor: debtor?.name || 'Unknown',
    averageRating: averageRating.toFixed(1),
    totalDebts: debtorDebts.length,
    paidDebts: debtorDebts.filter(d => d.status === 'paid').length,
    overdueDebts: debtorDebts.filter(d => d.status === 'overdue').length,
    paymentHistory: debtorDebts.map(d => ({
      amount: d.amount,
      status: d.status,
      dueDate: d.dueDate
    }))
  });
});

// Reminder routes (mock)
app.post('/debts/:id/remind', authenticate, (req, res) => {
  console.log(`Reminder sent for debt ${req.params.id}, type: ${req.body.type}`);
  res.json({ message: 'Reminder sent (demo mode)' });
});

// Subscription routes (mock for demo)
let subscriptions = [];

app.get('/subscriptions/limits', authenticate, (req, res) => {
  try {
    let subscription = subscriptions.find(s => s.user === req.user._id);

    // Create trial subscription if none exists
    if (!subscription) {
      subscription = {
        user: req.user._id,
        plan: 'trial',
        trialEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        status: 'active',
        debtsUsed: 0
      };
      subscriptions.push(subscription);
    }

    // Check if trial has expired
    if (subscription.plan === 'trial' && subscription.trialEndsAt < new Date()) {
      subscription.status = 'expired';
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

app.post('/subscriptions', authenticate, (req, res) => {
  try {
    const { plan } = req.body;

    // Check if user already has a subscription
    let subscription = subscriptions.find(s => s.user === req.user._id);

    if (subscription) {
      // Update existing subscription
      subscription.plan = plan;
      subscription.status = 'active';

      // Set trial period for new subscriptions
      if (plan !== 'trial') {
        subscription.endDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000); // 1 year
      }
    } else {
      // Create new subscription with trial
      const trialEndsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days trial
      subscription = {
        user: req.user._id,
        plan: 'trial',
        trialEndsAt,
        status: 'active',
        debtsUsed: 0
      };
      subscriptions.push(subscription);
    }

    res.json(subscription);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 PayMaster Demo Server running on port ${PORT}`);
  console.log(`📊 Using in-memory storage (no database required)`);
  console.log(`🌐 Access at: http://localhost:${PORT}/client/index.html`);
});