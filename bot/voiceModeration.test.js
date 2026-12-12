import assert from "node:assert/strict";
import test from "node:test";
import { applyServerMute, getVoiceModerationTargets } from "./voiceModeration.js";

function makeMember(id, { bot = false } = {}) {
  return { id, user: { bot }, voice: { setMute: async () => {} } };
}

function makeVoiceState(member, { channelId = "voice-1", serverMute = false } = {}) {
  return { member, channelId, serverMute };
}

test("selects only connected human members whose server-mute state must change", () => {
  const needsMute = makeMember("needs-mute");
  const alreadyMuted = makeMember("already-muted");
  const bot = makeMember("bot", { bot: true });
  const disconnected = makeMember("disconnected");
  const states = new Map([
    [needsMute.id, makeVoiceState(needsMute)],
    [alreadyMuted.id, makeVoiceState(alreadyMuted, { serverMute: true })],
    [bot.id, makeVoiceState(bot)],
    [disconnected.id, makeVoiceState(disconnected, { channelId: null })],
  ]);

  assert.deepEqual(getVoiceModerationTargets(states, true), [needsMute]);
  assert.deepEqual(getVoiceModerationTargets(states, false), [alreadyMuted]);
});

test("accepts Discord voice-state manager caches", () => {
  const member = makeMember("member");
  const cache = new Map([[member.id, makeVoiceState(member)]]);
  assert.deepEqual(getVoiceModerationTargets({ cache }, true), [member]);
});

test("counts successful and failed server-mute changes independently", async () => {
  const success = makeMember("success");
  const failure = makeMember("failure");
  success.voice.setMute = async (muted, reason) => {
    assert.equal(muted, true);
    assert.equal(reason, "test reason");
  };
  failure.voice.setMute = async () => { throw new Error("Missing permission"); };

  assert.deepEqual(await applyServerMute([success, failure], true, "test reason"), {
    succeeded: 1,
    failed: 1,
  });
});
