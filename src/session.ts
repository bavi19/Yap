export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export type Scenario = 'cafe' | 'restaurant' | 'travel' | 'casual';

export const scenarios = [
  { id: 'cafe', name: 'At the café', spanish: 'Un café, por favor.', description: 'Coffee, pastries & a little small talk.', opening: 'Order your favorite coffee and something sweet.' },
  { id: 'restaurant', name: 'At a restaurant', spanish: 'Una mesa para dos.', description: 'Find a table. Find your words.', opening: 'Ask for a table and find out what the waiter recommends.' },
  { id: 'travel', name: 'Out exploring', spanish: '¿Cómo llego a…?', description: 'New places, real conversations.', opening: 'Ask a local for directions to a place you want to visit.' },
  { id: 'casual', name: 'Just chatting', spanish: '¿Qué tal tu día?', description: 'A friendly chat about everyday life.', opening: 'Tell Yap a little about your day, hobbies, or weekend plans.' },
] as const;

export function sessionOptions(difficulty: Difficulty, scenario: Scenario) {
  return {
    agentId: import.meta.env.VITE_ELEVENLABS_AGENT_ID || 'agent_8801m8ytznb2f4sr4w1f3dcn7b1m',
    connectionType: 'webrtc' as const,
    dynamicVariables: { difficulty, scenario },
  };
}

export function coachingContext(difficulty: Difficulty, scenario: Scenario) {
  return `You are Yap, a warm Spanish conversation coach. The learner selected ${difficulty} difficulty and the ${scenario} scenario. Role-play that scenario in Spanish. ${difficulty === 'beginner' ? 'Use slow, short sentences and simple vocabulary. Explain corrections briefly in English when helpful.' : difficulty === 'intermediate' ? 'Use natural everyday Spanish. Explain corrections simply in Spanish, with English only when needed.' : 'Use rich, idiomatic Spanish and nuanced vocabulary. Explain corrections in Spanish.'} After a grammar or vocabulary mistake, verbally give the corrected phrase and a short explanation, then naturally continue with one question. Keep turns concise and encouraging. Do not invent mistakes or interrupt every sentence. If the learner asks to change topic, follow their lead. No typing is required.`;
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
