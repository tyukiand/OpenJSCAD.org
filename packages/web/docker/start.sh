#!/bin/bash
#
# JSCAD Web UI Startup Script
# This script runs inside the Docker container to start the development server
# with live reload support.
#
# Expected environment:
#   - /app contains the JSCAD web application
#   - /io contains the mounted user project (optional)
#   - User project should have an index.js file
#

set -e

echo "[CHECKPOINT-1.1.0] Start script beginning"

echo "=================================================="
echo "  JSCAD Web UI - Containerized Development Server"
echo "=================================================="
echo ""

echo "[CHECKPOINT-1.2.0] Checking for mounted project directory"

# Check if user mounted a project directory
if [ -d "/io" ] && [ "$(ls -A /io 2>/dev/null)" ]; then
    echo "[CHECKPOINT-1.2.1] User project directory found at /io"
    echo "✓ User project directory mounted at /io"
    
    # List what's in the mounted directory
    echo "  Contents:"
    ls -lah /io | head -n 10
    echo ""
    
    # Check for index.js
    if [ -f "/io/index.js" ]; then
        echo "[CHECKPOINT-1.2.2] Found index.js in mounted directory"
        echo "✓ Found index.js in mounted directory"
        
        # Create a symlink in the examples directory so it's easily accessible
        mkdir -p /app/examples/user-project
        ln -sf /io/index.js /app/examples/user-project/index.js
        echo "✓ Linked to /app/examples/user-project/index.js"
    else
        echo "[CHECKPOINT-1.2.3] No index.js found in /io"
        echo "⚠ Warning: No index.js found in /io"
        echo "  You can still load files using the file picker in the UI"
    fi
else
    echo "[CHECKPOINT-1.2.4] No user project mounted"
    echo "ℹ No user project mounted at /io"
    echo "  To mount your project, use: -v /path/to/your/project:/io"
fi

echo ""
echo "[CHECKPOINT-1.3.0] Checking for required files"

# Sanity checks
if [ ! -d "/app/server" ]; then
    echo "[CHECKPOINT-1.3.1] ERROR: /app/server directory not found!"
    exit 1
fi

if [ ! -f "/app/server/server.js" ]; then
    echo "[CHECKPOINT-1.3.2] ERROR: /app/server/server.js not found!"
    exit 1
fi

if [ ! -f "/app/demo.html" ]; then
    echo "[CHECKPOINT-1.3.3] ERROR: /app/demo.html not found!"
    exit 1
fi

if [ ! -f "/app/dist/jscad-web.min.js" ]; then
    echo "[CHECKPOINT-1.3.4] ERROR: /app/dist/jscad-web.min.js not found!"
    exit 1
fi

echo "[CHECKPOINT-1.3.5] All required files present"

echo ""
echo "Starting services..."
echo ""

echo "[CHECKPOINT-1.4.0] Changing to /app/server directory"
cd /app/server

echo "[CHECKPOINT-1.5.0] Starting Node.js Express server"
exec node server.js --watch=/io
