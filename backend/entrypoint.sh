#!/bin/sh
set -e

echo "Waiting for MySQL at ${DB_HOST:-db}:${DB_PORT:-3306}..."
python - <<'EOF'
import os
import sys
import time
import MySQLdb

host = os.environ.get("DB_HOST", "db")
port = int(os.environ.get("DB_PORT", "3306"))
user = os.environ.get("DB_USER", "arth_user")
password = os.environ.get("DB_PASSWORD", "")
db_name = os.environ.get("DB_NAME", "arth_pm")

for attempt in range(1, 31):
    try:
        conn = MySQLdb.connect(host=host, port=port, user=user, passwd=password, db=db_name)
        conn.close()
        print("MySQL connection ready.")
        sys.exit(0)
    except Exception as exc:
        print(f"Attempt {attempt}/30: MySQL not ready yet ({exc})")
        time.sleep(2)

print("Timed out waiting for MySQL.", file=sys.stderr)
sys.exit(1)
EOF

echo "Applying Django database migrations..."
python manage.py migrate --noinput

echo "Collecting static files..."
python manage.py collectstatic --noinput

echo "Starting Gunicorn server..."
exec gunicorn config.wsgi:application \
  --bind 0.0.0.0:8000 \
  --workers 3 \
  --timeout 60 \
  --access-logfile - \
  --error-logfile -
