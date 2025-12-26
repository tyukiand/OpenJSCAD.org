const { walkFileTree } = require('@jscad/core').web

const callbackToObservable = require('../../most-utils/callbackToObservable')
const { changedFiles, flattenFiles } = require('./utils')

const localFsOptions = require('../../../data/localFsOptions.json')

const makeLocalFsSideEffect = async (params) => {
  const commandResponses = callbackToObservable()

  let webSocket = null
  let lastCheck = 0
  let reloadScheduled = false

  const sendWs = (m) => webSocket.send(JSON.stringify(m))

  const startWebSocket = () => {
    console.log('[LocalFS] Attempting to connect to WebSocket:', localFsOptions.livereloadUrl)
    webSocket = new WebSocket(localFsOptions.livereloadUrl)

    webSocket.onopen = function (event) {
      console.log('[LocalFS] WebSocket connected successfully')
      sendWs({ command: 'hello', protocols: ['http://livereload.com/protocols/official-6', 'http://livereload.com/protocols/official-7'], ver: '2.0.8', ext: 'Chrome', extver: '2.1.0' })
    }

    webSocket.onmessage = function (event) {
      try {
        const data = JSON.parse(event.data)
        console.log('[LocalFS] WebSocket message received:', data.command)
        if (data.command === 'hello') sendWs({ command: 'info', plugins: { less: { disable: false, version: '1.0' } }, url: document.location })
        if (data.command === 'reload') {
          console.log('[LocalFS] Reload command received - triggering design reload')
          if (!reloadScheduled) {
            reloadScheduled = true
            setTimeout(() => {
              console.log('[LocalFS] Emitting reload event to trigger HTTP refetch')
              commandResponses.callback({ type: 'reload', id: 'websocket-reload' })
              reloadScheduled = false
            }, 300)
          }
        }
      } catch (err) {
        console.error('WebSocket JSON parse error:', err, 'Raw data:', event.data)
      }
    }

    webSocket.onerror = function (event) {
      console.error('[LocalFS] WebSocket error:', event)
    }

    webSocket.onclose = function (event) {
      console.log('[LocalFS] WebSocket closed, attempting to reconnect in 1 second')
      webSocket = null
      // Auto-reconnect after a delay
      setTimeout(() => {
        if (!webSocket) {
          console.log('[LocalFS] Reconnecting WebSocket')
          startWebSocket()
        }
      }, 1000)
    }
  }

  const sink = (commands$) => {
    let currentFileTree
    let rawData
    let watcher
    let watcherDelay = 5000 // milliseconds

    // every time a new command is recieved (observable)
    commands$.forEach((command) => {
      const { type, id, data, options, path } = command

      // command handlers/ response
      const unhandled = () => {
        commandResponses.callback({ type, id, error: new Error(`LocalFs: no handler found for command ${type}`) })
      }

      const read = async () => {
        // reset state
        currentFileTree = undefined
        rawData = undefined
        if (watcher) {
          clearInterval(watcher)
          watcher = 0
          if (webSocket) {
            webSocket.close()
          }
        }
        if (!(data.length && (data[0] instanceof File))) rawData = data // only watch live FileSystem data

        currentFileTree = await walkFileTree(data)
        commandResponses.callback({ type, id, data: currentFileTree })
      }

      const watch = () => {
        const { enabled } = options
        if (enabled) {
          // Always start WebSocket for live reload, even for HTTP-loaded files
          if (!webSocket) {
            console.log('[LocalFS] Starting WebSocket for auto-reload')
            startWebSocket()
          }

          // if rawData is undefined, it means files were loaded via HTTP
          // In this case, we rely on the server WebSocket to trigger reloads
          if (rawData === undefined) {
            console.log('[LocalFS] Files loaded via HTTP, relying on server WebSocket for reload notifications')
            return
          }

          // For local file picker files, set up polling watcher

          watcher = setInterval(() => {
            const startMs = Date.now()

            if (!rawData || (webSocket && lastCheck) || (startMs - lastCheck) < watcherDelay) return
            lastCheck = startMs

            walkFileTree(rawData)
              .catch((error) => {
                console.error('failed to read files', error)
              })
              .then((newFileTree) => {
                const flatCurrent = flattenFiles(currentFileTree)
                const flatNew = flattenFiles(newFileTree)
                const whatChanged = changedFiles(flatCurrent, flatNew)
                if (whatChanged.length > 0) {
                  currentFileTree = newFileTree
                  commandResponses.callback({ type: 'read', id: 'loadRemote', data: currentFileTree, path, changed: whatChanged })
                }

                const endMs = Date.now()
                watcherDelay = Math.max((endMs - startMs) * 2, 1000)
              })
          }, 50)
        } else {
          if (watcher) {
            clearInterval(watcher)
            watcher = 0
          }
        }
      }

      const write = () => {
      }

      const commandHandlers = {
        unhandled,
        read,
        watch,
        write
      }
      const commandHandler = commandHandlers[type] || commandHandlers.unhandled
      commandHandler()
    })
  }

  const source = () => commandResponses.stream.multicast()

  // Auto-start WebSocket connection for live reload
  console.log('[LocalFS] Auto-starting WebSocket connection on initialization')
  startWebSocket()

  return { source, sink }
}

module.exports = makeLocalFsSideEffect
