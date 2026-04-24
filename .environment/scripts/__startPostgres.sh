#!/bin/bash

echo "Starting PostgreSQL setup..."

# Find the installed PostgreSQL binary directory dynamically 
export PGBIN=$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -n 1)
export PATH="$PGBIN:$PATH"

export PGDATA="/home/coder/.local/pgdata"
export PGLOG="/home/coder/.local/pg.log"

# 2. If the data directory exists but is missing the PG_VERSION file (corrupted/empty), wipe it
if [ -d "$PGDATA" ] && [ ! -f "$PGDATA/PG_VERSION" ]; then
    echo "Found corrupted/empty PGDATA directory. Cleaning up..."
    rm -rf "$PGDATA"
fi

# 3. Initialize the database if it doesn't exist
if [ ! -d "$PGDATA" ]; then
    echo "Initializing PostgreSQL Database..."
    initdb -D "$PGDATA" -U postgres --auth-host=trust --auth-local=trust
    
    echo "listen_addresses = '*'" >> "$PGDATA/postgresql.conf"
    echo "unix_socket_directories = '/tmp'" >> "$PGDATA/postgresql.conf"
fi

# Clean up any stale PID files from a previous ungraceful container shutdown
rm -f "$PGDATA/postmaster.pid"

echo "Starting PostgreSQL daemon..."
pg_ctl -D "$PGDATA" -l "$PGLOG" start

# 4. Safely wait up to 15 seconds for the database to boot
echo "Waiting for database..."
TIMEOUT=15
until pg_isready -h 127.0.0.1 -U postgres 2>/dev/null || [ $TIMEOUT -eq 0 ]; do
    sleep 1
    TIMEOUT=$((TIMEOUT-1))
done

if [ $TIMEOUT -eq 0 ]; then
    echo "ERROR: PostgreSQL failed to start in time!"
    cat "$PGLOG"
else
    if [ -n "$DOCKER_USER" ]; then
        echo "Provisioning default database for user: $DOCKER_USER"
        # Idempotent user/db creation (won't fail if they already exist)
        psql -h 127.0.0.1 -U postgres -tc "SELECT 1 FROM pg_roles WHERE rolname = '$DOCKER_USER'" | grep -q 1 || \
            psql -h 127.0.0.1 -U postgres -c "CREATE ROLE \"$DOCKER_USER\" WITH SUPERUSER LOGIN;" || true
        psql -h 127.0.0.1 -U postgres -tc "SELECT 1 FROM pg_database WHERE datname = '$DOCKER_USER'" | grep -q 1 || \
            createdb -h 127.0.0.1 -U postgres -O "$DOCKER_USER" "$DOCKER_USER" || true
    fi
    echo "PostgreSQL startup complete."
fi
