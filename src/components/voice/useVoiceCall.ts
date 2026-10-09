'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ParticipantKind, Room, RoomEvent, Track, type RemoteTrack, type RpcInvocationData } from 'livekit-client';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

// Browser side of a voice call with the Python receptionist (via LiveKit):
// connects, publishes the mic, plays the agent's audio, collects the live
// transcript ("lk.transcription" text streams), follows the agent state and
// answers the agent's "confirm_booking" RPC with the on-screen form.

export type VoiceCallSource = 'widget' | 'studio' | 'item' | 'website' | 'demo';
export type CallStatus = 'idle' | 'connecting' | 'live' | 'ended' | 'error';
export type AgentState = 'initializing' | 'listening' | 'thinking' | 'speaking';
export type TranscriptLine = { id: string; role: 'assistant' | 'user'; text: string; final: boolean; at: number };
export type BookingDetails = {
  start: string; end: string; time_zone: string; name: string; phone: string; email: string; notes: string; budget: string;
};
type PendingConfirm = { details: BookingDetails; resolve: (answer: { confirmed: boolean; details?: Partial<BookingDetails> }) => void };

export function useVoiceCall({ businessId, agentId, source, itemId }: {
  businessId: string; agentId?: string | null; source: VoiceCallSource; itemId?: string;
}) {
  const [status, setStatus] = useState<CallStatus>('idle');
  const [agentState, setAgentState] = useState<AgentState>('initializing');
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [error, setError] = useState('');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const roomRef = useRef<Room | null>(null);
  const audioRef = useRef<HTMLElement[]>([]);

  const cleanup = useCallback(() => {
    for (const element of audioRef.current) element.remove();
    audioRef.current = [];
    roomRef.current = null;
  }, []);

  const end = useCallback(async () => {
    const room = roomRef.current;
    if (room) await room.disconnect();
    cleanup();
    setPendingConfirm(current => { current?.resolve({ confirmed: false }); return null; });
    setStatus(current => (current === 'live' || current === 'connecting' ? 'ended' : current));
    setEndedAt(Date.now());
  }, [cleanup]);

  const start = useCallback(async () => {
    if (roomRef.current) return;
    // Voice calls need WebRTC. Some privacy extensions and browser settings
    // remove it entirely; say so plainly instead of LiveKit's generic error.
    if (typeof RTCPeerConnection === 'undefined') {
      setError('Voice calls need WebRTC, which is turned off in this browser (often by a privacy extension or setting). Allow WebRTC or try another browser — you can still book on the Book tab.');
      setStatus('error');
      return;
    }
    setError(''); setTranscript([]); setStatus('connecting'); setAgentState('initializing');
    setStartedAt(null); setEndedAt(null);
    try {
      const session = await api<{ url: string; token: string }>('/api/voice/session', {
        method: 'POST', body: { businessId, agentId, source, itemId },
      });
      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;

      room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
        if (track.kind !== Track.Kind.Audio) return;
        const element = track.attach();
        element.style.display = 'none';
        document.body.appendChild(element);
        audioRef.current.push(element);
      });
      room.on(RoomEvent.ParticipantAttributesChanged, (_changed, participant) => {
        const state = participant.attributes['lk.agent.state'];
        if (participant.kind === ParticipantKind.AGENT && state) setAgentState(state as AgentState);
      });
      room.on(RoomEvent.ParticipantDisconnected, participant => {
        if (participant.kind === ParticipantKind.AGENT) void end();
      });
      room.on(RoomEvent.Disconnected, () => { cleanup(); setStatus(current => (current === 'live' ? 'ended' : current)); setEndedAt(Date.now()); });

      room.registerTextStreamHandler('lk.transcription', async (reader, participant) => {
        const segmentId = reader.info.attributes?.['lk.segment_id'] ?? reader.info.id;
        const role: TranscriptLine['role'] = participant.identity === room.localParticipant.identity ? 'user' : 'assistant';
        for await (const chunk of reader) {
          setTranscript(lines => {
            const index = lines.findIndex(line => line.id === segmentId);
            if (index === -1) return [...lines, { id: segmentId, role, text: chunk, final: false, at: Date.now() }];
            const next = [...lines];
            next[index] = { ...next[index], text: next[index].text + chunk };
            return next;
          });
        }
        setTranscript(lines => lines.map(line => (line.id === segmentId ? { ...line, final: true } : line)));
      });

      room.registerRpcMethod('confirm_booking', (data: RpcInvocationData) => new Promise(resolve => {
        const details = JSON.parse(data.payload) as BookingDetails;
        setPendingConfirm({ details, resolve: answer => { setPendingConfirm(null); resolve(JSON.stringify(answer)); } });
      }));

      await room.connect(session.url, session.token);
      await room.startAudio();
      await room.localParticipant.setMicrophoneEnabled(true);
      setStatus('live');
      setStartedAt(Date.now());
    } catch (issue) {
      setError(issue instanceof DOMException && issue.name === 'NotAllowedError'
        ? 'Microphone access was blocked. Allow it in your browser to talk to the AI.'
        : errorMessage(issue));
      await roomRef.current?.disconnect();
      cleanup();
      setStatus('error');
    }
  }, [businessId, agentId, source, itemId, cleanup, end]);

  useEffect(() => () => { void roomRef.current?.disconnect(); }, []);

  const clear = useCallback(() => { setTranscript([]); setStatus('idle'); setStartedAt(null); setEndedAt(null); setError(''); }, []);

  return { status, agentState, transcript, error, startedAt, endedAt, pendingConfirm, start, end, clear };
}
