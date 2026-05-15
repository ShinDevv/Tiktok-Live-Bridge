const express = require("express");
const { WebcastPushConnection } = require("tiktok-live-connector");

const app = express();
const PORT = process.env.PORT || 8000;

app.use(express.json());

let comments = [];
let tiktok = null;
let currentUsername = null;
let isConnected = false;

function log(type, message) {
    const time = new Date().toISOString();
    console.log(`[${time}] [${type.toUpperCase()}] ${message}`);
}

function connectToLive(username) {
    if (tiktok) {
        tiktok.disconnect();
        tiktok = null;
        isConnected = false;
    }

    comments = [];
    currentUsername = username;
    tiktok = new WebcastPushConnection(username);

    log("info", `Attempting to connect to @${username}...`);

    tiktok.connect()
        .then(() => {
            isConnected = true;
            log("success", `Connected to @${username}`);
        })
        .catch((err) => {
            isConnected = false;
            log("error", `Failed to connect to @${username}: ${err.message}`);
        });

    tiktok.on("chat", (data) => {
        comments.push({
            robloxUsername: data.uniqueId,
            displayName: data.nickname,
            comment: data.comment,
            timestamp: Date.now()
        });
        if (comments.length > 50) comments.shift();
        log("chat", `@${data.uniqueId} (${data.nickname}): ${data.comment}`);
    });

    tiktok.on("disconnected", () => {
        isConnected = false;
        log("warn", `Disconnected from @${username}`);
    });
}

app.post("/connect", (req, res) => {
    const { username } = req.body;
    if (!username) return res.status(400).json({ error: "username is required" });
    connectToLive(username);
    res.json({ success: true, username });
});

app.post("/disconnect", (req, res) => {
    if (tiktok) {
        tiktok.disconnect();
        tiktok = null;
        isConnected = false;
        comments = [];
        log("warn", "Session manually disconnected");
    }
    res.json({ success: true });
});

app.get("/status", (req, res) => {
    res.json({ connected: isConnected, username: currentUsername });
});

app.get("/comments", (req, res) => {
    const since = parseInt(req.query.since) || 0;
    res.json(since ? comments.filter((c) => c.timestamp > since) : comments);
});

app.get("/", (req, res) => {
    res.send("BRIDGE RUNNING");
});

app.listen(PORT, () => {
    log("info", `Server running on port ${PORT}`);
});
