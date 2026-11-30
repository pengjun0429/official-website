import { randomUUID } from "node:crypto";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  LabelBuilder,
  ModalBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  SlashCommandBuilder,
} from "discord.js";

export const SUMMIT_BUTTON_PREFIX = "fumo_summit:register:";
export const SUMMIT_MODAL_PREFIX = "fumo_summit:modal:";
export const SUMMIT_SCRIPT_URL_PATTERN = /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/;
const EVENT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_FIELD_LENGTH = 100;
const REQUEST_TIMEOUT_MS = 30_000;

export const summitRegistrationCommand = new SlashCommandBuilder()
  .setName("峰會報名")
  .setDescription("在目前頻道建立線下峰會報名訊息")
  .addStringOption(option => option.setName("活動標題").setDescription("峰會活動標題").setRequired(true).setMaxLength(100))
  .addStringOption(option => option.setName("時間").setDescription("活動時間，可自由填寫時區").setRequired(true).setMaxLength(80))
  .addStringOption(option => option.setName("地點").setDescription("活動地點").setRequired(true).setMaxLength(100));

export function isValidSummitScriptUrl(value) {
  return typeof value === "string" && SUMMIT_SCRIPT_URL_PATTERN.test(value.trim());
}

export function cleanSummitInput(value, fieldName) {
  const text = String(value ?? "").replace(/[\u0000-\u001f\u007f\u200b\r\n]/g, " ").replace(/\s+/g, " ").trim();
  if (!text) throw new Error(`${fieldName}不可為空`);
  if (text.length > MAX_FIELD_LENGTH) throw new Error(`${fieldName}不可超過 ${MAX_FIELD_LENGTH} 字`);
  return text;
}

export function getSummitEventId(customId) {
  const match = new RegExp(`^${SUMMIT_BUTTON_PREFIX}(.+)$`).exec(String(customId || ""));
  return match && EVENT_ID_PATTERN.test(match[1]) ? match[1] : null;
}

function getModalEventId(customId) {
  const value = String(customId || "");
  if (!value.startsWith(SUMMIT_MODAL_PREFIX)) return null;
  const eventId = value.slice(SUMMIT_MODAL_PREFIX.length);
  return EVENT_ID_PATTERN.test(eventId) ? eventId : null;
}

function findRegistrationButton(message, eventId) {
  return message?.components?.flatMap(row => row.components || [])
    .find(component => component.customId === `${SUMMIT_BUTTON_PREFIX}${eventId}`) || null;
}

function messageEventData(message, eventId) {
  const embed = message?.embeds?.find(item => item.footer?.text === `FUMO summit event:${eventId}`);
  if (!embed) return null;
  const fields = new Map((embed.fields || []).map(field => [field.name, field.value]));
  return {
    eventId,
    eventTitle: cleanSummitInput(fields.get("活動標題"), "活動標題"),
    eventDate: cleanSummitInput(fields.get("時間"), "時間"),
    eventLocation: cleanSummitInput(fields.get("地點"), "地點"),
  };
}

async function readSourceMessage(interaction) {
  const fallback = interaction.message;
  if (!fallback?.id || !interaction.channel?.messages?.fetch) return fallback;
  return interaction.channel.messages.fetch(fallback.id).catch(() => null);
}

export function buildSummitMessage({ eventId = randomUUID(), eventTitle, eventDate, eventLocation }) {
  const title = cleanSummitInput(eventTitle, "活動標題");
  const date = cleanSummitInput(eventDate, "時間");
  const location = cleanSummitInput(eventLocation, "地點");
  const button = new ButtonBuilder().setCustomId(`${SUMMIT_BUTTON_PREFIX}${eventId}`).setLabel("填寫峰會報名").setStyle(ButtonStyle.Primary);
  const embed = new EmbedBuilder()
    .setTitle(`線下峰會報名｜${title}`)
    .setDescription("請按下按鈕填寫公開顯示名稱、國家／組織，並選擇是否需要引導。報名資料將公開顯示於試算表，請勿提供姓名、電話、電子郵件或其他個人資料。")
    .addFields(
      { name: "活動標題", value: title },
      { name: "時間", value: date },
      { name: "地點", value: location },
      { name: "資料公開提醒", value: "試算表公開；請勿提供個資。" },
    )
    .setFooter({ text: `FUMO summit event:${eventId}` });
  return { eventId, content: "FUMO 線下峰會報名（資料將公開於試算表，請勿提供個資）", embeds: [embed], components: [new ActionRowBuilder().addComponents(button)], allowedMentions: { parse: [] } };
}

export function buildSummitRegistrationModal(eventId) {
  const guidanceSelect = new StringSelectMenuBuilder()
    .setCustomId("needsGuidance")
    .setPlaceholder("請選擇是或否")
    .setMinValues(1)
    .setMaxValues(1)
    .setRequired(true)
    .addOptions(
      { label: "是，需要引導", value: "是" },
      { label: "否，不需要引導", value: "否" },
    );
  return new ModalBuilder().setCustomId(`${SUMMIT_MODAL_PREFIX}${eventId}`).setTitle("線下峰會報名").addLabelComponents(
    new LabelBuilder().setLabel("公開顯示名稱").setTextInputComponent(new TextInputBuilder().setCustomId("displayName").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(MAX_FIELD_LENGTH)),
    new LabelBuilder().setLabel("國家／組織").setTextInputComponent(new TextInputBuilder().setCustomId("country").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(MAX_FIELD_LENGTH)),
    new LabelBuilder().setLabel("是否需要引導").setDescription("請選擇「是」或「否」").setStringSelectMenuComponent(guidanceSelect),
  );
}

async function postRegistration({ url, secret, registration, fetchImpl = fetch, timeoutMs = REQUEST_TIMEOUT_MS }) {
  if (!isValidSummitScriptUrl(url)) throw new Error("報名服務設定無效");
  if (typeof secret !== "string" || !secret) throw new Error("報名服務尚未設定");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ secret, action: "register", registration }), signal: controller.signal });
    const payload = await response.json();
    if (!payload || payload.ok !== true && payload.ok !== false) {
      const error = new Error("報名服務回應格式無效");
      error.registrationResultUncertain = false;
      throw error;
    }
    if (!payload.ok) {
      const error = new Error(typeof payload.error === "string" ? payload.error.slice(0, 200) : "報名服務拒絕了此次報名");
      error.registrationResultUncertain = false;
      throw error;
    }
    return payload;
  } catch (error) {
    if (error?.registrationResultUncertain === false) throw error;
    if (error?.name === "AbortError") {
      const uncertain = new Error("報名服務連線逾時，結果未確認；請重試，系統會避免重複報名");
      uncertain.registrationResultUncertain = true;
      throw uncertain;
    }
    const uncertain = new Error(error?.message || "報名服務連線失敗，結果未確認");
    uncertain.registrationResultUncertain = true;
    throw uncertain;
  } finally { clearTimeout(timer); }
}

export function createSummitHandlers({ scriptUrl, secret, canManage, secretariatRoleId, councilRoleId, fetchImpl = fetch }) {
  const hasStaffRole = interaction => Boolean(interaction.member?.roles?.cache?.has(secretariatRoleId) || interaction.member?.roles?.cache?.has(councilRoleId));
  const allowed = interaction => Boolean(interaction.guildId && (canManage(interaction) || hasStaffRole(interaction)));
  return {
    async handleCommand(interaction) {
      if (!interaction.guildId || !interaction.guild) return interaction.reply({ content: "此指令只能在 Discord Server 頻道使用。", ephemeral: true });
      if (!allowed(interaction)) return interaction.reply({ content: "只有 FUMO 管理員、秘書處或議事中心成員可以建立峰會報名。", ephemeral: true });
      await interaction.deferReply({ ephemeral: true });
      try {
        const payload = buildSummitMessage({ eventTitle: interaction.options.getString("活動標題", true), eventDate: interaction.options.getString("時間", true), eventLocation: interaction.options.getString("地點", true) });
        const message = await interaction.channel.send(payload);
        await interaction.editReply(`峰會報名訊息已建立：${message.url}`);
      } catch { await interaction.editReply("建立峰會報名訊息失敗，請確認目前頻道可發送訊息。 "); }
    },
    async handleButton(interaction) {
      if (!interaction.guildId || !interaction.message?.guildId) return interaction.reply({ content: "此報名只能在 Discord Server 中使用。", ephemeral: true });
      const eventId = getSummitEventId(interaction.customId);
      const source = await readSourceMessage(interaction);
      if (!eventId || !source || source.guildId !== interaction.guildId || source.author?.id !== interaction.client.user.id || !findRegistrationButton(source, eventId) || !messageEventData(source, eventId)) return interaction.reply({ content: "此報名訊息無效或已失效。", ephemeral: true });
      await interaction.showModal(buildSummitRegistrationModal(eventId));
    },
    async handleModal(interaction) {
      if (!interaction.guildId || !interaction.message?.guildId) return interaction.reply({ content: "此報名只能在 Discord Server 中使用。", ephemeral: true });
      const eventId = getModalEventId(interaction.customId);
      const source = await readSourceMessage(interaction);
      if (!eventId || !source || source.guildId !== interaction.guildId || source.author?.id !== interaction.client.user.id || !findRegistrationButton(source, eventId)) return interaction.reply({ content: "此報名訊息無效或已失效。", ephemeral: true });
      await interaction.deferReply({ ephemeral: true });
      try {
        const event = messageEventData(source, eventId);
        if (!event) throw new Error("找不到活動資料");
        const guidanceValues = interaction.fields.getStringSelectValues("needsGuidance");
        if (guidanceValues.length !== 1 || !["是", "否"].includes(guidanceValues[0])) throw new Error("請選擇是否需要引導");
        const registration = {
          ...event,
          guildId: interaction.guildId,
          channelId: interaction.channelId,
          messageId: interaction.message.id,
          userId: interaction.user.id,
          userTag: String(interaction.user.tag || interaction.user.username || "unknown").slice(0, 100),
          displayName: cleanSummitInput(interaction.fields.getTextInputValue("displayName"), "公開顯示名稱"),
          country: cleanSummitInput(interaction.fields.getTextInputValue("country"), "國家／組織"),
          needsGuidance: guidanceValues[0],
          submittedAt: new Date().toISOString(),
        };
        const result = await postRegistration({ url: scriptUrl, secret, registration, fetchImpl });
        await interaction.editReply(result.duplicate ? "你已報名過這場活動，沒有重複新增。" : "報名成功！資料將公開顯示於試算表。請勿提供個資。");
      } catch (error) {
        const prefix = error?.registrationResultUncertain ? "報名結果未確認" : "報名未成功";
        await interaction.editReply(`${prefix}：${String(error?.message || "服務暫時無法使用").slice(0, 240)}。請稍後再試。`);
      }
    },
  };
}
