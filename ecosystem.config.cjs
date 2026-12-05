/**
 * PM2 Ecosystem Configuration — Crispa Store (EverShop 2.4.0)
 *
 * Usage:
 *   pm2 start ecosystem.config.cjs
 *   pm2 reload ecosystem.config.cjs --update-env
 *   pm2 save
 *   pm2 startup
 *
 * The app name is `crispa-store`. To change the port, update the
 * PORT env var below and reload: pm2 reload crispa-store --update-env
 */
module.exports = {
  apps: [
    {
      name: 'crispa-store',
      script: 'npm',
      args: 'run start',
      cwd: '/www/wwwroot/crispa-store',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      // EverShop spawns child processes (cron + subscriber).
      // PM2 needs to wait for the parent to be ready.
      wait_ready: false,
      listen_timeout: 30000,
      kill_timeout: 5000,
      // Log files — rotate with pm2-logrotate if needed
      error_file: '/www/wwwroot/crispa-store/logs/pm2-error.log',
      out_file: '/www/wwwroot/crispa-store/logs/pm2-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true
    }
  ]
};
