# JSCAD Docker Setup

This directory contains Docker configuration files to run JSCAD UI in a completely isolated container environment, keeping all npm dependencies away from your host system.

## Quick Start

```bash
# Make the script executable (already done)
chmod +x bin/jscad-ui

# Run JSCAD with your project
./bin/jscad-ui /path/to/your/project/index.js

# Or point to a directory
./bin/jscad-ui /path/to/your/project/
```

The script will:
1. Build the Docker image if needed (first run only)
2. Mount your project directory inside the container
3. Start the web server with live reload support
4. Print a clickable URL: `http://localhost:8081`

## Files Created

- **`Dockerfile`** - Container image definition with Node.js and all dependencies
- **`docker/start.sh`** - Startup script that runs inside the container
- **`bin/jscad-ui`** - Host-side wrapper script to manage the container
- **`.dockerignore`** - Files to exclude from Docker build

## How It Works

1. **Build Phase**: The Dockerfile creates an image with Node.js 18 and installs all JSCAD dependencies safely inside the container.

2. **Mount Phase**: Your project directory is mounted at `/io` inside the container, so the containerized JSCAD can access your files.

3. **Server Phase**: Two servers start:
   - **Budo dev server** (port 8081) - Serves the JSCAD web UI
   - **LiveReload WebSocket** (port 35729) - Enables auto-reload when you save files

4. **Auto-reload**: When you edit and save your `index.js`, the LiveReload server detects the change and refreshes the browser automatically.

## Usage Examples

```bash
# Run with a specific file
./bin/jscad-ui ~/my-projects/robot-arm/index.js

# Run with a directory (looks for index.js inside)
./bin/jscad-ui ~/my-projects/robot-arm/

# Rebuild the Docker image (if you've updated JSCAD dependencies)
./bin/jscad-ui --rebuild ~/my-projects/robot-arm/

# Show help
./bin/jscad-ui --help
```

## Ports

- **8081** - Main web interface (http://localhost:8081)
- **35729** - LiveReload WebSocket (auto-reload functionality)

## Stopping the Server

Press `Ctrl+C` in the terminal to stop the container. The container will be automatically removed.

## Troubleshooting

**Container won't start:**
```bash
# Check if Docker is running
docker info

# Force rebuild the image
./bin/jscad-ui --rebuild /path/to/project
```

**Auto-reload not working:**
- Make sure both ports (8081 and 35729) are not blocked by firewall
- Check that your file is actually at `/io/index.js` inside the container
- The browser console should show WebSocket connection to port 35729

**Can't find index.js:**
- The script expects `index.js` in the project directory
- If your file has a different name, create a symlink: `ln -s myfile.js index.js`
- Or rename your file to `index.js`

## Benefits of This Approach

✅ **No local npm pollution** - All dependencies stay in the container  
✅ **Reproducible** - Same environment every time  
✅ **Isolated** - Won't affect your system or other projects  
✅ **Live reload** - Auto-refresh when you save files  
✅ **Easy cleanup** - Just delete the Docker image when done  

## Cleanup

```bash
# Remove the Docker image
docker rmi jscad-ui:latest

# Remove all stopped containers
docker container prune

# Remove unused images
docker image prune
```
