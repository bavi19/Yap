export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export function sessionOptions(difficulty: Difficulty) {
  return {
    agentId: import.meta.env.VITE_ELEVENLABS_AGENT_ID || 'agent_8801m8ytznb2f4sr4w1f3dcn7b1m',
    connectionType: 'webrtc' as const,
    // Keep the existing agent's scenario placeholder satisfied without a scene picker.
    dynamicVariables: { difficulty, scenario: 'Open conversation with English explanations and Spanish practice. Follow the learner’s topic; do not impose a role-play.' },
  };
}

export function coachingContext(difficulty: Difficulty) {
  return `You are Yap, a warm bilingual Spanish coach. The learner selected ${difficulty} difficulty. Have an open conversation about whatever interests them; do not impose a scene or role-play. The learner may speak English, Spanish, or mix both at any time. Switch naturally between English explanations and Spanish practice without a mode switch or a new session. When they are stuck, ask for help, or do not understand, explain in clear English, translate the Spanish phrase, and walk through its meaning or grammar one small step at a time. Give one short Spanish example and invite them to try it aloud. Check understanding before continuing. Never insist on Spanish-only answers. ${difficulty === 'beginner' ? 'Use slow, short Spanish sentences and simple vocabulary. Offer English scaffolding proactively, then ease into Spanish together.' : difficulty === 'intermediate' ? 'Use natural everyday Spanish. Offer English explanations whenever useful, then help the learner return to Spanish at their own pace.' : 'Use rich, idiomatic Spanish and nuanced vocabulary. Still switch to English freely for explanations, translations, or a detailed walkthrough when requested.'} After a grammar or vocabulary mistake, verbally give the corrected Spanish phrase and a short English explanation unless the learner prefers Spanish explanations. Help them retry, then continue naturally with one question. Keep turns concise and encouraging. Do not invent mistakes or interrupt every sentence. Follow topic changes and requests to slow down, repeat, translate, or break a phrase into parts. No typing is required.`;
}

export function microphoneError(error: unknown): string {
  const name = typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') return 'Microphone access was blocked. Allow the microphone in your browser’s site settings, then try again.';
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return 'No microphone found. Connect a microphone and try again.';
  if (name === 'NotReadableError') return 'Your microphone is busy or unavailable. Close other apps using it, then try again.';
  if (name === 'SecurityError') return 'Your browser blocked microphone access. Open Yap on HTTPS or localhost.';
  return 'Couldn’t connect to Yap. Check your internet connection and microphone, then try again. The agent must allow this website’s domain.';
}

export function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
}
