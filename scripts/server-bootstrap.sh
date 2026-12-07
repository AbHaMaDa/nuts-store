#!/usr/bin/env bash
# Nutrifreeze Store — one-time VPS bootstrap (Ubuntu 22.04/24.04)
# Idempotent: safe to re-run. Run as root or with sudo:
#   curl -fsSL <raw-url> | sudo bash        OR
#   sudo bash scripts/server-bootstrap.sh
#
# What it does:
#   1. Installs Node.js 20, build tools, PostgreSQL client, Nginx, PM2
#   2. Creates PostgreSQL database + user (prompts for values)
#   3. Creates .env from .env.example (prompts for secrets)
#   4. Enables PM2 startup on boot
#
# NOT done here (needs your domain/DB choices): Nginx site config —
# see DEPLOYMENT_GUIDE.md for the full config block.

set -euo pipefail

APP_DIR="/www/wwwroot/nutrifreeze-store"
APP_NAME="nutrifreeze-store"

say()  { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m[warn] %s\033[0m\n' "$*"; }

# ---------- 1. System packages ----------
say "Installing system packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl ca-certificates gnupg build-essential git ufw

# ---------- 2. Node.js 20 (NodeSource) ----------
if ! command -v node >/dev/null || [[ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]]; then
  say "Installing Node.js 20"
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
else
  say "Node.js $(node -v) already installed"
fi

# ---------- 3. PM2 ----------
if ! command -v pm2 >/dev/null; then
  say "Installing PM2"
  npm install -g pm2
else
  say "PM2 $(pm2 -v) already installed"
fi

# ---------- 4. PostgreSQL ----------
if ! command -v psql >/dev/null; then
  say "Installing PostgreSQL"
  apt-get install -y postgresql postgresql-contrib
  systemctl enable --now postgresql
fi

# ---------- 5. Nginx ----------
if ! command -v nginx >/dev/null; then
  say "Installing Nginx"
  apt-get install -y nginx
  systemctl enable --now nginx
fi

# ---------- 6. Database + user ----------
say "PostgreSQL setup"
if [[ "${DB_SKIP:-0}" != "1" ]]; then
  read -rp "DB name [nutrifreeze_store]: " DB_NAME; DB_NAME=${DB_NAME:-nutrifreeze_store}
  read -rp "DB user [nutrifreeze]: " DB_USER; DB_USER=${DB_USER:-nutrifreeze}
  read -rsp "DB password: " DB_PASSWORD; echo
  sudo -u postgres psql <<SQL || true
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '$DB_USER') THEN
    CREATE ROLE $DB_USER LOGIN PASSWORD '$DB_PASSWORD';
  END IF;
END
\$\$;
SQL
  sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'" | grep -q 1 \
    || sudo -u postgres createdb -O "$DB_USER" "$DB_NAME"
  sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE $DB_NAME TO $DB_USER;" || true
  # EverShop runs migrations (DDL) on boot — user needs schema rights
  sudo -u postgres psql -d "$DB_NAME" -c "GRANT ALL ON SCHEMA public TO $DB_USER;" || true
  echo "DB ready: $DB_NAME / $DB_USER"
fi

# ---------- 7. App directory + .env ----------
say "Preparing app directory $APP_DIR"
mkdir -p "$APP_DIR"
if [[ ! -f "$APP_DIR/.env" && -f "$APP_DIR/.env.example" ]]; then
  cp "$APP_DIR/.env.example" "$APP_DIR/.env"
  warn ".env created — EDIT IT before first deploy:"
  warn "  $APP_DIR/.env  (DB_*, EVERSHOP_HOME_URL, PORT)"
else
  warn "$APP_DIR/.env already exists or no example found — skipping"
fi

# ---------- 8. PM2 startup ----------
say "Enabling PM2 startup on boot"
pm2 startup systemd -u "$(logname 2>/dev/null || echo root)" --hp "$(eval echo ~$(logname 2>/dev/null || echo root))" || true

say "Bootstrap complete"
cat <<EOF

NEXT STEPS:
  1. Edit $APP_DIR/.env with your real values (DB_PASSWORD, EVERSHOP_HOME_URL, ...)
  2. Configure Nginx (see DEPLOYMENT_GUIDE.md) + certbot for HTTPS
  3. Add GitHub secrets: VPS_HOST, VPS_USER, VPS_SSH_KEY
  4. Push to main — the workflow clones the repo and deploys automatically
EOF
