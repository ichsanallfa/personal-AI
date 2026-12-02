import { OutboundDeliveryAdapter } from "../ai/outboundDeliveryAdapter.js";
import { db } from "../../storage/sqliteStorage.js";
import { logger } from "../../utils/logger.js";

const deliveryAdapter = new OutboundDeliveryAdapter(db);

class ReminderDispatcher {
  get deliveryAdapter() { return deliveryAdapter; }
  get db() { return db; }

  getInAppNotifications(userId) {
    return deliveryAdapter.getNotifications(userId);
  }

  clearInAppNotifications(userId) {
    return deliveryAdapter.clearNotifications(userId);
  }

  async dispatch(reminder) {
    const { platform, platformUserId, message, userId } = reminder;
    const taskPrefix = /^(tugas|meeting|rapat|deadline|event|jadwal|kerja|belajar|makan|minum|telpon|call|obat)/i.test(message)
      ? "Ada "
      : "";
    const reminderText = `⏰ Hey! ${taskPrefix}${message} — Lucy 😊`;

    logger.info(`Dispatching reminder [${reminder.id}] to ${platform || "web"}:${platformUserId || userId}`);

    const target = platformUserId || userId;
    const occurrenceId = reminder.occurrenceId || `${reminder.id}:${reminder.scheduledAt}`;
    const attempt = reminder.deliveryAttempt || (reminder.occurrenceId
      ? deliveryAdapter.enqueueReminderHandoff({ occurrenceId, reminderId: reminder.id, scheduledFor: reminder.scheduledAt, userId: userId || target, message: reminderText })
      : deliveryAdapter.armAndStart({ occurrenceId, payload: reminderText }));
    if (!attempt) return false;
    try {
      if ((platform === "telegram" || platform === "discord") && target) {
        const transport = platform === "telegram"
          ? async ({ payload }) => {
              const axios = (await import("axios")).default;
              const { config } = await import("../../config/env.js");
              const response = await axios.post(`https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`, { chat_id: target, text: payload }, { timeout: 15000 });
              if (!response.data?.ok || !response.data?.result?.message_id) throw Object.assign(new Error("telegram_rejected"), { handedOff: true });
              return { accepted: true };
            }
          : async ({ payload }) => {
              const { client } = await import("../../bots/discordBot.js");
              if (!client?.isReady?.()) throw Object.assign(new Error("discord_unavailable_before_handoff"), { handedOff: false });
              const user = await client.users.fetch(target);
              const sent = await user.send(payload);
              if (!sent?.id) throw Object.assign(new Error("discord_unconfirmed"), { handedOff: true });
              return { accepted: true };
            };
        deliveryAdapter.transports[platform] = transport;
        const result = await deliveryAdapter.handoff(attempt, platform, { payload: reminderText });
        deliveryAdapter.finish(attempt.attemptId, "completed");
        deliveryAdapter.upsertNotification({ occurrenceId, userId: userId || target, message: reminderText, status: "delivered" });
        this.db?.prepare("UPDATE reminder_occurrences SET status='delivered',version=version+1,updated_at=? WHERE occurrence_id=? AND status='handed_off'").run(Date.now(), occurrenceId);
        return result.accepted;
      }
      deliveryAdapter.upsertNotification({ occurrenceId, userId: target, message: reminderText, status: "delivered" });
      deliveryAdapter.finish(attempt.attemptId, "completed");
      return true;
    } catch (err) {
      const status = err?.handedOff === false ? "failed" : "unknown";
      deliveryAdapter.finish(attempt.attemptId, status);
      deliveryAdapter.upsertNotification({ occurrenceId, userId: userId || target, message: reminderText, status });
      if (reminder.occurrenceId) db.prepare("UPDATE reminder_occurrences SET status=?,version=version+1,updated_at=? WHERE occurrence_id=? AND status='handed_off'").run(status, Date.now(), occurrenceId);
      logger.error(`Reminder delivery ${status}: ${err.message}`);
      return false;
    }
  }
}

export const reminderDispatcher = new ReminderDispatcher();
