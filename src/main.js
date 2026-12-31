const { app, BrowserWindow, ipcMain } = require('electron/main')
const { spawn } = require('node:child_process')
const fs = require('node:fs/promises')
const path = require('node:path')

let rpcProcess

function getEnvFilePath() {
    return path.join(app.getPath('userData'), '.env')
}

async function saveEnvFile(key, value) {
    const inputValue = value.trim()
    const envPath = getEnvFilePath()
    let contents

    try {
        contents = await fs.readFile(envPath, 'utf8')
    } catch (error) {
        if (error.code !== 'ENOENT') {
            throw error
        }
        contents = ''
    }

    const lineEnding = contents.includes('\r\n') ? '\r\n' : '\n'
    const hasTrailingNewline = contents.endsWith('\n')
    const lines = contents.split(/\r\n|\n/)
    if (hasTrailingNewline) {
        lines.pop()
    }

    const escapedKey = String(key).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pattern = new RegExp(`^\\s*(?:export\\s+)?${escapedKey}\\s*=`)

    let foundValue = false
    const updatedLines = lines.flatMap((line) => {
        if (!pattern.test(line)) {
            return [line]
        }
        if (foundValue) {
            return []
        }
        foundValue = true
        return [`${key}=${inputValue}`]
    })

    if (!foundValue) {
        updatedLines.push(`${key}=${inputValue}`)
    }

    const updatedContents = updatedLines.join(lineEnding)
        + (hasTrailingNewline || contents.length === 0 ? lineEnding : '')
    await fs.writeFile(envPath, updatedContents, 'utf8')
    process.env[key] = inputValue
}

const createWindow = () => {
    const win = new BrowserWindow({
        width: 800,
        height: 600,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js')
        }
    })
    win.loadFile('assets/index.html')
}

function sendRpcStatus(type, message) {
    for (const win of BrowserWindow.getAllWindows()) {
        win.webContents.send('rpc-status', { type, message })
    }
}

app.whenReady().then(() => {
    ipcMain.handle('ping', () => 'pong')

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow()
        }
    })

    ipcMain.handle('setClientId', async (_event, clientId) => {
        await saveEnvFile('DISCORD_CLIENT_ID', clientId)
        return true
    })

    ipcMain.handle('readFile', async (_event) => {
        const envPath = getEnvFilePath()
        try {
            const contents = await fs.readFile(envPath, 'utf8')
            return contents
        } catch (error) {
            if (error.code === 'ENOENT') {
                return ''
            }
            throw error
        }
    })

    ipcMain.handle('updateActivity', async (_event, settings) => {
        const values = {
            DISCORD_CLIENT_ID: settings?.clientId,
            RP_NAME: settings?.name,
            RP_DETAILS: settings?.details,
            RP_STATE: settings?.state,
            RP_LARGE_IMAGE_KEY: settings?.largeImageKey,
            RP_LARGE_IMAGE_TEXT: settings?.largeImageText,
            RP_SMALL_IMAGE_KEY: settings?.smallImageKey,
            RP_SMALL_IMAGE_TEXT: settings?.smallImageText
        }

        if (typeof values.DISCORD_CLIENT_ID !== 'string'
            || !values.DISCORD_CLIENT_ID.trim()
            || values.DISCORD_CLIENT_ID.trim() === 'your_application_id') {
            throw new Error('먼저 유효한 Discord 클라이언트 ID를 저장해 주세요.')
        }

        for (const [key, value] of Object.entries(values)) {
            await saveEnvFile(key, typeof value === 'string' ? value : '')
        }

        const activity = {
            name: values.RP_NAME,
            details: values.RP_DETAILS,
            state: values.RP_STATE,
            largeImageKey: values.RP_LARGE_IMAGE_KEY,
            largeImageText: values.RP_LARGE_IMAGE_TEXT,
            smallImageKey: values.RP_SMALL_IMAGE_KEY,
            smallImageText: values.RP_SMALL_IMAGE_TEXT
        }

        if (rpcProcess
            && rpcProcess.exitCode === null
            && rpcProcess.signalCode === null
            && rpcProcess.connected) {
            await new Promise((resolve, reject) => {
                rpcProcess.send({ type: 'update-activity', activity }, (error) => {
                    if (error) {
                        reject(error)
                        return
                    }
                    resolve()
                })
            })
            return true
        }

        const child = spawn(process.execPath, [path.join(__dirname, 'rpc.mjs')], {
            env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
            stdio: ['ignore', 'ignore', 'pipe', 'ipc']
        })
        rpcProcess = child

        child.stderr.setEncoding('utf8')
        child.stderr.on('data', (message) => {
            console.error('[RPC]', message.trimEnd())
        })
        child.on('message', (status) => {
            if (status && typeof status.message === 'string') {
                sendRpcStatus(status.type === 'error' ? 'error' : 'success', status.message)
            }
        })
        child.on('error', (error) => {
            console.error('Could not start the Discord RPC process:', error)
            if (rpcProcess === child) {
                rpcProcess = undefined
                sendRpcStatus('error', 'RPC 프로세스를 시작하지 못했습니다. 앱 로그를 확인해 주세요.')
            }
        })
        child.on('exit', (code) => {
            if (rpcProcess === child) {
                rpcProcess = undefined
                if (code !== 0) {
                    sendRpcStatus('error', 'RPC 프로세스가 오류로 종료되었습니다. Discord 실행 여부와 앱 로그를 확인해 주세요.')
                }
            }
        })

        return true
    })

    createWindow()
})

app.on('before-quit', () => {
    rpcProcess?.kill()
})