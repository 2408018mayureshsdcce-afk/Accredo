require('dotenv').config();
const http = require('http');
const app = require('./app');
const { sequelize, User } = require('./models');
const seedDatabase = require('./seeders/seed');
const ensureAdmin = require('./seeders/ensureAdmin');
const seedWorkflowDemo = require('./seeders/seedWorkflowDemo');
const { ensureFramework, ensureKmiDemo, backfillRepository } = require('./seeders/seedIqac');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    const t0 = Date.now();
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log(`Database connected (${Date.now() - t0} ms).`);

    // In production with PostgreSQL migrations, set SKIP_STARTUP_SYNC=true and SKIP_STARTUP_SEED=true
    // to eliminate multi-second cold-start overhead on every container spin-up.
    if (process.env.SKIP_STARTUP_SYNC !== 'true') {
      await sequelize.ensureCompatibleSchema();
      await sequelize.sync();
      console.log(`Database models synchronized (${Date.now() - t0} ms).`);
    }

    if (process.env.SKIP_STARTUP_SEED !== 'true') {
      const existingUsers = await User.count();
      if (existingUsers === 0 || process.env.RESET_ADMIN_PASSWORD === 'true') {
        await seedDatabase(false);
        await ensureAdmin();
        await seedWorkflowDemo();
        await ensureFramework();
        await ensureKmiDemo();
        await backfillRepository();
      } else {
        console.log('Database already initialized; skipping startup seeders for fast boot.');
      }
    }

    const server = http.createServer(app);
    server.listen(PORT, () => {
      console.log('=======================================================');
      console.log(` ACCREDO Backend Server running on port ${PORT}`);
      console.log(` Health Check: http://localhost:${PORT}/api/health`);
      console.log(` Mode: ${process.env.NODE_ENV || 'development'}`);
      console.log(` Database: ${sequelize.getDialect()}`);
      console.log(` Startup time: ${Date.now() - t0} ms`);
      console.log('=======================================================');
    });
  } catch (error) {
    console.error('Failed to start ACCREDO backend server:', error);
    process.exit(1);
  }
};

startServer();
