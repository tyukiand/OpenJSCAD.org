#!/usr/bin/env node

console.log('[CHECKPOINT-2.1.0] Server script starting')

const express = require('express')
const http = require('http')
const WebSocket = require('ws')
const path = require('path')
const fs = require('fs')

console.log('[CHECKPOINT-2.1.1] Required modules loaded')

const app = express()
const server = http.createServer(app)
const wss = new WebSocket.Server({ server, path: '/livereload' })
const PORT = 8081

console.log('[CHECKPOINT-2.1.2] Express and WebSocket initialized')

// Parse command line arguments
let WATCH_DIR = null
const args = process.argv.slice(2)
for (const arg of args) {
  if (arg.startsWith('--watch=')) {
    WATCH_DIR = arg.split('=')[1]
  }
}

console.log('[CHECKPOINT-2.2.0] Command line arguments parsed, WATCH_DIR:', WATCH_DIR)

// WebSocket clients for LiveReload
const wsClients = new Set()

console.log('[CHECKPOINT-2.3.0] Setting up WebSocket connection handler')

// Handle WebSocket connections (LiveReload protocol)
wss.on('connection', (ws) => {
  wsClients.add(ws)
  console.log('[CHECKPOINT-2.3.1] WebSocket client connected, total clients:', wsClients.size)
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message)
      console.log('[WebSocket] Received message:', data.command)
      // Respond to LiveReload handshake
      if (data.command === 'hello') {
        ws.send(JSON.stringify({
          command: 'hello',
          protocols: ['http://livereload.com/protocols/official-7'],
          serverName: 'jscad-dev-server'
        }))
      }
      // Acknowledge info messages
      if (data.command === 'info') {
        console.log('[WebSocket] Client info received:', data.url)
      }
    } catch (err) {
      console.error('[WebSocket] Failed to parse message:', err.message, 'Raw:', message.toString())
    }
  })
  
  ws.on('close', () => {
    wsClients.delete(ws)
    console.log('[CHECKPOINT-2.3.2] WebSocket client disconnected, total clients:', wsClients.size)
  })
})

console.log('[CHECKPOINT-2.4.0] Setting up static file serving from:', path.join(__dirname, '..'))

// Enable CORS for all requests
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*')
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.header('Access-Control-Allow-Headers', 'Content-Type')
  next()
})

// Serve static files from the parent directory (the JSCAD web app)
app.use(express.static(path.join(__dirname, '..')))

// Serve user files from /io directory
if (WATCH_DIR && fs.existsSync(WATCH_DIR)) {
  // Serve with no-cache headers to prevent browser caching
  app.use('/io', (req, res, next) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private')
    res.set('Expires', '0')
    res.set('Pragma', 'no-cache')
    next()
  }, express.static(WATCH_DIR))
  console.log('[CHECKPOINT-2.5.0] Static file middleware configured, serving /io from:', WATCH_DIR)
  
  // Redirect root to demo
  app.get('/', (req, res) => {
    res.redirect('/demo.html')
  })
  
  // API endpoint to list files in /io directory
  app.get('/api/io/files', (req, res) => {
    const readDirRecursive = (dir, baseDir = dir) => {
      let results = []
      const list = fs.readdirSync(dir)
      list.forEach(file => {
        const filePath = path.join(dir, file)
        const stat = fs.statSync(filePath)
        const relativePath = path.relative(baseDir, filePath)
        if (stat.isDirectory()) {
          results = results.concat(readDirRecursive(filePath, baseDir))
        } else {
          results.push({
            name: file,
            fullPath: '/io/' + relativePath.replace(/\\/g, '/'),
            ext: path.extname(file).slice(1)
          })
        }
      })
      return results
    }
    
    try {
      const files = readDirRecursive(WATCH_DIR)
      res.json({ files })
    } catch (err) {
      res.status(500).json({ error: err.message })
    }
  })
} else {
  console.log('[CHECKPOINT-2.5.0] Static file middleware configured (no /io directory)')
}

// Notify all connected WebSocket clients of file changes
function notifyClients(filePath) {
  console.log('[WebSocket] Notifying', wsClients.size, 'clients of file change')
  wsClients.forEach(ws => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        command: 'reload',
        path: filePath,
        liveCSS: true
      }))
      console.log('[WebSocket] Sent reload command to client')
    }
  })
}

// Watch for file changes if WATCH_DIR exists
if (WATCH_DIR && fs.existsSync(WATCH_DIR)) {
  console.log('[CHECKPOINT-2.6.0] Setting up file watcher for:', WATCH_DIR)
  console.log(`[Watcher] Watching directory: ${WATCH_DIR}`)
  
  // Watch using fs.watch (non-recursive for Alpine Linux compatibility)
  // We'll watch the top-level directory only
  try {
    const watcher = fs.watch(WATCH_DIR, (eventType, filename) => {
      if (filename) {
        const fullPath = path.join(WATCH_DIR, filename)
        console.log('[CHECKPOINT-2.6.1] File change detected:', fullPath)
        notifyClients(fullPath)
      }
    })
    
    watcher.on('error', (error) => {
      console.error('[CHECKPOINT-2.6.2] Watcher error:', error.message)
      console.error(`[Watcher] Error: ${error.message}`)
    })
    
    console.log('[CHECKPOINT-2.6.3] File watcher successfully initialized')
  } catch (err) {
    console.error('[CHECKPOINT-2.6.4] Failed to initialize watcher:', err.message)
    console.error(`[Watcher] Failed to watch ${WATCH_DIR}: ${err.message}`)
  }
} else {
  if (WATCH_DIR) {
    console.log('[CHECKPOINT-2.6.5] Watch directory not found:', WATCH_DIR)
    console.log(`[Watcher] Directory ${WATCH_DIR} not found, file watching disabled`)
  } else {
    console.log('[CHECKPOINT-2.6.6] No watch directory specified')
    console.log(`[Watcher] No watch directory specified, file watching disabled`)
  }
}

console.log('[CHECKPOINT-2.7.0] Starting HTTP server on port', PORT)

server.listen(PORT, '0.0.0.0', () => {
  console.log('[CHECKPOINT-2.7.1] HTTP server successfully listening on port', PORT)
  console.log(`JSCAD development server running at http://0.0.0.0:${PORT}`)
  console.log('')
  console.log('==================================================')
  console.log('')
  console.log('[CHECKPOINT-2.8.0] Server initialization complete and ready')
})

console.log('[CHECKPOINT-2.7.2] Server.listen() called, waiting for ready...')

// Keep process alive and handle errors
process.on('SIGTERM', () => {
  console.log('[CHECKPOINT-2.9.0] Received SIGTERM, shutting down gracefully...')
  console.log('Received SIGTERM, shutting down gracefully...')
  process.exit(0)
})

process.on('SIGINT', () => {
  console.log('[CHECKPOINT-2.9.1] Received SIGINT, shutting down gracefully...')
  console.log('Received SIGINT, shutting down gracefully...')
  process.exit(0)
})

process.on('uncaughtException', (err) => {
  console.error('[CHECKPOINT-2.9.2] Uncaught exception:', err)
  console.error('Uncaught exception:', err)
})

process.on('unhandledRejection', (reason, promise) => {
  console.error('[CHECKPOINT-2.9.3] Unhandled rejection at:', promise, 'reason:', reason)
  console.error('Unhandled rejection at:', promise, 'reason:', reason)
})

console.log('[CHECKPOINT-2.9.4] Error handlers registered, server script initialization complete')
