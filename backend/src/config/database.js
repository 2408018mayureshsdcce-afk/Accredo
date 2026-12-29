const { Sequelize } = require('sequelize');
require('dotenv').config();

/**
 * PostgreSQL-only Sequelize connection with production connection pooling and TCP keepAlive.
 * Supports either DATABASE_URL or discrete DB_HOST / DB_PORT / DB_NAME / DB_USER / DB_PASSWORD.
 */

const buildSslOptions = () => {
  if (process.env.DB_SSL === 'false') return false;
  if (process.env.DB_SSL === 'true' || process.env.NODE_ENV === 'production') {
    return {
      require: true,
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true'
    };
  }
  return false;
};

const pool = {
  max: parseInt(process.env.DB_POOL_MAX || '10', 10),
  min: parseInt(process.env.DB_POOL_MIN || '2', 10),
  acquire: parseInt(process.env.DB_POOL_ACQUIRE || '30000', 10),
  idle: parseInt(process.env.DB_POOL_IDLE || '10000', 10),
  evict: 1000
};

const dialectOptions = {
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
  ssl: buildSslOptions()
};

let sequelize;

if (process.env.DATABASE_URL) {
  sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect: 'postgres',
    protocol: 'postgres',
    pool,
    dialectOptions,
    logging: process.env.DB_LOGGING === 'true' ? console.log : false
  });
} else {
  sequelize = new Sequelize(
    process.env.DB_NAME || 'accredo_db',
    process.env.DB_USER || 'postgres',
    process.env.DB_PASSWORD || 'postgres',
    {
      host: process.env.DB_HOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      dialect: 'postgres',
      pool,
      dialectOptions,
      logging: process.env.DB_LOGGING === 'true' ? console.log : false
    }
  );
}

// No-op compatibility hook retained for callers; schema changes are managed via Sequelize migrations.
sequelize.ensureCompatibleSchema = async () => {};

module.exports = sequelize;
