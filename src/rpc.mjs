import { Client } from "@xhayper/discord-rpc";

function reportStatus(type, message) {
    if (process.send) {
        process.send({ type, message });
    }
}

const clientId = process.env.DISCORD_CLIENT_ID;

if (!clientId || clientId === "your_application_id") {
    console.error("Set DISCORD_CLIENT_ID in your .env file first.");
    reportStatus("error", "Discord 클라이언트 ID가 설정되지 않았습니다.");
    process.exit(1);
}

const client = new Client({ clientId });
let connected = false;
let pendingActivity = {
    name: process.env.RP_NAME || "Custom Activity",
    details: process.env.RP_DETAILS || "Details",
    state: process.env.RP_STATE || "State",
    largeImageKey: process.env.RP_LARGE_IMAGE_KEY || undefined,
    smallImageKey: process.env.RP_SMALL_IMAGE_KEY || undefined,
    largeImageText: process.env.RP_LARGE_IMAGE_TEXT || undefined,
    smallImageText: process.env.RP_SMALL_IMAGE_TEXT || undefined
};

async function updateActivity(activity) {
    try {
        await client.user?.setActivity(activity);
        console.log("Connected to Discord. Rich Presence is active.");
        reportStatus("success", "Discord에 연결되어 활동이 업데이트되었습니다.");
    } catch (error) {
        console.error("Could not update the Discord activity:", error);
        reportStatus("error", "Discord 활동을 업데이트하지 못했습니다. 설정과 앱 로그를 확인해 주세요.");
    }
}

client.on("ready", async () => {
    connected = true;
    await updateActivity(pendingActivity);
});

process.on("message", (message) => {
    if (message?.type !== "update-activity" || !message.activity) {
        return;
    }

    pendingActivity = message.activity;
    if (connected) {
        void updateActivity(pendingActivity);
    }
});

client.on("error", (error) => {
    console.error("Discord RPC error:", error);
    reportStatus("error", "Discord RPC 연결 오류가 발생했습니다. Discord 실행 여부를 확인해 주세요.");
});

client.login().catch((error) => {
    console.error("Could not connect to Discord. Make sure the desktop app is running.", error);
    reportStatus("error", "Discord에 연결하지 못했습니다. Discord 앱 실행 여부를 확인해 주세요.");
    process.exitCode = 1;
});