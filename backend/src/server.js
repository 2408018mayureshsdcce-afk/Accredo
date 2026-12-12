require('dotenv').config();
const http = require('http');
const app = require('./app');
const { sequelize } = require('./models');
const seedDatabase = require('./seeders/seed');
const ensureAdmin = require('./seeders/ensureAdmin');
const seedWorkflowDemo = require('./seeders/seedWorkflowDemo');
const { ensureFramework, ensureKmiDemo, backfillRepository } = require('./seeders/seedIqac');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Database connection authenticated successfully.');

    // Add columns that newer features need to tables from an older build, THEN sync (creates new tables)
    await sequelize.ensureCompatibleSchema();
    await sequelize.sync();
    console.log('Database models synchronized.');

    // Auto-seed if database is freshly created
    await seedDatabase(false);

    // Guarantee a working admin login (handles old/legacy database files)
    await ensureAdmin();

    // Principal role + Faculty/HOD demo activities (no-op once activities exist)
    await seedWorkflowDemo();

    // IQAC Coordinator / Sub-Incharge: NAAC criteria 3–10 + sub-metrics, KMI demo flow, repository backfill
    await ensureFramework();
    await ensureKmiDemo();
    await backfillRepository();

    const server = http.createServer(app);
    server.listen(PORT, () => {
      console.log(`=======================================================`);
      console.log(` ACCREDO Backend Server running on port ${PORT}`);
      console.log(` Health Check: http://localhost:${PORT}/api/health`);
      console.log(` Mode: ${process.env.NODE_ENV || 'development'}`);
      console.log(` Database: ${sequelize.getDialect()}`);
      console.log(`=======================================================`);
    });
  } catch (error) {
    console.error('Failed to start ACCREDO backend server:', error);
    process.exit(1);
  }
};

startServer();
