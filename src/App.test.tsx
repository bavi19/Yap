import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UseConversationOptions } from '@elevenlabs/react';
import App from './App';
import { coachingContext, formatTime, microphoneError, sessionOptions } from './session';

const sdk = vi.hoisted(() => ({
  callbacks: {} as UseConversationOptions,
  status: 'disconnected',
  isMuted: false,
  isSpeaking: false,
  startSession: vi.fn(), endSession: vi.fn(), setMuted: vi.fn(), sendContextualUpdate: vi.fn(),
  getInputVolume: () => 0.4, getOutputVolume: () => 0.6,
}));
vi.mock('@elevenlabs/react', () => ({ useConversation: (options: UseConversationOptions) => { sdk.callbacks = options; return sdk; } }));
const stopTrack = vi.fn();
const getUserMedia = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  sdk.status = 'disconnected'; sdk.isMuted = false; sdk.isSpeaking = false;
  sdk.startSession.mockReset(); sdk.endSession.mockReset();
  sdk.setMuted.mockImplementation(() => { if (sdk.status !== 'connected') throw new Error('No active conversation'); });
  getUserMedia.mockResolvedValue({ getTracks: () => [{ stop: stopTrack }] });
  Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
});
afterEach(cleanup);

describe('voice sessions', () => {
  it('keeps the voice interface focused and the transcript collapsed until opened', () => {
    render(<App />);
    expect(screen.queryByText('Set the scene')).not.toBeInTheDocument();
    expect(screen.queryByText('Two languages.')).not.toBeInTheDocument();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    const transcript = screen.getByRole('button', { name: 'Transcript' });
    expect(transcript).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Your conversation and spoken corrections will appear here.')).not.toBeInTheDocument();
    fireEvent.click(transcript);
    expect(transcript).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Your conversation and spoken corrections will appear here.')).toBeInTheDocument();
  });
  it('requests the microphone, releases the permission stream, and starts WebRTC with selected variables', async () => {
    render(<App />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Level' }), { target: { value: 'advanced' } });
    fireEvent.click(screen.getByRole('button', { name: 'Let’s talk' }));
    await waitFor(() => expect(sdk.startSession).toHaveBeenCalledWith(expect.objectContaining({ connectionType: 'webrtc', dynamicVariables: { difficulty: 'advanced', scenario: expect.stringContaining('English explanations and Spanish practice') } })));
    expect(stopTrack).toHaveBeenCalled();
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(sdk.setMuted).not.toHaveBeenCalled();
    sdk.status = 'connected';
    act(() => sdk.callbacks.onConnect?.({ conversationId: 'real-session' }));
    expect(sdk.sendContextualUpdate).toHaveBeenCalledWith(expect.stringContaining('advanced difficulty'));
    expect(sdk.sendContextualUpdate).toHaveBeenCalledWith(expect.stringContaining('Switch naturally between English explanations and Spanish practice'));
  });

  it('shows actionable permission errors without attempting a connection', async () => {
    getUserMedia.mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Let’s talk' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Allow the microphone');
    expect(sdk.startSession).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Let’s talk' })).toBeEnabled();
  });

  it('blocks insecure contexts without requesting microphone access', async () => {
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Let’s talk' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('HTTPS or localhost');
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('prevents duplicate starts while permission is pending', async () => {
    let resolve!: (value: unknown) => void;
    getUserMedia.mockImplementation(() => new Promise(r => { resolve = r; }));
    render(<App />);
    const start = screen.getByRole('button', { name: 'Let’s talk' });
    fireEvent.click(start); fireEvent.click(start);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Connecting…' })).toBeDisabled();
    await act(async () => resolve({ getTracks: () => [{ stop: stopTrack }] }));
    expect(sdk.startSession).toHaveBeenCalledTimes(1);
  });

  it('releases the microphone and avoids a late connection after unmount', async () => {
    let resolve!: (value: unknown) => void;
    getUserMedia.mockImplementation(() => new Promise(r => { resolve = r; }));
    const view = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Let’s talk' }));
    view.unmount();
    await act(async () => resolve({ getTracks: () => [{ stop: stopTrack }] }));
    expect(stopTrack).toHaveBeenCalled();
    expect(sdk.startSession).not.toHaveBeenCalled();
  });

  it('locks session settings, supports mute and end, and renders actual transcript events without duplicating updates', () => {
    sdk.status = 'connected';
    render(<App />);
    expect(screen.getByRole('combobox', { name: 'Level' })).toBeDisabled();
    expect(screen.queryByText('Set the scene')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mute microphone' }));
    expect(sdk.setMuted).toHaveBeenCalledWith(true);
    act(() => {
      sdk.callbacks.onMessage?.({ source: 'user', role: 'user', message: 'Yo quiero una café.', event_id: 1 });
      sdk.callbacks.onMessage?.({ source: 'ai', role: 'agent', message: 'Un café. Café is masculine.', event_id: 2 });
      sdk.callbacks.onMessage?.({ source: 'ai', role: 'agent', message: 'Un café. Café is masculine.', event_id: 2 });
    });
    fireEvent.click(screen.getByRole('button', { name: /Transcript/ }));
    expect(screen.getByText('Yo quiero una café.')).toBeInTheDocument();
    expect(screen.getAllByText('Un café. Café is masculine.')).toHaveLength(1);
    act(() => sdk.callbacks.onAgentResponseCorrection?.({ original_agent_response: 'Un café. Café is masculine.', corrected_agent_response: 'Se dice un café. ¿Con leche?', event_id: 2 }));
    expect(screen.getByText('Se dice un café. ¿Con leche?')).toBeInTheDocument();
    expect(screen.queryByText('Un café. Café is masculine.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'End conversation' }));
    expect(sdk.endSession).toHaveBeenCalledTimes(1);
  });

  it('surfaces provider connection failures', () => {
    render(<App />);
    act(() => sdk.callbacks.onError?.('Agent not available'));
    expect(screen.getByRole('alert')).toHaveTextContent('agent may need its access settings updated');
  });
});

describe('session helpers', () => {
  it('uses the supplied agent and WebRTC without an API key', () => {
    expect(sessionOptions('beginner')).toEqual({ agentId: 'agent_8801m8ytznb2f4sr4w1f3dcn7b1m', connectionType: 'webrtc', dynamicVariables: { difficulty: 'beginner', scenario: expect.stringContaining('Follow the learner’s topic') } });
  });
  it('provides different coaching instructions for each level', () => {
    expect(coachingContext('beginner')).toContain('simple vocabulary');
    expect(coachingContext('intermediate')).toContain('everyday Spanish');
    expect(coachingContext('advanced')).toContain('idiomatic Spanish');
  });
  it.each(['beginner', 'intermediate', 'advanced'] as const)('allows English guidance and mixed-language speech at %s level', level => {
    const context = coachingContext(level);
    expect(context).toContain('English, Spanish, or mix both at any time');
    expect(context).toContain('one small step at a time');
    expect(context).toContain('Never insist on Spanish-only answers');
    expect(context).toContain('do not impose a scene or role-play');
  });
  it('handles missing and busy microphones', () => {
    expect(microphoneError(new DOMException('', 'NotFoundError'))).toContain('No microphone');
    expect(microphoneError(new DOMException('', 'NotReadableError'))).toContain('busy');
    expect(formatTime(125)).toBe('02:05');
  });
});
