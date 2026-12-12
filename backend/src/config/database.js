const { Sequelize } = require('sequelize');
const path = require('path');
require('dotenv').config();

const dialect = process.env.DB_DIALECT || 'sqlite';

let sequelize;

if (process.env.DATABASE_URL) {
  sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect: 'postgres',
    protocol: 'postgres',
    dialectOptions: {
      ssl: process.env.NODE_ENV === 'production' ? {
        require: true,
        rejectUnauthorized: false
      } : false
    },
    logging: false
  });
} else if (dialect === 'postgres') {
  sequelize = new Sequelize(
    process.env.DB_NAME || 'accredo_db',
    process.env.DB_USER || 'postgres',
    process.env.DB_PASSWORD || 'postgres',
    {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      dialect: 'postgres',
      logging: false,
      pool: {
        max: 5,
        min: 0,
        acquire: 30000,
        idle: 10000
      }
    }
  );
} else {
  // Persistent SQLite database file
  const storagePath = path.resolve(__dirname, '../../database.sqlite');
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: storagePath,
    logging: false
  });
}

/**
 * Additive schema upgrade. `sequelize.sync()` creates missing *tables* but never adds columns to
 * tables that already exist, so a database created by an older ACCREDO build (e.g. the
 * Faculty/HOD release) would lack the columns the IQAC / Sub-Incharge features need.
 * Missing columns are added here; nothing is ever dropped or rewritten.
 */
sequelize.ensureCompatibleSchema = async () => {
  const { DataTypes } = require('sequelize');
  const qi = sequelize.getQueryInterface();
  const wanted = {
    naac_metrics: { parentMetricId: { type: DataTypes.INTEGER, allowNull: true } },
    notifications: {
      senderId: { type: DataTypes.INTEGER, allowNull: true },
      entityType: { type: DataTypes.STRING, allowNull: true },
      entityId: { type: DataTypes.INTEGER, allowNull: true }
    }
  };
  for (const [table, columns] of Object.entries(wanted)) {
    let existing;
    try {
      existing = await qi.describeTable(table);
    } catch (_) {
      continue; // table not created yet; sync() will build it with every column
    }
    for (const [name, def] of Object.entries(columns)) {
      if (!existing[name]) {
        await qi.addColumn(table, name, def);
        console.log(`[schema] Added ${table}.${name}`);
      }
    }
  }
};

module.exports = sequelize;
