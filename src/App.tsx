import { useEffect, useRef, useState } from 'react';
import { useConversation } from '@elevenlabs/react';
import { AudioLines, Check, ChevronDown, Coffee, Compass, Headphones, MessageCircle, Mic, MicOff, Plus, Square, Utensils, X } from 'lucide-react';
import { coachingContext, formatTime, microphoneError, scenarios, sessionOptions, type Difficulty, type Scenario } from './session';

type Transcript = { id: number; eventId: number; role: 'user' | 'agent'; text: string };
const scenarioIcons = { cafe: Coffee, restaurant: Utensils, travel: Compass, casual: MessageCircle };

export default function App() {
  const [difficulty, setDifficulty] = useState<Difficulty>('beginner');
  const [scenario, setScenario] = useState<Scenario>('cafe');
  const [messages, setMessages] = useState<Transcript[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ending, setEnding] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [ended, setEnded] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(true);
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
  const selectedScenario = scenarios.find(item => item.id === scenario)!;
  const speaking = connected && conversation.isSpeaking;
  const muted = conversation.isMuted;
  const statusText = ending ? 'Finishing up…' : busy || conversation.status === 'connecting' ? 'Making the connection…' : connected ? muted ? 'Microphone paused' : speaking ? 'Yap is speaking…' : 'Yap is listening…' : ended ? 'A little practice. A little progress.' : 'A little courage. A lot of conversation.';

  useEffect(() => {
    if (!connected) return;
    const timer = window.setInterval(() => setSeconds(value => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [connected]);

  useEffect(() => { transcriptEnd.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' }); }, [messages]);

  useEffect(() => {
    if (!connected) return;
    const timer = window.setInterval(() => {
      const level = conversation.isSpeaking ? conversation.getOutputVolume() : conversation.getInputVolume();
      orbRef.current?.style.setProperty('--voice-level', String(Number.isFinite(level) ? Math.min(1, Math.max(0, level)) : 0));
    }, 80);
    return () => { window.clearInterval(timer); orbRef.current?.style.setProperty('--voice-level', '0'); };
  }, [connected, conversation.isSpeaking, conversation.getInputVolume, conversation.getOutputVolume]);

  useEffect(() => () => { generation.current += 1; }, []);
  useEffect(() => {
    if (!helpOpen) return;
    const previous = document.activeElement as HTMLElement;
    const dialog = document.querySelector<HTMLDialogElement>('dialog');
    dialog?.showModal();
    return () => { dialog?.close(); previous?.focus(); };
  }, [helpOpen]);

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
      contextRef.current = coachingContext(difficulty, scenario);
      setMessages([]);
      setSeconds(0);
      setEnded(false);
      await conversation.startSession(sessionOptions(difficulty, scenario));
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
      <header className="site-header flex items-center justify-between">
        <a className="wordmark" href="/" aria-label="Yap home">yap<span className="logo-spark">✳</span></a>
        <span className="header-note">A language is meant to be spoken.</span>
        <button className="help-button flex items-center gap-2" onClick={() => setHelpOpen(true)}>How it works <Plus size={17} /></button>
      </header>

      <main>
        <section className="intro" aria-labelledby="headline">
          <div className="intro-copy"><p className="eyebrow"><span className="tiny-wave"><AudioLines size={16} /></span> Your AI Spanish speaking partner</p>
            <h1 id="headline">Stop studying.<br /><span>Start speaking.</span><svg className="headline-doodle" viewBox="0 0 95 75" aria-hidden="true"><path d="M15 57Q33 38 57 38M39 7l7 16M69 13l-5 15M88 39l-16 5" /></svg></h1>
            <p className="intro-description">Real conversations. Gentle corrections.<br />A more confident you, one <em>hola</em> at a time.</p>
          </div>
          <div className="intro-aside"><span className="handwritten">Less overthinking,<br />más conversación.</span><svg viewBox="0 0 70 65" aria-hidden="true"><path d="M10 5C2 43 28 44 57 37m-11-9 13 9-11 12" /></svg></div>
        </section>

        <section className="practice-layout" aria-label="Spanish voice practice">
          <aside className="setup-panel">
            <div className="panel-heading"><span className="section-dot" /> Make it your conversation</div>
            <fieldset disabled={locked} className="level-fieldset">
              <legend>Your comfort zone</legend>
              <div className="level-control flex" role="group" aria-label="Difficulty">
                {(['beginner', 'intermediate', 'advanced'] as const).map((level, index) => <button key={level} aria-pressed={difficulty === level} className={`level-button ${difficulty === level ? 'selected' : ''}`} onClick={() => setDifficulty(level)}><span className="level-bars" aria-hidden="true">{Array.from({ length: index + 1 }, (_, i) => <i key={i} style={{ height: 6 + i * 4 }} />)}</span><span>{level[0].toUpperCase() + level.slice(1)}</span></button>)}
              </div>
              <p className="field-hint">{difficulty === 'beginner' ? 'Easy words. An unhurried pace. You’ve got this.' : difficulty === 'intermediate' ? 'Everyday Spanish, with room to stretch.' : 'Idioms, nuance, and a natural speaking pace.'}</p>
            </fieldset>
            <fieldset disabled={locked} className="scenario-fieldset">
              <legend>Set the scene</legend>
              <div className="scenario-list">
                {scenarios.map(item => { const Icon = scenarioIcons[item.id]; return <button key={item.id} className={`scenario-card ${scenario === item.id ? 'selected' : ''}`} aria-pressed={scenario === item.id} onClick={() => setScenario(item.id)}><span className={`scenario-icon ${item.id}`}><Icon size={21} strokeWidth={1.7} /></span><span className="scenario-label"><strong>{item.name}</strong><span>{item.description}</span></span><span className="selection-circle">{scenario === item.id && <Check size={12} strokeWidth={3} />}</span></button>; })}
              </div>
            </fieldset>
            <div className="setup-footnote"><Headphones size={16} /><span>Headphones on. Inhibitions off.</span></div>
          </aside>

          <div className={`voice-panel ${connected ? 'is-connected' : ''}`}>
            <div className="voice-topline flex items-center justify-between"><span className="session-chip"><span className={connected ? 'live-dot active' : 'live-dot'} />{connected ? 'Live conversation' : ended ? 'Session complete' : 'Ready when you are'}</span><span className="session-time" aria-label="Session duration">{formatTime(seconds)}</span></div>
            <div className="orb-stage">
              <span className="spanish-note">{connected ? speaking ? 'te escucho después' : 'te escucho' : '¡hola, tú!'}</span>
              <div ref={orbRef} className={`voice-orb ${speaking ? 'speaking' : connected && !muted ? 'listening' : ''} ${busy ? 'connecting' : ''}`} role="img" aria-label={connected ? speaking ? 'Yap is speaking' : muted ? 'Microphone muted' : 'Yap is listening' : 'Yap, your Spanish coach'}><div className="orb-face"><span className="orb-eye" /><span className="orb-eye" /><span className="orb-mouth" /></div></div>
              <span className="orb-star star-one" aria-hidden="true">✳</span><span className="orb-star star-two" aria-hidden="true">+</span>
              <div className="orb-shadow" />
            </div>
            <div className="voice-copy"><h2>{connected ? muted ? 'Take your time.' : speaking ? 'A little Spanish, coming your way.' : 'Go on. You’ve got this.' : ended ? 'Look at you, speaking Spanish.' : 'Your next conversation starts here.'}</h2><p role="status">{statusText}</p></div>
            {error && <div role="alert" className="error-message">{error}</div>}
            <div className="session-controls flex items-center justify-center gap-3">
              {connected && <button className={`mute-button ${muted ? 'muted' : ''}`} onClick={() => conversation.setMuted(!muted)} aria-label={muted ? 'Unmute microphone' : 'Mute microphone'} aria-pressed={muted}>{muted ? <MicOff size={20} /> : <Mic size={20} />}</button>}
              <button className={`primary-button flex items-center justify-center gap-3 ${connected ? 'end-button' : ''}`} disabled={busy || ending || conversation.status === 'connecting'} onClick={connected ? endSession : startSession}>{connected ? <Square size={15} fill="currentColor" /> : <Mic size={19} />}{ending ? 'Ending session…' : busy || conversation.status === 'connecting' ? 'Connecting…' : connected ? 'End conversation' : ended ? 'Speak some more' : 'Let’s talk'}</button>
            </div>
            <p className="microphone-note">{connected ? 'Just speak naturally. Yap takes care of the rest.' : 'Allow your microphone. Bring your imperfect Spanish.'}</p>
            {!connected && !busy && <p className="service-note">Voice is processed by ElevenLabs. Conversations may be recorded.</p>}
            <div className="voice-bottom"><span><span className="small-check"><Check size={12} /></span> Mistakes welcome here.</span><span>Powered by ElevenLabs</span></div>
          </div>
        </section>

        <section className="transcript-panel" aria-labelledby="transcript-title">
          <button className="transcript-toggle flex items-center justify-between" aria-expanded={transcriptOpen} aria-controls="transcript-content" onClick={() => setTranscriptOpen(value => !value)}><span className="flex items-center gap-3"><MessageCircle size={19} /><h2 id="transcript-title">The conversation</h2><span className="transcript-tag">Live transcript</span></span><ChevronDown size={19} className={transcriptOpen ? 'chevron-open' : ''} /></button>
          {transcriptOpen && <div id="transcript-content">{messages.length ? <div className="transcript-messages" role="log" aria-live="polite" aria-relevant="additions text">{messages.map(message => <div className={`transcript-message ${message.role}`} key={message.id}><span className="speaker-avatar">{message.role === 'user' ? <Mic size={14} /> : 'y'}</span><div><strong>{message.role === 'user' ? 'You' : 'Yap'}</strong><p lang={message.role === 'user' ? 'es' : undefined}>{message.text}</p></div></div>)}<div ref={transcriptEnd} /></div> : <div className="transcript-empty"><span className="empty-icon"><AudioLines size={22} /></span><p>Your words will land here.<span>Follow along as you speak. Yap’s spoken corrections appear here, too.</span></p><span className="empty-aside">No script. Just you.</span></div>}</div>}
        </section>
        <section className="conversation-tip"><span className="tip-label">A little nudge</span><p>{selectedScenario.opening} <span lang="es">“{selectedScenario.spanish}”</span></p></section>
      </main>
      <footer className="site-footer flex items-center justify-between"><span>Small talk. Big possibilities.</span><span>Made for the beautifully imperfect learner. <span className="footer-flower" aria-hidden="true">✳</span></span></footer>

      {helpOpen && <dialog className="help-dialog" onCancel={() => setHelpOpen(false)} onClick={event => { if (event.target === event.currentTarget) setHelpOpen(false); }}><div className="dialog-heading"><span className="wordmark">yap<span className="logo-spark">✳</span></span><button aria-label="Close how it works" className="close-button" onClick={() => setHelpOpen(false)}><X size={21} /></button></div><h2>A conversation, not a test.</h2><ol><li><strong>Find your starting point.</strong><p>Pick a difficulty and a scene. Settings stay fixed during a conversation.</p></li><li><strong>Say hola.</strong><p>Tap “Let’s talk” and allow your microphone. Yap listens and answers aloud in Spanish.</p></li><li><strong>Make a few mistakes.</strong><p>Yap gives a corrected phrase, briefly explains it, and keeps the conversation moving. Ask “¿Puedes repetir?” whenever you need.</p></li></ol><p className="dialog-note">Your audio is sent to ElevenLabs to power the conversation and may be recorded under the agent’s settings. Transcripts stay on this page until you start a new session or reload. Use headphones for the clearest conversation.</p><button className="primary-button" onClick={() => setHelpOpen(false)}>Got it. Vamos.</button></dialog>}
    </div>
  );
}
