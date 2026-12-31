const clientIdForm = document.getElementById('applicationForm')
const clientIdStatus = document.getElementById('clientIdStatus')

const updateActivity = document.getElementById('updateActivity')
const activityStatus = document.getElementById('activityStatus')

const currentClientId = document.getElementById('nowClientId')
const rpcNameInput = document.getElementById('activityNameInput')
const rpcDetailsInput = document.getElementById('activityDetailsInput')
const rpcStateInput = document.getElementById('activityStateInput')
const rpcImageFields = {
    RP_LARGE_IMAGE_KEY: document.getElementById('largeImageKeyInput'),
    RP_LARGE_IMAGE_TEXT: document.getElementById('largeImageTextInput'),
    RP_SMALL_IMAGE_KEY: document.getElementById('smallImageKeyInput'),
    RP_SMALL_IMAGE_TEXT: document.getElementById('smallImageTextInput')
}
const currentState = [currentClientId, rpcNameInput, rpcDetailsInput, rpcStateInput]
const RpcKey = ['DISCORD_CLIENT_ID', 'RP_NAME', 'RP_DETAILS', 'RP_STATE']

async function extractEnvFileValue(contentsOrKey, key) {
    const contents = key === undefined ? await window.versions.readFile() : contentsOrKey
    key ??= contentsOrKey
    const escapedKey = String(key).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pattern = new RegExp(`^\\s*(?:export\\s+)?${escapedKey}\\s*=\\s*(.*)$`)
    const match = contents.split(/\r?\n/).find((line) => pattern.test(line))
    const value = match
        ?.replace(pattern, '$1')
        .trim()
        .replace(/^(['"])(.*)\1$/, '$2')
    return value
}

async function loadRpcImageFields() {
    for (const [key, input] of Object.entries(rpcImageFields)) {
        input.value = await extractEnvFileValue(key) ?? ''
    }
}

async function nowRpcStatus() {
    for (let i = 0; i < currentState.length; i++) {
        const value = await extractEnvFileValue(RpcKey[i])
        currentState[i].textContent = value ?? ''
        currentState[i].value = value ?? ''
    }
}

nowRpcStatus().then(loadRpcImageFields).catch((error) => {
    console.error('Could not read the activity settings:', error)
})

clientIdForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    
    const clientIdInput = document.getElementById('clientIdInput');
    const clientId = clientIdInput.value;

    try {
        await window.versions.setClientId(clientId);
        clientIdStatus.textContent = '클라이언트 ID가 .env 파일에 저장되었습니다.';
    } catch (error) {
        console.error('Could not save the Discord client ID:', error);
        clientIdStatus.textContent = '클라이언트 ID 저장에 실패했습니다. .env 파일 권한을 확인해 주세요.';
    }

    await nowRpcStatus();
    await loadRpcImageFields()
})

updateActivity.addEventListener('click', async () => {
    updateActivity.disabled = true
    activityStatus.textContent = '활동 설정을 저장하고 RPC를 시작합니다...'

    try {
        await window.versions.updateActivity({
            clientId: currentClientId.textContent,
            name: rpcNameInput.value,
            details: rpcDetailsInput.value,
            state: rpcStateInput.value,
            largeImageKey: rpcImageFields.RP_LARGE_IMAGE_KEY.value,
            largeImageText: rpcImageFields.RP_LARGE_IMAGE_TEXT.value,
            smallImageKey: rpcImageFields.RP_SMALL_IMAGE_KEY.value,
            smallImageText: rpcImageFields.RP_SMALL_IMAGE_TEXT.value
        })
    } catch (error) {
        console.error('Could not update the Discord activity:', error)
        activityStatus.textContent = error.message || '활동을 시작하지 못했습니다.'
    } finally {
        updateActivity.disabled = false
    }
})

window.versions.onRpcStatus(({ type, message }) => {
    activityStatus.textContent = message
    activityStatus.dataset.status = type
})
