import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoiceEffect } from '../shared/types';
import { createVoiceEffectEngine, type VoiceEffectEngine } from './voiceEffects';

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export type AudioState =
  | 'idle'
  | 'requesting_mic'
  | 'connecting'
  | 'connected'
  | 'no_mic';

interface UseVoiceCallOptions {
  roomId: string | null;
  isInitiator: boolean;
  sendSignal: (type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice', payload: unknown) => void;
}

export function useVoiceCall({ roomId, isInitiator, sendSignal }: UseVoiceCallOptions) {
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const fxEngineRef = useRef<VoiceEffectEngine | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);

  const [muted, setMuted] = useState(false);
  const [audioState, setAudioState] = useState<AudioState>('idle');
  const [micLevel, setMicLevel] = useState(0);
  const [voiceEffect, setVoiceEffectState] = useState<VoiceEffect>('normal');
  const [monitorVoice, setMonitorVoiceState] = useState(false);

  const sendSignalRef = useRef(sendSignal);
  sendSignalRef.current = sendSignal;

  const cleanup = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (fxEngineRef.current) {
      fxEngineRef.current.dispose();
      fxEngineRef.current = null;
    }
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    pendingIceRef.current = [];
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }
    setAudioState('idle');
    setMuted(false);
    setMicLevel(0);
    setVoiceEffectState('normal');
    setMonitorVoiceState(false);
  }, []);

  useEffect(() => {
    if (!roomId) {
      cleanup();
      return;
    }

    let cancelled = false;
    let meterRaf = 0;

    async function initVoice() {
      setAudioState('requesting_mic');
      let rawStream: MediaStream | null = null;
      try {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          rawStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: false,
          });
        }
      } catch {
        rawStream = null;
      }

      if (cancelled) {
        if (rawStream) rawStream.getTracks().forEach((t) => t.stop());
        return;
      }

      localStreamRef.current = rawStream;
      let outgoingStream: MediaStream | null = rawStream;

      if (!rawStream) {
        setAudioState('no_mic');
      } else {
        setAudioState('connecting');
        try {
          const engine = createVoiceEffectEngine(rawStream);
          fxEngineRef.current = engine;
          outgoingStream = engine.outputStream;

          const analyser = engine.getAnalyser();
          const data = new Uint8Array(analyser.frequencyBinCount);
          const updateMeter = () => {
            if (cancelled) return;
            analyser.getByteFrequencyData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) sum += data[i];
            setMicLevel(sum / data.length / 255);
            meterRaf = requestAnimationFrame(updateMeter);
          };
          meterRaf = requestAnimationFrame(updateMeter);
        } catch {
          // Fallback to raw mic track if AudioContext is unavailable
          outgoingStream = rawStream;
        }
      }

      if (typeof RTCPeerConnection === 'undefined') {
        return;
      }

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcRef.current = pc;

      if (outgoingStream) {
        for (const track of outgoingStream.getAudioTracks()) {
          pc.addTrack(track, outgoingStream);
        }
      } else {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignalRef.current('rtc:ice', event.candidate.toJSON());
        }
      };

      pc.ontrack = (event) => {
        if (remoteAudioRef.current && event.streams[0]) {
          remoteAudioRef.current.srcObject = event.streams[0];
          remoteAudioRef.current.play().catch(() => {});
          setAudioState('connected');
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setAudioState('connected');
        }
      };

      if (isInitiator) {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sendSignalRef.current('rtc:offer', offer);
        } catch {
          // Ignore signaling errors on unmount
        }
      }
    }

    initVoice();

    return () => {
      cancelled = true;
      if (meterRaf) cancelAnimationFrame(meterRaf);
      cleanup();
    };
  }, [roomId, isInitiator, cleanup]);

  const handleRemoteSignal = useCallback(
    async (type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice', payload: unknown) => {
      const pc = pcRef.current;
      if (!pc) return;
      try {
        if (type === 'rtc:offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(payload as RTCSessionDescriptionInit));
          for (const candidate of pendingIceRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
          }
          pendingIceRef.current = [];
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignalRef.current('rtc:answer', answer);
        } else if (type === 'rtc:answer') {
          await pc.setRemoteDescription(new RTCSessionDescription(payload as RTCSessionDescriptionInit));
          for (const candidate of pendingIceRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
          }
          pendingIceRef.current = [];
        } else if (type === 'rtc:ice') {
          const cand = payload as RTCIceCandidateInit;
          if (pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          } else {
            pendingIceRef.current.push(cand);
          }
        }
      } catch {
        // Ignore transient SDP race during fast skip
      }
    },
    []
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getAudioTracks()) {
          track.enabled = !next;
        }
      }
      if (fxEngineRef.current) {
        for (const track of fxEngineRef.current.outputStream.getAudioTracks()) {
          track.enabled = !next;
        }
      }
      return next;
    });
  }, []);

  const setVoiceEffect = useCallback((effect: VoiceEffect) => {
    setVoiceEffectState(effect);
    fxEngineRef.current?.setEffect(effect);
  }, []);

  const setMonitorVoice = useCallback((enabled: boolean) => {
    setMonitorVoiceState(enabled);
    fxEngineRef.current?.setMonitor(enabled);
  }, []);

  return {
    muted,
    audioState,
    micLevel,
    voiceEffect,
    monitorVoice,
    remoteAudioRef,
    toggleMute,
    setVoiceEffect,
    setMonitorVoice,
    handleRemoteSignal,
  };
}
