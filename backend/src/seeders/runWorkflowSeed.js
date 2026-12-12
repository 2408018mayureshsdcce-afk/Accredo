// Standalone runner: `npm run seed:workflow`
// Adds the Principal role and the Faculty/HOD demo activities (only if no activities exist yet).
require('dotenv').config();
const { sequelize } = require('../models');
const seedWorkflowDemo = require('./seedWorkflowDemo');

sequelize
  .sync()
  .then(() => seedWorkflowDemo())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
