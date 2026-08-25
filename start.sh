#!/bin/bash
# NetSage AI – Startup Script

echo "Starting NetSage AI..."

# Start backend
echo "[1/2] Starting FastAPI backend on port 8000..."
cd backend
uvicorn main:app --reload --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!
echo "Backend PID: $BACKEND_PID"

# Wait for backend
sleep 2

# Start frontend
echo "[2/2] Starting React frontend on port 5173..."
cd ../frontend
npm run dev &
FRONTEND_PID=$!

echo ""
echo "===================================="
echo "NetSage AI is running!"
echo "Frontend: http://localhost:5173"
echo "Backend:  http://localhost:8000"
echo "API Docs: http://localhost:8000/docs"
echo "===================================="
echo "Press Ctrl+C to stop both servers"

wait
