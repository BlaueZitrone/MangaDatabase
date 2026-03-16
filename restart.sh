#!/bin/bash

# MangaDatabase Restart Utility
# This script force kills existing backend and frontend processes and restarts them.

BACKEND_PORT=8081
FRONTEND_PORT=5173
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "--- MangaDatabase Force Restart ---"

# 1. Kill existing processes by port
echo "Stopping services on ports $BACKEND_PORT and $FRONTEND_PORT..."

BE_PID=$(lsof -t -i:$BACKEND_PORT 2>/dev/null)
if [ ! -z "$BE_PID" ]; then
  echo "Killing backend (PID: $BE_PID)"
  kill -9 $BE_PID
fi

FE_PID=$(lsof -t -i:$FRONTEND_PORT 2>/dev/null)
if [ ! -z "$FE_PID" ]; then
  echo "Killing frontend (PID: $FE_PID)"
  kill -9 $FE_PID
fi

# 2. Cleanup artifacts/locks if any (optional but good for 'force' restart)
# killall -9 mangadatabase 2>/dev/null
# killall -9 node 2>/dev/null

# 3. Start Backend
echo "Starting backend..."
cd "$PROJECT_ROOT/backend"
# Ensure we are in the right directory and run
nohup go run cmd/server/main.go > server.log 2>&1 &
echo "Backend is running in background. Logs: backend/server.log"

# 4. Start Frontend
echo "Starting frontend..."
cd "$PROJECT_ROOT/frontend"
nohup npm run dev > dev.log 2>&1 &
echo "Frontend is running in background. Logs: frontend/dev.log"

echo "-----------------------------------"
echo "Restart complete! Checking status..."
sleep 2
lsof -i:$BACKEND_PORT
lsof -i:$FRONTEND_PORT
