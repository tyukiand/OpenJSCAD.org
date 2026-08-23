# JSCAD Web UI with Live Reload - Docker Container
# This container runs the JSCAD web interface with live reload support
# completely isolated from your local npm installation.
#
# NOTE: This Dockerfile should be run from the OpenJSCAD.org/packages directory
# because the web package depends on the sibling examples package.

FROM node:18-alpine

# Install necessary build tools
RUN apk add --no-cache \
    bash \
    git \
    python3 \
    && rm -rf /var/cache/apk/*

# Set working directory
WORKDIR /app

# Copy the web package
COPY web/package.json web/package-lock.json* ./

# Install dependencies inside the container
# This keeps all the "Shai-hulud infected" npm packages safely containerized
RUN npm install --legacy-peer-deps 2>/dev/null || npm install || true

# Install server dependencies
WORKDIR /app/server
COPY web/server/package.json ./
RUN npm install

# esbuild bundles mounted TypeScript projects (src/index.ts -> /io/index.js) at runtime
RUN npm install -g esbuild@0.19.12

WORKDIR /app

# Copy the entire web package
COPY web/ ./

# Build the distribution files
RUN npm run build

# Copy docker scripts
COPY web/docker/ /docker/

# Make the startup script executable
RUN chmod +x /docker/start.sh

# Create mount point for user projects
RUN mkdir -p /io

# Expose port 8081 for the web server
EXPOSE 8081

# Use the startup script as entrypoint
ENTRYPOINT ["/docker/start.sh"]
