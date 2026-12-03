import { useEffect, useRef, useState } from 'react';
import { useConversation } from '@elevenlabs/react';
import { ChevronDown, Mic, MicOff, Square } from 'lucide-react';
import { coachingContext, formatTime, microphoneError, sessionOptions, type Difficulty } from './session';

type Transcript = { id: number; eventId: number; role: 'user' | 'agent'; text: string };

export default function App() {
  const [difficulty, setDifficulty] = useState<Difficulty>('beginner');
  const [messages, setMessages] = useState<Transcript[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ending, setEnding] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [ended, setEnded] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const orbRef = useRef<HTMLDivElement>(null);
  const transcriptEnd = useRef<HTMLDivElement>(null);
  const starting = useRef(false);
  const generation = useRef(0);
  const messageId = useRef(0);
  const contextRef = useRef('');
  const intentionalEnd = useRef(false);
  const conversation = useConversation({
    onConnect: () => {
      setError('');
      setEnded(false);
      conversation.setMuted(false);
      conversation.sendContextualUpdate(contextRef.current);
    },
    onDisconnect: (details) => {
      setEnded(true);
      if (!intentionalEnd.current && details.reason === 'error') setError('The connection was interrupted. You can start a new conversation below.');
    },
    onMessage: (message) => {
      if (!message.message.trim()) return;
      const role = message.role;
      setMessages(previous => {
        const existing = previous.find(item => item.eventId === message.event_id && item.role === role);
        return existing ? previous.map(item => item === existing ? { ...item, text: message.message } : item) : [...previous, { id: ++messageId.current, eventId: message.event_id, role, text: message.message }];
      });
    },
    onAgentResponseCorrection: (correction) => {
      setMessages(previous => previous.map(item => item.role === 'agent' && item.eventId === correction.event_id ? { ...item, text: correction.corrected_agent_response } : item));
    },
    onError: () => setError('The voice connection encountered a problem. Check your connection and try again. If it continues, the ElevenLabs agent may need its access settings updated.'),
  });
  const connected = conversation.status === 'connected';
  const locked = busy || connected || conversation.status === 'connecting' || ending;
  const speaking = connected && conversation.isSpeaking;
  const muted = conversation.isMuted;
  const statusText = ending ? 'Finishing up…' : busy || conversation.status === 'connecting' ? 'Making the connection…' : connected ? muted ? 'Microphone paused' : speaking ? 'Yap is speaking…' : 'Yap is listening…' : ended ? 'A little practice. A little progress.' : 'A little courage. A lot of conversation.';

  useEffect(() => {
    if (!connected) return;
    const timer = window.setInterval(() => setSeconds(value => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [connected]);

  useEffect(() => { transcriptEnd.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' }); }, [messages, transcriptOpen]);

  useEffect(() => {
    if (!connected) return;
    const timer = window.setInterval(() => {
      const level = conversation.isSpeaking ? conversation.getOutputVolume() : conversation.getInputVolume();
      orbRef.current?.style.setProperty('--voice-level', String(Number.isFinite(level) ? Math.min(1, Math.max(0, level)) : 0));
    }, 80);
    return () => { window.clearInterval(timer); orbRef.current?.style.setProperty('--voice-level', '0'); };
  }, [connected, conversation.isSpeaking, conversation.getInputVolume, conversation.getOutputVolume]);

  useEffect(() => () => { generation.current += 1; }, []);

  async function startSession() {
    if (starting.current || connected) return;
    starting.current = true;
    const attempt = ++generation.current;
    setBusy(true);
    setError('');
    intentionalEnd.current = false;
    let permissionStream: MediaStream | undefined;
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setError('Voice chat needs a secure connection and a microphone. Open Yap on HTTPS or localhost in a supported browser.');
        return;
      }
      permissionStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      permissionStream.getTracks().forEach(track => track.stop());
      if (generation.current !== attempt) return;
      contextRef.current = coachingContext(difficulty);
      setMessages([]);
      setSeconds(0);
      setEnded(false);
      await conversation.startSession(sessionOptions(difficulty));
      if (generation.current !== attempt) await conversation.endSession();
    } catch (cause) {
      setError(microphoneError(cause));
      try { await conversation.endSession(); } catch { /* SDK also tears down failed connections. */ }
    } finally {
      permissionStream?.getTracks().forEach(track => track.stop());
      starting.current = false;
      setBusy(false);
    }
  }

  async function endSession() {
    setEnding(true);
    intentionalEnd.current = true;
    try { await conversation.endSession(); setEnded(true); }
    catch { setError('Couldn’t close the connection. Try ending the session again.'); }
    finally { setEnding(false); }
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="wordmark" href="/" aria-label="Yap home">yap<span aria-hidden="true">.</span></a>
        <div className="level-setting">
          <label htmlFor="difficulty">Level</label>
          <div className="select-wrap">
            <select id="difficulty" value={difficulty} disabled={locked} onChange={event => setDifficulty(event.target.value as Difficulty)}>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </div>
        </div>
      </header>

      <main>
        <section className={`voice-space ${connected ? 'is-connected' : ''}`} aria-label="Spanish voice practice">
          <div className="session-meta">
            <span>{connected ? 'Live conversation' : ended ? 'Session complete' : 'Your Spanish speaking partner'}</span>
            {(connected || ended) && <span className="session-time" aria-label="Session duration">{formatTime(seconds)}</span>}
          </div>
          <div className="orb-stage">
            <div ref={orbRef} className={`voice-orb ${speaking ? 'speaking' : connected && !muted ? 'listening' : ''}`} role="img" aria-label={connected ? speaking ? 'Yap is speaking' : muted ? 'Microphone muted' : 'Yap is listening' : 'Yap, your Spanish coach'}>
              <div className="orb-face"><span className="orb-eye" /><span className="orb-eye" /><span className="orb-mouth" /></div>
            </div>
          </div>
          <div className="voice-copy">
            <h1>{connected ? muted ? 'Take your time' : speaking ? 'Let’s work through it' : 'I’m listening' : ended ? 'A little more confident' : 'Stop studying. Start speaking.'}</h1>
            <p role="status">{connected || busy || ending || conversation.status === 'connecting' ? statusText : 'Speak Spanish. Switch to English whenever you need help.'}</p>
          </div>
          {error && <div role="alert" className="error-message">{error}</div>}
          <div className="session-controls">
            {connected && <button className={`mute-button ${muted ? 'muted' : ''}`} onClick={() => conversation.setMuted(!muted)} aria-label={muted ? 'Unmute microphone' : 'Mute microphone'} aria-pressed={muted}>{muted ? <MicOff size={18} /> : <Mic size={18} />}</button>}
            <button className={`primary-button ${connected ? 'end-button' : ''}`} disabled={busy || ending || conversation.status === 'connecting'} onClick={connected ? endSession : startSession}>
              {connected ? <Square size={16} fill="currentColor" /> : <Mic size={18} />}
              {ending ? 'Ending session…' : busy || conversation.status === 'connecting' ? 'Connecting…' : connected ? 'End conversation' : ended ? 'Speak some more' : 'Let’s talk'}
            </button>
          </div>
        </section>

        <section className="transcript-panel" aria-label="Conversation transcript">
          <button className="transcript-toggle" aria-expanded={transcriptOpen} aria-controls="transcript-content" onClick={() => setTranscriptOpen(value => !value)}>
            <span>Transcript{messages.length > 0 && <span className="message-count">{messages.length}</span>}</span>
            <ChevronDown size={16} className={transcriptOpen ? 'chevron-open' : ''} />
          </button>
          {transcriptOpen && <div id="transcript-content">
            {messages.length ? <div className="transcript-messages" role="log" aria-live="polite" aria-relevant="additions text">
              {messages.map(message => <div className={`transcript-message ${message.role}`} key={message.id}><strong>{message.role === 'user' ? 'You' : 'Yap'}</strong><p>{message.text}</p></div>)}
              <div ref={transcriptEnd} />
            </div> : <p className="transcript-empty">Your conversation and spoken corrections will appear here.</p>}
          </div>}
        </section>
      </main>
      <footer className="site-footer">Voice processed by ElevenLabs. Conversations may be recorded.</footer>
    </div>
  );
}
