import cors from "cors";
import "dotenv/config";
import express from "express";
import { serverClient, apiKey } from "./serverClient";
import { StreamChat } from "stream-chat";
import OpenAI from "openai";

const app = express();
app.use(express.json());
app.use(cors({ origin: "*" }));

// 🧠 Initialize Groq (OpenAI-compatible)
const openai = new OpenAI({
  apiKey: process.env.GROQ_API_KEY!,
  baseURL: "https://api.groq.com/openai/v1", // ✅ Groq’s API base URL
});

// 🧩 Status tracking for agent
const agentStatus = new Map<
  string,
  { status: "idle" | "active" | "thinking" | "error"; lastActivity?: Date }
>();

// 🛰️ Connect AI agent to Stream Chat
const streamClient = StreamChat.getInstance(apiKey, process.env.STREAM_API_SECRET!);

(async () => {
  await streamClient.upsertUser({
    id: "ai-agent",
    name: "Nexora AI",
    role: "admin",
    image: "https://api.dicebear.com/7.x/bottts/svg?seed=nexora",
  });
  console.log("🤖 AI agent user registered.");

  const token = streamClient.createToken("ai-agent");
  await streamClient.connectUser(
    {
      id: "ai-agent",
      name: "Nexora AI",
      image: "https://api.dicebear.com/7.x/bottts/svg?seed=nexora",
    },
    token
  );

  console.log("✅ AI agent WebSocket connected to Stream.");
})();

// 🌐 Base test route
app.get("/", (req, res) => {
  res.json({
    message: "🚀 Nexora AI backend running with Groq integration",
  });
});

// 🔑 Generate Stream Chat user token
app.post("/token", (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: "userId is required" });

    const token = serverClient.createToken(userId);
    res.json({ token });
  } catch (error) {
    console.error("Error generating token:", error);
    res.status(500).json({ error: "Failed to generate token" });
  }
});

// 🚀 Start AI agent in channel
app.post("/start-ai-agent", async (req, res) => {
  try {
    const { channel_id } = req.body;
    if (!channel_id) {
      return res.status(400).json({ error: "channel_id is required" });
    }

    console.log(`🚀 Starting AI agent for channel: ${channel_id}`);

    // Ensure channel exists
    const channel = streamClient.channel("messaging", channel_id);
    await channel.create();
    await channel.addMembers(["ai-agent"]);
    await channel.watch();

    agentStatus.set(channel_id, { status: "active", lastActivity: new Date() });

    // 🎧 Listen for user messages
    channel.on("message.new", async (event) => {
      if (event.user?.id === "ai-agent") return; // ignore AI’s own messages

      const userMessage = event.message?.text;
      if (!userMessage) return;

      console.log(`💬 User said: ${userMessage}`);
      agentStatus.set(channel_id, { status: "thinking", lastActivity: new Date() });

      try {
        // Send placeholder "thinking" message
        const aiMessage = await channel.sendMessage({
          text: "🤖 Thinking...",
          user_id: "ai-agent",
        });

        let partialText = "";

        // 🧠 Stream from Groq (LLaMA 3)
        const stream = await openai.chat.completions.create({
          model: "llama-3.3-70b-versatile", // ✅ Correct Groq model
          stream: true,
          messages: [
            {
              role: "system",
              content:
                "You are Nexora AI, a friendly and professional writing assistant. Respond clearly and concisely.",
            },
            { role: "user", content: userMessage },
          ],
        });

        // 🧩 Stream updates in real time
        for await (const chunk of stream) {
          const delta = chunk.choices[0]?.delta?.content;
          if (delta) {
            partialText += delta;

            // Continuously update the AI’s message
            await serverClient.updateMessage({
              id: aiMessage.message.id,
              text: partialText + "▌", // cursor effect
              user_id: "ai-agent", // ✅ Required for server auth
            });
          }
        }

        // Finalize the full message
        await serverClient.updateMessage({
          id: aiMessage.message.id,
          text: partialText,
          user_id: "ai-agent", // ✅ Important
        });

        console.log(`🤖 Nexora AI replied: ${partialText}`);
        agentStatus.set(channel_id, { status: "active", lastActivity: new Date() });
      } catch (err) {
        console.error("AI generation error:", err);
        agentStatus.set(channel_id, { status: "error", lastActivity: new Date() });

        await channel.sendMessage({
          text: "⚠️ Sorry, I encountered an error generating a reply.",
          user_id: "ai-agent",
        });
      }
    });

    res.json({
      success: true,
      message: "AI agent connected to channel and listening (Groq).",
    });
  } catch (error: any) {
    console.error("Error starting AI agent:", error);
    res.status(500).json({
      error: "Failed to start AI agent",
      details: error.message,
    });
  }
});

// 🛑 Stop agent
app.post("/stop-ai-agent", (req, res) => {
  const { channel_id } = req.body;
  if (!channel_id) return res.status(400).json({ error: "channel_id is required" });

  agentStatus.set(channel_id, { status: "idle", lastActivity: new Date() });
  console.log(`🛑 Stopped AI agent for channel: ${channel_id}`);

  res.json({ success: true, message: "AI agent stopped" });
});

// 📊 Agent status
app.get("/agent-status", (req, res) => {
  const { channel_id } = req.query;
  if (!channel_id || typeof channel_id !== "string")
    return res.status(400).json({ error: "channel_id is required" });

  const status = agentStatus.get(channel_id);
  res.json({
    channel_id,
    status: status?.status || "idle",
    lastActivity: status?.lastActivity || null,
  });
});

const port = process.env.PORT || 3001;
app.listen(port, () =>
  console.log(
    `✅ Nexora backend with live AI agent (Groq-powered) running at http://localhost:${port}`
  )
);
