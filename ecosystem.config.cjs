/**
 * PM2 Ecosystem Configuration — Nutrifreeze Store (EverShop 2.4.0)
 *
 * Usage:
 *   pm2 start ecosystem.config.cjs
 *   pm2 reload ecosystem.config.cjs --update-env
 *   pm2 save
 *   pm2 startup
 *
 * Configurable via environment variables (set by the deploy workflow
 * from GitHub Variables, or export them manually before running pm2):
 *   APP_DIR  — app root on the server (default: /www/wwwroot/nutrifreeze-store)
 *   APP_NAME — PM2 process name     (default: nutrifreeze-store)
 *   PORT     — HTTP port            (default: 3000)
 */
const APP_DIR = process.env.APP_DIR || '/www/wwwroot/nutrifreeze-store';
const APP_NAME = process.env.APP_NAME || 'nutrifreeze-store';

module.exports = {
  apps: [
    {
      name: APP_NAME,
      script: 'npm',
      args: 'run start',
      cwd: APP_DIR,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: process.env.PORT || 3000
      },
      // EverShop spawns child processes (cron + subscriber).
      // PM2 needs to wait for the parent to be ready.
      wait_ready: false,
      listen_timeout: 30000,
      kill_timeout: 5000,
      // Log files — rotate with pm2-logrotate if needed
      error_file: `${APP_DIR}/logs/pm2-error.log`,
      out_file: `${APP_DIR}/logs/pm2-out.log`,
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true
    }
  ]
};
