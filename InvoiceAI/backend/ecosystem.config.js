// ecosystem.config.js — PM2 production config
module.exports = {
  apps: [
    {
      name: 'invoiceai-api',
      script: './dist/server.js',
      instances: 'max',           // cluster mode — one per CPU core
      exec_mode: 'cluster',
      watch: false,
      max_memory_restart: '512M',
      env_production: {
        NODE_ENV: 'production',
        PORT: 5000,
      },
      error_file:  './logs/api-error.log',
      out_file:    './logs/api-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
    },
    {
      name: 'invoiceai-worker',
      script: './dist/workers/index.js',
      instances: 1,               // single worker instance for BullMQ
      watch: false,
      max_memory_restart: '256M',
      env_production: {
        NODE_ENV: 'production',
      },
      error_file:  './logs/worker-error.log',
      out_file:    './logs/worker-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
  ],
};
