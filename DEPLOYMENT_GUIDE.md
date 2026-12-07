# Nutrifreeze Store — Deployment Guide

This guide covers deploying the Nutrifreeze Store (EverShop 2.4.0 + PostgreSQL)
to a Linux VPS using GitHub Actions, PM2, and Nginx — with zero-downtime
deploys and automatic rollback.

---

## Architecture Overview

```
Developer pushes to main
        │
        ▼
GitHub Actions (ci-check job)
  ├─ npm ci
  ├─ swc compile (theme + extension src → dist)
  └─ npm run build  ← verifies build succeeds
        │
        ▼ (only if ci-check passes)
GitHub Actions (deploy job)
  └─ SSH to VPS
       ├─ git fetch + reset --hard
       ├─ npm ci
       ├─ swc compile
       ├─ npm run build
       ├─ pm2 reload (graceful, zero-downtime)
       ├─ health check (10 attempts × 3s)
       └─ auto-rollback on failure
        │
        ▼
VPS (Ubuntu)
  ├─ Nginx (reverse proxy, HTTPS)
  ├─ PM2 (process manager, autorestart)
  ├─ Node.js 20
  ├─ PostgreSQL 13+
  └─ /www/wwwroot/nutrifreeze-store/  (app directory)
```

---

## 1. GitHub Secrets

Add the following secrets in **GitHub → Repository Settings → Secrets and variables → Actions**:

| Secret | Description | Example |
|--------|-------------|---------|
| `VPS_HOST` | VPS public IP or hostname | `123.45.67.89` or `yourdomain.com` |
| `VPS_USER` | SSH username on the VPS | `deploy` or `ubuntu` |
| `VPS_SSH_KEY` | Private SSH key (full key including `-----BEGIN/END-----`) | See below |

### Generating an SSH key for deployment

On your local machine:

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f ~/.ssh/nutrifreeze_deploy
```

Copy the **public** key to the VPS:

```bash
ssh-copy-id -i ~/.ssh/nutrifreeze_deploy.pub deploy@YOUR_VPS_IP
```

Copy the **private** key content into the `VPS_SSH_KEY` secret:

```bash
cat ~/.ssh/nutrifreeze_deploy
```

> **Security tip:** Use a dedicated deploy user with limited sudo
> permissions, and restrict the SSH key to a specific command if possible.

---

## 2. VPS Initial Setup (one-time only)

Run these commands **once** on the VPS to prepare the server.

### 2.1 Install Node.js 20

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v   # Should show v20.x.x
npm -v    # Should show 10.x.x
```

### 2.2 Install PostgreSQL 13+

```bash
sudo apt-get update
sudo apt-get install -y postgresql postgresql-contrib
sudo systemctl enable postgresql
sudo systemctl start postgresql
```

### 2.3 Create the database and user

```bash
sudo -u postgres psql
```

Inside the PostgreSQL prompt:

```sql
CREATE USER nutrifreeze_user WITH PASSWORD 'your_strong_password_here';
CREATE DATABASE nutrifreeze_store OWNER nutrifreeze_user;
GRANT ALL PRIVILEGES ON DATABASE nutrifreeze_store TO nutrifreeze_user;
\q
```

> **Important:** The `nutrifreeze_user` needs `CREATE`, `ALTER`, and `DROP`
> privileges because EverShop runs database migrations automatically on
> every `evershop start`. The above `GRANT ALL PRIVILEGES` covers this.

### 2.4 Install PM2

```bash
sudo npm install -g pm2
pm2 -v
```

### 2.5 Create the app directory and clone the repo

```bash
sudo mkdir -p /www/wwwroot
sudo chown $USER:$USER /www/wwwroot
cd /www/wwwroot
git clone https://github.com/AbHaMaDa/nuts-store.git nutrifreeze-store
cd nutrifreeze-store
```

### 2.6 Configure environment variables

```bash
cp .env.example .env
nano .env
```

Fill in the real values:

```env
NODE_ENV=production
PORT=3000
EVERSHOP_HOME_URL=https://yourdomain.com
TRUST_PROXY_HOPS=1
DB_HOST=localhost
DB_PORT=5432
DB_NAME=nutrifreeze_store
DB_USER=nutrifreeze_user
DB_PASSWORD=your_strong_password_here
DB_SSLMODE=disable
```

> **Note on variable names:** EverShop 2.4.0 reads `PORT` (not `APP_PORT`)
> and `EVERSHOP_HOME_URL` (not `SHOP_HOME_URL`). Using the wrong names
> will cause the app to silently fall back to defaults (`localhost:3000`).

### 2.7 First-time build and start

```bash
cd /www/wwwroot/nutrifreeze-store
npm ci

# Compile theme and extension sources (src → dist)
(cd themes/nutrifreeze && npx swc src -d dist \
  --config-file ../../node_modules/@evershop/evershop/.swcrc \
  --strip-leading-paths --copy-files)
(cd extensions/sample && npx swc src -d dist \
  --config-file ../../node_modules/@evershop/evershop/.swcrc \
  --strip-leading-paths --copy-files)

# Build production assets
npm run build

# Start with PM2 (this also runs DB migrations on first boot)
pm2 start ecosystem.config.cjs
pm2 save
```

### 2.8 Create the admin user

After the first `pm2 start`, the database schema is created by migrations.
Now create the admin user:

```bash
cd /www/wwwroot/nutrifreeze-store
npx evershop user:create \
  --name "Admin" \
  --email "admin@yourdomain.com" \
  --password "YourStrongPassword123"
```

### 2.9 Enable PM2 startup on boot

```bash
pm2 startup systemd
# Follow the instructions printed by the command (it gives a sudo command to run)
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u $USER --hp /home/$USER
pm2 save
```

### 2.10 Verify the app is running

```bash
pm2 status
curl -I http://127.0.0.1:3000
# Should return HTTP 200 or 301/302
```

---

## 3. Nginx Configuration

### 3.1 Install Nginx

```bash
sudo apt-get install -y nginx
sudo systemctl enable nginx
sudo systemctl start nginx
```

### 3.2 Create the site configuration

```bash
sudo nano /etc/nginx/sites-available/nutrifreeze-store
```

Paste the following (replace `yourdomain.com` with your actual domain):

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    # Allow large file uploads (product images, etc.)
    client_max_body_size 20M;

    # Gzip compression
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;
    gzip_min_length 1000;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Connection "";

        # Timeouts for long-running requests
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Static assets — let Nginx serve directly for better performance
    location /assets/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    # Media uploads
    location /media/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        expires 7d;
        add_header Cache-Control "public";
    }
}
```

### 3.3 Enable the site

```bash
sudo ln -s /etc/nginx/sites-available/nutrifreeze-store /etc/nginx/sites-enabled/
sudo nginx -t          # Test configuration
sudo systemctl reload nginx
```

### 3.4 Set up HTTPS with Certbot

```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

Certbot will automatically update the Nginx config to use HTTPS and
set up auto-renewal. After HTTPS is active, update `EVERSHOP_HOME_URL`
in your `.env` to use `https://`:

```bash
# In /www/wwwroot/nutrifreeze-store/.env
EVERSHOP_HOME_URL=https://yourdomain.com
```

Then reload PM2:

```bash
pm2 reload nutrifreeze-store --update-env
```

---

## 4. How the CI/CD Pipeline Works

### Triggers

| Event | Branch | ci-check | deploy |
|-------|--------|----------|--------|
| Push | `main` | ✅ runs | ✅ runs (after ci-check) |
| Push | `develop` | ✅ runs | ❌ skipped |
| Pull Request | → `main` | ✅ runs | ❌ skipped |

### ci-check job

1. Checks out the code
2. Sets up Node.js 20 with npm cache
3. Runs `npm ci` (clean install from lockfile)
4. Compiles theme/extension `src/` → `dist/` using `swc`
5. Runs `npm run build` to verify production build succeeds

If any step fails, the deploy job is skipped.

### deploy job

Only runs on push to `main`, after `ci-check` passes:

1. **SSH to VPS** using `appleboy/ssh-action`
2. **Save previous commit** for rollback
3. **`git fetch` + `git reset --hard origin/main`** — update to latest code
4. **`npm ci`** — clean install dependencies
5. **Compile `src/` → `dist/`** — ensures theme/extension code is fresh
6. **`npm run build`** — build production assets (`.evershop/`)
7. **`pm2 reload`** — graceful reload (zero-downtime); falls back to `pm2 start` on first run
8. **`pm2 save`** — persist process list
9. **Health check** — 10 attempts, 3-second intervals, expects HTTP 200/301/302
10. **Auto-rollback** — if any step fails, resets to previous commit, rebuilds, and reloads

### Zero-downtime explanation

`pm2 reload` performs a **graceful reload**: PM2 starts a new process,
waits for it to be ready, then sends a signal to the old process to
drain existing connections before shutting down. This means there is
no downtime during deploys.

### Auto-rollback explanation

If any step fails (git, npm ci, swc, build, PM2, or health check),
the script:

1. Resets git to the previous commit (`PREVIOUS_COMMIT`)
2. Re-runs `npm ci`, swc compile, and `npm run build`
3. Reloads PM2 with the old code
4. Exits with code 1 (so GitHub Actions marks the deploy as failed)

> **Important:** Database migrations are **not** rolled back. EverShop
> runs migrations on every `evershop start`, and they are not reversible.
> Always take a database backup before deploying changes that include
> migration updates.

---

## 5. Common Operations

### View PM2 logs

```bash
pm2 logs nutrifreeze-store
pm2 logs nutrifreeze-store --lines 100
pm2 logs nutrifreeze-store --err    # errors only
```

### Restart the app manually

```bash
pm2 restart nutrifreeze-store
pm2 reload nutrifreeze-store --update-env   # graceful + env update
```

### Check app status

```bash
pm2 status
pm2 monit    # real-time monitoring
```

### Database backup (before deploy)

```bash
# Backup
pg_dump -U nutrifreeze_user -h localhost nutrifreeze_store > backup_$(date +%Y%m%d_%H%M%S).sql

# Restore (if needed)
psql -U nutrifreeze_user -h localhost nutrifreeze_store < backup_YYYYMMDD_HHMMSS.sql
```

### Manual deploy (without GitHub Actions)

```bash
cd /www/wwwroot/nutrifreeze-store
git pull origin main
npm ci
(cd themes/nutrifreeze && npx swc src -d dist \
  --config-file ../../node_modules/@evershop/evershop/.swcrc \
  --strip-leading-paths --copy-files)
(cd extensions/sample && npx swc src -d dist \
  --config-file ../../node_modules/@evershop/evershop/.swcrc \
  --strip-leading-paths --copy-files)
npm run build
pm2 reload nutrifreeze-store --update-env
```

---

## 6. Troubleshooting

### App not starting after deploy

```bash
pm2 logs nutrifreeze-store --err --lines 50
```

Common causes:
- Missing or incorrect `.env` variables (check `DB_HOST`, `DB_PASSWORD`, etc.)
- Database not reachable
- Port 3000 already in use: `sudo lsof -i :3000`
- `EVERSHOP_HOME_URL` is malformed (must be absolute URL with `https://`)

### Health check failing

```bash
curl -v http://127.0.0.1:3000
```

If curl returns connection refused, the app hasn't started yet. Check
PM2 logs. If it returns 500, check the application logs for errors.

### PM2 not starting on boot

```bash
pm2 startup
pm2 save
sudo systemctl status pm2-$USER
```

### Nginx 502 Bad Gateway

The Node app is not responding. Check:
```bash
pm2 status
curl http://127.0.0.1:3000
sudo systemctl status nginx
```

### Build fails in CI

Run locally to reproduce:
```bash
npm ci
(cd themes/nutrifreeze && npx swc src -d dist \
  --config-file ../../node_modules/@evershop/evershop/.swcrc \
  --strip-leading-paths --copy-files)
(cd extensions/sample && npx swc src -d dist \
  --config-file ../../node_modules/@evershop/evershop/.swcrc \
  --strip-leading-paths --copy-files)
npm run build
```

---

## 7. File Reference

| File | Purpose |
|------|---------|
| `.env.example` | Template for production environment variables |
| `ecosystem.config.cjs` | PM2 process manager configuration |
| `.github/workflows/ci.yml` | GitHub Actions CI/CD pipeline |
| `.gitignore` | Prevents committing secrets, build output, and uploads |
| `DEPLOYMENT_GUIDE.md` | This file |

---

## 8. EverShop 2.4.0 Specific Notes

- **Node.js version:** Requires Node.js 20.9+ (we use 20.x)
- **npm version:** Requires npm 9+ (comes with Node 20)
- **PostgreSQL:** Requires PostgreSQL 13+
- **Environment variables:** EverShop reads `PORT`, `EVERSHOP_HOME_URL`,
  `TRUST_PROXY_HOPS`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`,
  `DB_PASSWORD`, `DB_SSLMODE` directly from `process.env`.
- **Migrations:** Run automatically on every `evershop start`. Not reversible.
  The DB user needs `CREATE`/`ALTER`/`DROP` privileges permanently.
- **Theme/Extension compilation:** Production mode loads from `dist/`
  directories. The CI pipeline compiles `src/` → `dist/` using `swc`
  before `npm run build`. This ensures theme/extension changes are
  always reflected in production.
- **Build output:** `npm run build` generates `.evershop/` directory
  with compiled bundles. This is gitignored and regenerated on each deploy.
- **Media uploads:** `media/` directory is gitignored. Uploaded files
  persist on the server across deploys (since `git reset --hard` does
  not touch ignored files). Back up `media/` separately.
- **`NODE_ENV`:** `evershop start` and `evershop build` set
  `NODE_ENV=production` automatically. No need to set it manually,
  but PM2 ecosystem config includes it for clarity.
