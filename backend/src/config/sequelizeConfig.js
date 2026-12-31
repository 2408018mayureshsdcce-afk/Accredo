require('dotenv').config();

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

const commonPool = {
  max: parseInt(process.env.DB_POOL_MAX || '10', 10),
  min: parseInt(process.env.DB_POOL_MIN || '2', 10),
  acquire: parseInt(process.env.DB_POOL_ACQUIRE || '30000', 10),
  idle: parseInt(process.env.DB_POOL_IDLE || '10000', 10),
  evict: 1000
};

const baseConfig = process.env.DATABASE_URL
  ? {
      use_env_variable: 'DATABASE_URL',
      dialect: 'postgres',
      protocol: 'postgres',
      pool: commonPool,
      dialectOptions: {
        keepAlive: true,
        ssl: buildSslOptions()
      },
      logging: false
    }
  : {
      username: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_NAME || 'accredo_db',
      host: process.env.DB_HOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      dialect: 'postgres',
      pool: commonPool,
      dialectOptions: {
        keepAlive: true,
        ssl: buildSslOptions()
      },
      logging: false
    };

module.exports = {
  development: baseConfig,
  test: baseConfig,
  production: baseConfig
};
