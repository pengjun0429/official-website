import assert from "node:assert/strict";
import test from "node:test";
import { buildSummitMessage, buildSummitRegistrationModal, cleanSummitInput, createSummitHandlers, getSummitEventId, isValidSummitScriptUrl, SUMMIT_BUTTON_PREFIX } from "./summitRegistration.js";

const event = { eventId: "123e4567-e89b-12d3-a456-426614174000", eventTitle: "FUMO 峰會", eventDate: "2027-01-01 10:00 UTC+8", eventLocation: "Taipei" };
function discordMessage(payload, authorId = "bot") {
  const embed = payload.embeds[0].toJSON();
  const button = payload.components[0].toJSON().components[0];
  return { id: "message", guildId: "guild", author: { id: authorId }, embeds: [embed], components: [{ components: [{ customId: button.custom_id }] }] };
}

test("only exact Google Apps Script exec URLs are accepted", () => {
  assert.equal(isValidSummitScriptUrl("https://script.google.com/macros/s/abc123/exec"), true);
  assert.equal(isValidSummitScriptUrl("http://script.google.com/macros/s/abc123/exec"), false);
  assert.equal(isValidSummitScriptUrl("https://evil.example/script.google.com/macros/s/x/exec"), false);
});

test("event UUID is persisted in button custom ID and public message has privacy warning", () => {
  const payload = buildSummitMessage(event);
  const message = discordMessage(payload);
  assert.equal(getSummitEventId(message.components[0].components[0].customId), event.eventId);
  assert.equal(message.components[0].components[0].customId, `${SUMMIT_BUTTON_PREFIX}${event.eventId}`);
  assert.match(payload.content, /公開.*試算表|試算表.*公開/);
  assert.match(message.embeds[0].description, /請勿提供.*個人資料/);
  assert.equal(message.embeds[0].footer.text, `FUMO summit event:${event.eventId}`);
});

test("registration modal requires a single yes/no answer for whether guidance is needed", () => {
  const modal = buildSummitRegistrationModal(event.eventId).toJSON();
  const guidance = modal.components.find(component => component.label === "是否需要引導");
  assert.ok(guidance);
  assert.equal(guidance.component.custom_id, "needsGuidance");
  assert.equal(guidance.component.required, true);
  assert.deepEqual(guidance.component.options.map(option => option.value), ["是", "否"]);
});

test("input is bounded and strips control characters", () => {
  assert.equal(cleanSummitInput("  名稱\n測試  ", "名稱"), "名稱 測試");
  assert.throws(() => cleanSummitInput("x".repeat(101), "名稱"), /不可超過/);
});

test("modal registration posts the agreed JSON and handles duplicate", async () => {
  let request;
  const handlers = createSummitHandlers({ scriptUrl: "https://script.google.com/macros/s/abc/exec", secret: "not-logged", canManage: () => false, secretariatRoleId: "s", councilRoleId: "c", fetchImpl: async (url, init) => { request = { url, init }; return { json: async () => ({ ok: true, duplicate: true }) }; } });
  const interaction = {
    guildId: "guild", channelId: "channel", message: discordMessage(buildSummitMessage(event)), client: { user: { id: "bot" } }, customId: `fumo_summit:modal:${event.eventId}`, user: { id: "user", tag: "user#0001" }, fields: { getTextInputValue: id => id === "displayName" ? "公開名稱" : "國家", getStringSelectValues: () => ["是"] }, deferReply: async options => { assert.deepEqual(options, { ephemeral: true }); }, editReply: async text => { interaction.replyText = text; }, reply: async value => { interaction.replyText = value; },
  };
  await handlers.handleModal(interaction);
  assert.match(interaction.replyText, /已報名過/);
  assert.equal(request.url, "https://script.google.com/macros/s/abc/exec");
  const body = JSON.parse(request.init.body);
  assert.equal(body.action, "register");
  assert.equal(body.secret, "not-logged");
  assert.equal(body.registration.eventId, event.eventId);
  assert.equal(body.registration.userId, "user");
  assert.equal(body.registration.needsGuidance, "是");
});

test("modal rejects a missing guidance choice without posting a registration", async () => {
  let posted = false;
  const handlers = createSummitHandlers({ scriptUrl: "https://script.google.com/macros/s/abc/exec", secret: "secret", canManage: () => false, secretariatRoleId: "s", councilRoleId: "c", fetchImpl: async () => { posted = true; return { json: async () => ({ ok: true }) }; } });
  const interaction = {
    guildId: "guild", channelId: "channel", message: discordMessage(buildSummitMessage(event)), client: { user: { id: "bot" } }, customId: `fumo_summit:modal:${event.eventId}`, user: { id: "user", tag: "user#0001" }, fields: { getTextInputValue: id => id === "displayName" ? "公開名稱" : "國家", getStringSelectValues: () => [] }, deferReply: async () => {}, editReply: async text => { interaction.replyText = text; },
  };
  await handlers.handleModal(interaction);
  assert.match(interaction.replyText, /報名未成功：請選擇是否需要引導/);
  assert.equal(posted, false);
});

test("modal rejects untrusted message author before deferring", async () => {
  const handlers = createSummitHandlers({ scriptUrl: "https://script.google.com/macros/s/abc/exec", secret: "secret", canManage: () => false, secretariatRoleId: "s", councilRoleId: "c" });
  let replied;
  await handlers.handleModal({ guildId: "guild", message: discordMessage(buildSummitMessage(event), "other"), client: { user: { id: "bot" } }, customId: `fumo_summit:modal:${event.eventId}`, reply: async value => { replied = value; } });
  assert.match(replied.content, /無效/);
});

test("modal reports uncertain result without calling it a failure on timeout or network error", async () => {
  for (const failure of [Object.assign(new Error("連線逾時"), { name: "AbortError" }), new Error("fetch failed")]) {
    const handlers = createSummitHandlers({ scriptUrl: "https://script.google.com/macros/s/abc/exec", secret: "secret", canManage: () => false, secretariatRoleId: "s", councilRoleId: "c", fetchImpl: async () => { throw failure; } });
    const interaction = {
      guildId: "guild", channelId: "channel", message: discordMessage(buildSummitMessage(event)), client: { user: { id: "bot" } }, customId: `fumo_summit:modal:${event.eventId}`, user: { id: "user", tag: "user#0001" }, fields: { getTextInputValue: id => id === "displayName" ? "公開名稱" : "國家", getStringSelectValues: () => ["是"] }, deferReply: async options => { assert.deepEqual(options, { ephemeral: true }); }, editReply: async text => { interaction.replyText = text; }, reply: async value => { interaction.replyText = value; },
    };
    await handlers.handleModal(interaction);
    assert.match(interaction.replyText, /^報名結果未確認：/);
    assert.doesNotMatch(interaction.replyText, /報名未成功/);
  }
});
