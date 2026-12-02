import { Client, GatewayIntentBits, Partials } from "discord.js";
import axios from "axios";
import { config } from "../config/env.js";
import { isAllowedUser, isOwnerUser } from "./discordAccess.js";
import { reminderService } from "../services/reminder/reminderService.js";
import { extractReminderDetails, parseReminderTime } from "../services/reminder/reminderParser.js";
import { logger } from "../utils/logger.js";
import { removeStageDirections } from "../services/ai/responseText.js";
import { proactiveThoughtService } from "../services/ai/proactiveThoughtService.js";

let botEnabled = true;
const activeSessions = new Map();
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.DirectMessages, GatewayIntentBits.MessageContent], partials: [Partials.Channel] });
const sendReply = async (message, text) => { try { await message.reply(text); return true; } catch { try { await message.channel.send(text); return true; } catch { return false; } } };
export const splitReplyBursts = (text) => {
	if (text.includes("```") || text.length > 1800) return [text];
	const sentences = text.match(/[^.!?]+[.!?]+(?:["'”’)]*)|[^.!?]+$/g)?.map((part) => part.trim()).filter(Boolean) || [text];
	if (sentences.length < 2 || sentences.length > 3) return [text];
	return sentences;
};
const sendConversationReply = async (message, text) => {
	const bursts = splitReplyBursts(text);
	for (let index = 0; index < bursts.length; index += 1) {
		if (index) {
			await message.channel.sendTyping();
			await new Promise((resolve) => setTimeout(resolve, 800));
		}
		if (index === 0) {
			if (!(await sendReply(message, bursts[index]))) return false;
		} else {
			try {
				await message.channel.send(bursts[index]);
			} catch (error) {
				logger.warn(`Discord response burst failed: ${error.message}`);
				return false;
			}
		}
	}
	return true;
};
const clearSessionTimer = (session) => {
	if (session?.timer) clearTimeout(session.timer);
};
export const recordDiscordUserActivity = (channelId, userId) => {
	if (!isOwnerUser(userId)) return null;
	let session = activeSessions.get(channelId);
	clearSessionTimer(session);
	if (!session) {
		session = { channelId, userId, lastUserMessageAt: 0, lastBotMessageAt: 0, idleFollowUpCount: 0, activityVersion: 0, timer: null };
		activeSessions.set(channelId, session);
	}
	session.userId = userId;
	session.lastUserMessageAt = Date.now();
	session.idleFollowUpCount = 0;
	session.activityVersion += 1;
	session.timer = null;
	proactiveThoughtService.setActiveDiscordChannel(channelId);
	proactiveThoughtService.notifyUserActivity("discord");
	return session.activityVersion;
};
export const scheduleIdleFollowup = (channel, userId, activityVersion) => {
	const key = channel.id;
	const session = activeSessions.get(key);
	if (!session || session.userId !== userId || session.activityVersion !== activityVersion) return;
	clearSessionTimer(session);
	session.lastBotMessageAt = Date.now();
	session.timer = null;
	session.timer = setTimeout(async () => {
		if (activeSessions.get(key) !== session || session.activityVersion !== activityVersion ||
			session.idleFollowUpCount >= 1 || session.lastUserMessageAt > session.lastBotMessageAt) return;
		session.idleFollowUpCount = 1;
		session.timer = null;
		try {
			const result = await proactiveThoughtService.triggerSpontaneousThought({ idleFollowup: true, platform: "discord" });
			if (result.triggered) session.lastBotMessageAt = Date.now();
		} catch (error) {
			logger.warn(`Discord idle follow-up failed: ${error.message}`);
		}
	}, config.discordIdleFollowupMs);
	session.timer.unref?.();
};
export const getDiscordActiveSessions = () => [...activeSessions.values()].map((session) => ({ ...session, timer: Boolean(session.timer) }));
client.on("clientReady", () => logger.info(`Discord bot logged in as ${client.user.tag}`));
client.on("messageCreate", async (message) => {
	if (message.author.bot) return;
	logger.info(`Discord message from ${message.author.tag} (${message.author.id}): "${message.content?.slice(0, 80) || "[empty]"}"`);
	const userId = message.author.id;
	const content = message.content || "";
	const allowed = isAllowedUser(userId, process.env, { guildOwnerId: message.guild?.ownerId });
	const activityVersion = allowed && !message.webhookId ? recordDiscordUserActivity(message.channel.id, userId) : null;
	const lower = content.toLowerCase();
	if (lower === "!on" || lower === "!off") { if (!isOwnerUser(userId)) return sendReply(message, "Maaf, hanya owner yang bisa menggunakan perintah ini."); botEnabled = lower === "!on"; return sendReply(message, botEnabled ? "Lucy enabled." : "Lucy disabled."); }
	if (lower === "!id" || lower === "!whoami") return sendReply(message, `ID Discord Anda: ${userId} (${isOwnerUser(userId) ? "Owner" : "User"})`);
	if (/bersihkan semua reminder|hapus semua reminder|clear all reminder|clear reminders/i.test(lower)) { if (!isOwnerUser(userId)) return sendReply(message, "Maaf, hanya owner yang bisa menggunakan perintah ini."); reminderService.clearAllReminders(); return sendReply(message, "Semua reminder sudah dibersihkan."); }
	if (!botEnabled || !isAllowedUser(userId, process.env, { guildOwnerId: message.guild?.ownerId })) return;
	const details = extractReminderDetails(content);
	if (details.isReminderRequest && details.needsTime) return sendReply(message, 'Contoh: "ingatkan saya jam 22:00 belajar".');
	if (details.timeText) { const scheduledAt = parseReminderTime(details.timeText); if (!scheduledAt) return sendReply(message, "Format waktu tidak dikenali."); const reminderMessage = details.reminderMessage || "Reminder dari Lucy"; reminderService.createReminder({ userId, platform: "discord", platformUserId: userId, message: reminderMessage, scheduledAt }); return sendReply(message, `Siap. Pesan: "${reminderMessage}"`); }
	try {
		await message.channel.sendTyping();
		const response = await axios.post(config.backendUrl, { message: content }, { headers: { "x-service-key": config.serviceApiKey, "x-user-id": userId, "x-platform": "discord" } });
		const reply = removeStageDirections(response.data.data?.reply || response.data.reply || "Maaf, ada kendala respon.");
		const sent = await sendConversationReply(message, reply);
		if (sent && activityVersion !== null) scheduleIdleFollowup(message.channel, userId, activityVersion);
		return sent;
	} catch (error) { console.error("Discord bot backend error:", error.response?.data || error.message); return sendReply(message, "Error communicating dengan Lucy AI."); }
});
export const startDiscordBot = async () => { if (!config.discordBotToken) return false; await client.login(config.discordBotToken); return true; };
export const stopDiscordBot = async () => {
	for (const session of activeSessions.values()) clearSessionTimer(session);
	activeSessions.clear();
	await client.destroy();
};
export { client };
