const express = require("express");
const { WebcastPushConnection } = require("tiktok-live-connector");

const app = express();
const PORT = process.env.PORT || 8000;

app.use(express.json());

let comments = [];
let tiktok = null;
let currentUsername = null;
let isConnected = false;


function connectToLive(username) {

    if (tiktok) {
        tiktok.disconnect();
        tiktok = null;
        isConnected = false;
    }

    comments = [];
    currentUsername = username;
    tiktok = new WebcastPushConnection(username);

    tiktok.connect()
        .then(() => {
            isConnected = true;
            console.log(`Connected to live: @${username}`);
        })
        .catch((err) => {
            isConnected = false;
            console.log(`Failed to connect to @${username}:`, err.message);
        });

    tiktok.on("chat", (data) => {
        const commentData = {
            robloxUsername: data.uniqueId,
            displayName: data.nickname,
            comment: data.comment,
            timestamp: Date.now()
        };

        comments.push(commentData);

        if (comments.length > 50) {
            comments.shift();
        }

        console.log(`@${commentData.robloxUsername} (${commentData.displayName}): ${commentData.comment}`);
    });

    tiktok.on("disconnected", () => {
        isConnected = false;
        console.log(`Disconnected from @${username}`);
    });
}

app.post("/connect", (req, res) => {
    const { username } = req.body;

    if (!username) {
        return res.status(400).json({ error: "username is required" });
    }

    connectToLive(username);
    res.json({ success: true, username });
});

app.post("/disconnect", (req, res) => {
    if (tiktok) {
        tiktok.disconnect();
        tiktok = null;
        isConnected = false;
        comments = [];
    }
    res.json({ success: true });
});

app.get("/status", (req, res) => {
    res.json({
        connected: isConnected,
        username: currentUsername
    });
});

/*
    /comments  —  Roblox polls this for new comments
    Optional query: ?since=<timestamp>  (only returns comments after that timestamp)

    Roblox then uses robloxUsername from each entry to fetch the avatar:
    → GET https://users.roblox.com/v1/usernames/users  (username → userId)
    → GET https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=<id>&size=150x150&format=Png
*/
app.get("/comments", (req, res) => {
    const since = parseInt(req.query.since) || 0;
    const result = since
        ? comments.filter((c) => c.timestamp > since)
        : comments;

    res.json(result);
});

app.get("/", (req, res) => {
    res.send("BRIDGE RUNNING");
});

app.listen(PORT, () => {
    console.log(`PORT: ${PORT}`);
});