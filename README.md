# Yap

**Stop studying. Start speaking.**

A real-time, voice-to-voice Spanish coach built with React, TypeScript, Vite, Tailwind CSS, and `@elevenlabs/react`. No chat input, canned conversations, or simulated coaching responses.

## Run locally

Requires Node.js 22.12+ (Node 24 recommended).

```sh
npm ci
npm run dev
```

Open the printed localhost URL, choose a level and scenario, then select **Let’s talk** and allow microphone access. Speak Spanish to begin. Headphones help prevent feedback.

```sh
npm test
npm run build
npm run preview
```

Deploy the generated `dist/` directory to an HTTPS static host. Voice chat requires HTTPS or localhost, a working microphone, and access to ElevenLabs/LiveKit services. Allow the deployed domain in the agent’s security settings if domain restrictions are enabled. Vite’s dev server is for local development only.

## Voice integration

- Agent: `agent_8801m8ytznb2f4sr4w1f3dcn7b1m`.
- Every session explicitly uses `connectionType: 'webrtc'`.
- `dynamicVariables` carries `difficulty` (`beginner`, `intermediate`, `advanced`) and `scenario` (`cafe`, `restaurant`, `travel`, `casual`).
- After connection, a contextual update gives the agent the selected role-play and level-specific correction instructions. No prompt override permissions are required.
- The orb uses actual input/output audio levels and SDK speaking/listening state. Mute changes the SDK microphone state; end closes the SDK session.
- Transcripts come from real `onMessage` events, deduplicated by role and event ID. `onAgentResponseCorrection` updates revised agent text. Spoken grammar corrections appear within the agent’s transcript; no local heuristic labels ordinary responses as grammar feedback.
- Settings are locked during the session. Transcripts remain visible after ending, and clear when a new connection is attempted after microphone permission succeeds.
- Permission-check microphone tracks are released immediately. The SDK owns the live audio stream and closes it when the session ends or its provider unmounts.

## ElevenLabs agent behavior

The existing agent is used as configured in ElevenLabs. To make coaching policy authoritative from the first turn, include these dynamic variables in its system prompt:

```text
You are Yap, a warm Spanish conversation coach.
The learner’s level is {{difficulty}} and the scenario is {{scenario}}.
Role-play the selected scene naturally in Spanish.
For beginners, use short sentences and slow, simple language, with brief
English explanations when useful. For intermediate learners, use everyday
Spanish and simple Spanish explanations. For advanced learners, use idiomatic
Spanish and explain nuances in Spanish.
When the learner makes a grammar or vocabulary mistake, say the corrected
phrase aloud, briefly explain why, and continue naturally with one question.
Do not invent mistakes or correct every sentence. Keep turns concise and warm.
If the learner asks to repeat, slow down or explain, do so.
```

Enable `user_transcript`, `agent_response`, and `agent_response_correction` client events in the agent settings for transcript delivery. Ensure voice conversation is enabled. If its first message is empty, Yap waits for the learner to speak first. No credentials to edit the agent configuration are included in this project.

## Secrets and privacy

The supplied public agent connects with its public agent ID. **No API key is needed or bundled.** Optional `VITE_ELEVENLABS_AGENT_ID` can select a different public agent; this value is public, not a secret.

Never put an ElevenLabs API key in a `VITE_*` variable or client code. For a private agent, add an authenticated, rate-limited server endpoint that obtains a short-lived conversation token from ElevenLabs, then pass `conversationToken` instead of `agentId`. Keep that API key exclusively in server secrets. This static app does not provide a token server or pretend private-agent authentication is configured.

Audio is processed by ElevenLabs and may be retained according to the agent’s recording and retention settings. The interface discloses this before starting. The app itself stores no audio or transcripts in local storage or a database; transcripts live only in page memory. No analytics are installed. Google Fonts serves the typefaces.

## Verification

Automated tests cover microphone denial/unavailability, secure-context checks, microphone cleanup, duplicate starts, late permission resolution after unmount, WebRTC options, coaching context, session locking, mute/end controls, transcript deduplication/revisions, and provider errors. SDK calls are mocked only within tests; the production app always uses the real SDK.

During development, the real supplied agent reached the connected/listening state over WebRTC and ended cleanly in the browser. Desktop and 390px mobile layouts were inspected. A human spoken exchange, audio intelligibility, and coaching quality still require a microphone-and-speaker acceptance test; the connection smoke test does not establish those qualities.

SDK reference: [ElevenLabs React SDK](https://elevenlabs.io/docs/eleven-agents/libraries/react).
