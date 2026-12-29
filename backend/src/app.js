const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const compression = require('compression');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const roleRoutes = require('./routes/roleRoutes');
const naacRoutes = require('./routes/naacRoutes');
const responsibilityRoutes = require('./routes/responsibilityRoutes');
const academicYearRoutes = require('./routes/academicYearRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const activityRoutes = require('./routes/activityRoutes');
const hodRoutes = require('./routes/hodRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const kmiRoutes = require('./routes/kmiRoutes');
const subInchargeRoutes = require('./routes/subInchargeRoutes');
const iqacRoutes = require('./routes/iqacRoutes');
const fileRoutes = require('./routes/fileRoutes');

const app = express();

// Middlewares
app.use(compression());
app.use(cors({
  origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}
// Document uploads may arrive via direct Cloudinary signed metadata OR base64 JSON (10 MB raw ≈ 14 MB base64).
app.use('/api/activities/:id/documents', express.json({ limit: '16mb' }));
// KMI submissions may carry Cloudinary signed metadata OR base64 evidence files.
app.use('/api/kmi', express.json({ limit: '56mb' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    application: 'ACCREDO Institutional Quality & Evidence Tracking API',
    timestamp: new Date().toISOString()
  });
});

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/naac', naacRoutes);
app.use('/api/responsibilities', responsibilityRoutes);
app.use('/api/academic-years', academicYearRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/activities', activityRoutes);
app.use('/api/hod', hodRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/kmi', kmiRoutes);
app.use('/api/subincharge', subInchargeRoutes);
app.use('/api/iqac', iqacRoutes);
app.use('/api/files', fileRoutes);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API Route not found: ${req.originalUrl}`
  });
});

// Centralized error handler
app.use(errorHandler);

module.exports = app;
