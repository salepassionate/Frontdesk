'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ParticipantKind, Room, RoomEvent, Track, type RemoteTrack, type RpcInvocationData } from 'livekit-client';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { trafficSource } from '@/lib/traffic';

// Browser side of a voice call with the Python receptionist (via LiveKit):
// connects, publishes the mic, plays the agent's audio, collects the live
// transcript ("lk.transcription" text streams), follows the agent state and
// answers the agent's "confirm_booking" RPC with the on-screen form.
// Callers can also type: typed questions go to the agent on the "lk.chat"
// topic and it answers by voice like any spoken question.

export type VoiceCallSource = 'widget' | 'studio' | 'item' | 'website' | 'demo';
export type CallStatus = 'idle' | 'connecting' | 'live' | 'ended' | 'error';
export type AgentState = 'initializing' | 'listening' | 'thinking' | 'speaking';
export type TranscriptLine = { id: string; role: 'assistant' | 'user'; text: string; final: boolean; at: number; card?: ChatCard };

/** Visual cards the agent sends on the "frontdesk.cards" topic (AIReceptionist property_tools.py). */
export type PropertyCard = { id: string; title: string; price: string; location: string; facts: string[]; status: string; image: string; url: string };
export type BriefingCard = {
  type: 'briefing';
  business_name: string;
  owner_name: string;
  currency: string;
  stats: {
    calls_count: number;
    booked_count: number;
    avg_duration: string;
    revenue: number;
    upcoming_count: number;
    catalog_count: number;
    sentiment: string;
  };
  summary?: string;
  timestamp?: string;
};
export type ActionCard = {
  type: 'action_card';
  id: string;
  action_type: string;
  title: string;
  description: string;
  summaryLines: string[];
  payload: Record<string, unknown>;
  status?: 'pending' | 'applied' | 'rejected';
  createdAt?: string;
  previewImageUrl?: string;
};
export type ChatCard =
  | { type: 'properties'; items: PropertyCard[] }
  | { type: 'photos'; title: string; images: string[]; captions?: string[]; url: string }
  | { type: 'compare'; items: { title: string; image: string; url: string }[]; rows: { label: string; values: string[] }[] }
  | { type: 'presentation'; business_id: string; business_name: string; slides: PresentationSlide[] }
  | BriefingCard
  | ActionCard;
export type PresentationSlide = {
  kind: 'intro' | 'listing' | 'text' | 'cta'; title: string; subtitle?: string; text?: string; image?: string;
  facts?: string[]; price?: string; url?: string;
};

/** Cards that open full screen (Presenter) as soon as they arrive. */
export const isPresentable = (card?: ChatCard) => card?.type === 'presentation' || card?.type === 'photos';
export type BookingDetails = {
  start: string; end: string; time_zone: string; name: string; phone: string; email: string; notes: string; budget: string;
};
type PendingConfirm = { details: BookingDetails; resolve: (answer: { confirmed: boolean; details?: Partial<BookingDetails> }) => void };

export function useVoiceCall({ businessId, agentId, source, itemId, role, currentRoute }: {
  businessId: string; agentId?: string | null; source: VoiceCallSource; itemId?: string;
  role?: 'owner' | 'customer'; currentRoute?: string;
}) {
  const [status, setStatus] = useState<CallStatus>('idle');
  const [agentState, setAgentState] = useState<AgentState>('initializing');
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [error, setError] = useState('');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [micOn, setMicOn] = useState(false);
  // The transcript line id of the card shown full screen (presentation / photo tour), if any.
  const [presenting, setPresenting] = useState<string | null>(null);
  const roomRef = useRef<Room | null>(null);
  // The route last sent to the agent (over the call, or baked into the initial job metadata at
  // connect time) — lets the effect below skip redundant sends on every re-render.
  const lastSentRouteRef = useRef<string | undefined>(undefined);
  const audioRef = useRef<HTMLElement[]>([]);
  // Typed before the agent is ready to listen; sent once it is, so the
  // message is neither lost nor cutting off the greeting.
  const queuedRef = useRef<string[]>([]);
  // Same idea for an attached image — sendFile would otherwise race the Python agent's own
  // byte-stream handler, which only registers once its session has fully started.
  const queuedFileRef = useRef<File | null>(null);
  const agentReadyRef = useRef(false);

  const cleanup = useCallback(() => {
    for (const element of audioRef.current) element.remove();
    audioRef.current = [];
    roomRef.current = null;
    queuedRef.current = [];
    queuedFileRef.current = null;
    agentReadyRef.current = false;
    setMicOn(false);
  }, []);

  const end = useCallback(async () => {
    const room = roomRef.current;
    if (room) await room.disconnect();
    cleanup();
    setPendingConfirm(current => { current?.resolve({ confirmed: false }); return null; });
    setStatus(current => (current === 'live' || current === 'connecting' ? 'ended' : current));
    setEndedAt(Date.now());
  }, [cleanup]);

  const postText = useCallback(async (room: Room, text: string) => {
    await room.localParticipant.sendText(text, { topic: 'lk.chat' });
  }, []);

  const flushQueued = useCallback(async (room: Room) => {
    const queued = queuedRef.current.splice(0);
    for (const text of queued) {
      try {
        await postText(room, text);
      } catch (issue) {
        setError(errorMessage(issue));
      }
    }
    const file = queuedFileRef.current;
    if (file) {
      queuedFileRef.current = null;
      try {
        await room.localParticipant.sendFile(file, { topic: 'frontdesk.upload' });
      } catch (issue) {
        setError(errorMessage(issue));
      }
    }
  }, [postText]);

  /** Starts a call; with `{ mic: false }` the caller only types (the AI still answers by voice). */
  const start = useCallback(async ({ mic = true, keepTranscript = false }: { mic?: boolean; keepTranscript?: boolean } = {}) => {
    if (roomRef.current) return;
    // Voice calls need WebRTC. Some privacy extensions and browser settings
    // remove it entirely; say so plainly instead of LiveKit's generic error.
    if (typeof RTCPeerConnection === 'undefined') {
      setError('Voice calls need WebRTC, which is turned off in this browser (often by a privacy extension or setting). Allow WebRTC or try another browser — you can still book on the Book tab.');
      setStatus('error');
      return;
    }
    setError(''); if (!keepTranscript) setTranscript([]); setStatus('connecting'); setAgentState('initializing');
    setStartedAt(null); setEndedAt(null);
    try {
      const session = await api<{ url: string; token: string }>('/api/voice/session', {
        method: 'POST', body: { businessId, agentId, source, itemId, role, currentRoute, trafficSource: source === 'studio' ? '' : trafficSource() },
      });
      lastSentRouteRef.current = currentRoute;
      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;

      const checkAndFlush = (participant: { kind: ParticipantKind; attributes: Record<string, string | undefined> }) => {
        if (participant.kind !== ParticipantKind.AGENT) return;
        const state = participant.attributes['lk.agent.state'];
        if (state) {
          setAgentState(state as AgentState);
          if (state === 'listening' || state === 'speaking' || state === 'thinking') {
            agentReadyRef.current = true;
            void flushQueued(room);
          }
        }
      };

      room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
        if (track.kind !== Track.Kind.Audio) return;
        const element = track.attach();
        element.style.display = 'none';
        document.body.appendChild(element);
        audioRef.current.push(element);
      });
      room.on(RoomEvent.ParticipantConnected, participant => {
        checkAndFlush(participant);
      });
      room.on(RoomEvent.ParticipantAttributesChanged, (_changed, participant) => {
        checkAndFlush(participant);
      });
      room.on(RoomEvent.ParticipantDisconnected, participant => {
        if (participant.kind === ParticipantKind.AGENT || room.remoteParticipants.size === 0) void end();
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

      room.registerTextStreamHandler('frontdesk.cards', async reader => {
        try {
          const raw = await reader.readAll();
          console.log('[frontdesk.cards received]', raw);
          const card = JSON.parse(raw) as ChatCard;
          const id = `card-${reader.info.id}`;
          setTranscript(lines => {
            if (card.type === 'action_card' && card.id) {
              const existingIdx = lines.findIndex(l => l.card?.type === 'action_card' && l.card.id === card.id);
              if (existingIdx !== -1) {
                const next = [...lines];
                next[existingIdx] = { ...next[existingIdx], card };
                return next;
              }
            }
            return [...lines, { id, role: 'assistant', text: '', final: true, at: Date.now(), card }];
          });
          if (isPresentable(card)) setPresenting(id);
        } catch (e) {
          console.warn('[frontdesk.cards error]', e);
        }
      });

      room.registerRpcMethod('confirm_booking', (data: RpcInvocationData) => new Promise(resolve => {
        const details = JSON.parse(data.payload) as BookingDetails;
        setPendingConfirm({ details, resolve: answer => { setPendingConfirm(null); resolve(JSON.stringify(answer)); } });
      }));

      await room.connect(session.url, session.token);
      await room.startAudio();
      setStatus('live');
      setStartedAt(Date.now());
      if (mic) await enableMic(room);

      // Pick up an agent that was already in the room (and already reporting its
      // state) before these listeners were attached; this does NOT force
      // readiness — checkAndFlush only flips it once the agent reports a real state.
      for (const participant of room.remoteParticipants.values()) {
        checkAndFlush(participant);
      }
    } catch (issue) {
      setError(issue instanceof DOMException && issue.name === 'NotAllowedError'
        ? 'Microphone access was blocked. Allow it in your browser to talk to the AI.'
        : errorMessage(issue));
      await roomRef.current?.disconnect();
      cleanup();
      setStatus('error');
    }
  }, [businessId, agentId, source, itemId, cleanup, end, postText, flushQueued]); // eslint-disable-line react-hooks/exhaustive-deps -- enableMic is stable

  /** Turns the mic on; if the browser blocks it the call carries on by text. */
  async function enableMic(room: Room) {
    try {
      await room.localParticipant.setMicrophoneEnabled(true);
      setMicOn(true);
    } catch (issue) {
      setError(issue instanceof DOMException && issue.name === 'NotAllowedError'
        ? 'Microphone access is blocked — type your questions below, the AI will answer out loud.'
        : `Microphone unavailable (${errorMessage(issue)}) — type your questions below.`);
    }
  }

  const toggleMic = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    if (micOn) { await room.localParticipant.setMicrophoneEnabled(false); setMicOn(false); return; }
    setError('');
    await enableMic(room);
  }, [micOn]); // eslint-disable-line react-hooks/exhaustive-deps -- enableMic is stable

  /**
   * Sends a typed question, starting a call first if needed. That call also
   * turns the mic on so the caller can switch to talking; if the browser
   * blocks the mic the call carries on by text.
   */
  const sendText = useCallback(async (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    setTranscript(lines => [...lines, { id: `typed-${Date.now()}`, role: 'user', text, final: true, at: Date.now() }]);
    const room = roomRef.current;
    if (room && agentReadyRef.current) {
      try { await postText(room, text); } catch (issue) { setError(errorMessage(issue)); }
      return;
    }
    queuedRef.current.push(text);
    if (!room) await start({ keepTranscript: true });
  }, [start, postText]);

  /**
   * Applies or cancels an Action Card directly over the "frontdesk.approve_action" data channel,
   * instead of synthesizing a "Jarvis, approve action {id}" chat message the way the Approve
   * button used to. A physical click on the card should never depend on an LLM turn correctly
   * reading that message back (AIReceptionist's handle_owner_call applies it immediately and has
   * Jarvis speak the result, rather than deciding whether to call approve_action at all).
   */
  const applyAction = useCallback(async (actionId: string, approve: boolean) => {
    const room = roomRef.current;
    if (!room) return;
    try {
      await room.localParticipant.sendText(JSON.stringify({ action_id: actionId, approve }), { topic: 'frontdesk.approve_action' });
    } catch (issue) {
      setError(errorMessage(issue));
    }
  }, []);

  /**
   * Sends an image file to the agent over the "frontdesk.upload" data stream (AIReceptionist's
   * owner agent saves it next to the dashboard's own uploads and attaches it to whatever
   * catalog item or service was last created/edited). Starts the call first if needed and
   * queues the file the same way sendText queues typed messages — until the agent is ready,
   * sending now would race its byte-stream handler, which only registers once its own session
   * has started.
   */
  const sendImage = useCallback(async (file: File) => {
    setTranscript(lines => [...lines, { id: `img-${Date.now()}`, role: 'user', text: `📷 Sent photo: ${file.name}`, final: true, at: Date.now() }]);
    const room = roomRef.current;
    if (room && agentReadyRef.current) {
      try { await room.localParticipant.sendFile(file, { topic: 'frontdesk.upload' }); } catch (issue) { setError(errorMessage(issue)); }
      return;
    }
    queuedFileRef.current = file;
    if (!room) await start({ keepTranscript: true });
  }, [start]);

  // Keeps Jarvis aware of which dashboard page the owner is on even if they navigate after the
  // call started (the initial route only reaches it once, baked into the job metadata `start`
  // sends above) — the panel stays open across navigation, so without this Jarvis's picture of
  // "where the owner is" goes stale the moment they click to a different page.
  useEffect(() => {
    const room = roomRef.current;
    if (!room || status !== 'live' || !currentRoute || currentRoute === lastSentRouteRef.current) return;
    lastSentRouteRef.current = currentRoute;
    void room.localParticipant.sendText(currentRoute, { topic: 'frontdesk.page' }).catch(() => {});
  }, [currentRoute, status]);

  useEffect(() => () => { void roomRef.current?.disconnect(); }, []);

  const clear = useCallback(() => { setTranscript([]); setStatus('idle'); setStartedAt(null); setEndedAt(null); setError(''); }, []);

  return {
    status, agentState, transcript, error, startedAt, endedAt, pendingConfirm, micOn, presenting,
    start, end, clear, sendText, sendImage, toggleMic, setPresenting, applyAction,
  };
}
