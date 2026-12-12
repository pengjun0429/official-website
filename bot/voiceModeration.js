export function getVoiceModerationTargets(voiceStates, muted) {
  const states = voiceStates?.cache?.values?.() ?? voiceStates?.values?.() ?? [];
  return [...states]
    .filter(state => state?.channelId
      && state.member?.user
      && !state.member.user.bot
      && Boolean(state.serverMute) !== muted)
    .map(state => state.member);
}

export async function applyServerMute(members, muted, reason) {
  const results = await Promise.allSettled(
    members.map(member => member.voice.setMute(muted, reason)),
  );
  return {
    succeeded: results.filter(result => result.status === "fulfilled").length,
    failed: results.filter(result => result.status === "rejected").length,
  };
}
