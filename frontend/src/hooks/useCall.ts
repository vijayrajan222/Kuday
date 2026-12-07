import { useState, useEffect, useRef, useCallback } from 'react';
import type { Socket } from 'socket.io-client';
import { toast } from '@/hooks/useToast';
import type { CallType } from '@/types/chat.types';

export type CallState = 'idle' | 'calling' | 'ringing' | 'connected';

export interface IncomingCallData {
  callId: string;
  callerId: string;
  callerName?: string;
  callType: CallType;
}

const iceServers: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

if (import.meta.env.VITE_TURN_URL) {
  const turnUrls = import.meta.env.VITE_TURN_URL
    .split(',')
    .map((u: string) => u.trim())
    .filter(Boolean);
  if (turnUrls.length > 0) {
    iceServers.push({
      urls: turnUrls.length === 1 ? turnUrls[0] : turnUrls,
      ...(import.meta.env.VITE_TURN_USERNAME ? { username: import.meta.env.VITE_TURN_USERNAME } : {}),
      ...(import.meta.env.VITE_TURN_CREDENTIAL ? { credential: import.meta.env.VITE_TURN_CREDENTIAL } : {}),
    });
  }
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers,
  iceCandidatePoolSize: 10,
};

export function useCall(socket: Socket | null, currentUserId?: string) {
  const [callState, setCallState] = useState<CallState>('idle');
  const [activeCallId, setActiveCallId] = useState<string | null>(null);
  const [otherUserId, setOtherUserId] = useState<string | null>(null);
  const [callType, setCallType] = useState<CallType>('video');
  const [incomingCall, setIncomingCall] = useState<IncomingCallData | null>(null);
  const [callDuration, setCallDuration] = useState<number>(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const iceDisconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const iceRestartAttemptedRef = useRef(false);
  const isBusyTransitionRef = useRef(false);

  const callStateRef = useRef<CallState>('idle');
  const callTypeRef = useRef<CallType>('video');
  const otherUserIdRef = useRef<string | null>(null);
  const activeCallIdRef = useRef<string | null>(null);
  const incomingCallRef = useRef<IncomingCallData | null>(null);

  // Keep refs in sync with React state
  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  useEffect(() => {
    callTypeRef.current = callType;
  }, [callType]);

  useEffect(() => {
    otherUserIdRef.current = otherUserId;
  }, [otherUserId]);

  useEffect(() => {
    activeCallIdRef.current = activeCallId;
  }, [activeCallId]);

  useEffect(() => {
    incomingCallRef.current = incomingCall;
  }, [incomingCall]);

  // Cleanup helper
  const cleanupCall = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (iceDisconnectTimerRef.current) {
      clearTimeout(iceDisconnectTimerRef.current);
      iceDisconnectTimerRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }

    pendingCandidatesRef.current = [];
    iceRestartAttemptedRef.current = false;
    isBusyTransitionRef.current = false;

    callStateRef.current = 'idle';
    activeCallIdRef.current = null;
    otherUserIdRef.current = null;
    incomingCallRef.current = null;

    setLocalStream(null);
    setRemoteStream(null);
    setCallState('idle');
    setActiveCallId(null);
    setOtherUserId(null);
    setIncomingCall(null);
    setCallDuration(0);
    setIsMuted(false);
    setIsVideoOff(false);
  }, []);

  // Timer for duration when connected
  useEffect(() => {
    if (callState === 'connected') {
      const interval = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
      timerRef.current = interval;
      return () => {
        clearInterval(interval);
      };
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  }, [callState]);

  // Helper: Drain queued ICE candidates safely without stopping on one bad candidate
  const drainPendingCandidates = useCallback(async (pc: RTCPeerConnection) => {
    while (pendingCandidatesRef.current.length > 0) {
      const cand = pendingCandidatesRef.current.shift();
      if (!cand) continue;
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch (err) {
        console.warn('Skipping invalid queued ICE candidate:', err);
      }
    }
  }, []);

  // Forward ref for endCall so createPeerConnection can terminate failed ICE calls cleanly
  const endCallRef = useRef<() => void>(() => {});

  // Create PeerConnection
  const createPeerConnection = useCallback((targetUserId: string, currentCallId: string) => {
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.oniceconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }

    iceRestartAttemptedRef.current = false;
    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;

    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit('webrtc:signal', {
          callId: currentCallId,
          to: targetUserId,
          signal: {
            type: 'candidate',
            candidate: event.candidate.toJSON(),
          },
        });
      }
    };

    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        setRemoteStream(event.streams[0]);
      } else if (event.track) {
        setRemoteStream((prev) => {
          const stream = prev ? new MediaStream(prev.getTracks()) : new MediaStream();
          if (!stream.getTracks().some((t) => t.id === event.track.id)) {
            stream.addTrack(event.track);
          }
          return stream;
        });
      }
    };

    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;

      if (state === 'connected' || state === 'completed') {
        if (iceDisconnectTimerRef.current) {
          clearTimeout(iceDisconnectTimerRef.current);
          iceDisconnectTimerRef.current = null;
        }
        iceRestartAttemptedRef.current = false;
        return;
      }

      if (state === 'disconnected') {
        // Temporary network blips often recover within a few seconds
        if (!iceDisconnectTimerRef.current) {
          iceDisconnectTimerRef.current = setTimeout(() => {
            iceDisconnectTimerRef.current = null;
            if (pcRef.current === pc && pc.iceConnectionState === 'disconnected') {
              if (!iceRestartAttemptedRef.current && typeof pc.restartIce === 'function') {
                iceRestartAttemptedRef.current = true;
                pc.restartIce();
              } else {
                toast.error('Call connection lost due to network interruption.');
                endCallRef.current();
              }
            }
          }, 5000);
        }
        return;
      }

      if (state === 'failed') {
        if (!iceRestartAttemptedRef.current && typeof pc.restartIce === 'function') {
          iceRestartAttemptedRef.current = true;
          pc.restartIce();
          return;
        }
        toast.error('Unable to establish peer media connection. Please check your network.');
        endCallRef.current();
      }
    };

    return pc;
  }, [socket]);

  // Acquire media stream
  const getMedia = useCallback(async (type: CallType): Promise<MediaStream | null> => {
    try {
      const constraints: MediaStreamConstraints = {
        audio: true,
        video: type === 'video' ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      localStreamRef.current = stream;
      setLocalStream(stream);
      return stream;
    } catch (err) {
      console.error('Error accessing media devices:', err);
      toast.error('Unable to access camera/microphone. Please check browser permissions.');
      return null;
    }
  }, []);

  // 1. Start outgoing call (pre-acquire media so offer starts immediately once accepted)
  const startCall = useCallback(async (receiverId: string, type: CallType = 'video'): Promise<{ success: boolean; error?: string }> => {
    if (!socket || !socket.connected || !currentUserId) {
      toast.error('Connection to call server lost. Reconnecting...');
      return { success: false, error: 'Socket not connected' };
    }
    if (callStateRef.current !== 'idle' || isBusyTransitionRef.current) {
      toast.error('You are already on a call or ringing');
      return { success: false, error: 'Already on a call' };
    }

    isBusyTransitionRef.current = true;

    // Acquire camera/mic before ringing the other user so denial fails fast & accept->offer has zero media delay
    const stream = await getMedia(type);
    if (!stream) {
      isBusyTransitionRef.current = false;
      return { success: false, error: 'Unable to access camera/microphone' };
    }

    // If an incoming call arrived while browser permission dialog was open, abort cleanly
    if (callStateRef.current !== 'idle') {
      stream.getTracks().forEach((track) => track.stop());
      if (localStreamRef.current === stream) {
        localStreamRef.current = null;
        setLocalStream(null);
      }
      isBusyTransitionRef.current = false;
      return { success: false, error: 'Already on a call' };
    }

    callTypeRef.current = type;
    otherUserIdRef.current = receiverId;
    callStateRef.current = 'calling';

    setCallType(type);
    setOtherUserId(receiverId);
    setCallState('calling');
    isBusyTransitionRef.current = false;

    return new Promise((resolve) => {
      let settled = false;
      const inviteTimeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        toast.error('Call request timed out. Please try again.');
        cleanupCall();
        resolve({ success: false, error: 'Call request timed out' });
      }, 10000);

      socket.emit(
        'call:invite',
        { receiverId, callType: type },
        (res: { success: boolean; callId?: string; error?: string }) => {
          if (settled) return;
          settled = true;
          clearTimeout(inviteTimeout);

          if (!res || !res.success || !res.callId) {
            const err = res?.error || 'Unable to place call';
            toast.error(err);
            cleanupCall();
            resolve({ success: false, error: err });
            return;
          }
          activeCallIdRef.current = res.callId;
          setActiveCallId(res.callId);
          resolve({ success: true });
        }
      );
    });
  }, [socket, currentUserId, getMedia, cleanupCall]);

  // 2. Decline incoming call
  const declineCall = useCallback(() => {
    const incoming = incomingCallRef.current || incomingCall;
    if (!socket || !incoming) return;
    socket.emit('call:decline', { callId: incoming.callId });
    cleanupCall();
  }, [socket, incomingCall, cleanupCall]);

  // 3. Accept incoming call
  const acceptCall = useCallback(async () => {
    const incoming = incomingCallRef.current || incomingCall;
    if (!socket || !incoming || isBusyTransitionRef.current) return;
    if (callStateRef.current !== 'ringing') return;

    isBusyTransitionRef.current = true;
    const stream = await getMedia(incoming.callType);
    if (!stream) {
      isBusyTransitionRef.current = false;
      declineCall();
      return;
    }

    if (callStateRef.current !== 'ringing') {
      stream.getTracks().forEach((track) => track.stop());
      isBusyTransitionRef.current = false;
      return;
    }

    const pc = createPeerConnection(incoming.callerId, incoming.callId);
    stream.getTracks().forEach((track) => {
      pc.addTrack(track, stream);
    });

    callTypeRef.current = incoming.callType;
    otherUserIdRef.current = incoming.callerId;
    activeCallIdRef.current = incoming.callId;
    callStateRef.current = 'connected';
    incomingCallRef.current = null;
    isBusyTransitionRef.current = false;

    setCallDuration(0);
    setCallType(incoming.callType);
    setOtherUserId(incoming.callerId);
    setActiveCallId(incoming.callId);
    setCallState('connected');
    setIncomingCall(null);

    socket.emit('call:accept', { callId: incoming.callId });
  }, [socket, incomingCall, getMedia, createPeerConnection, declineCall]);

  // 4. End active or ringing call
  const endCall = useCallback(() => {
    const callId = activeCallIdRef.current || incomingCallRef.current?.callId;
    if (socket && callId) {
      socket.emit('call:end', { callId });
    }
    cleanupCall();
  }, [socket, cleanupCall]);

  useEffect(() => {
    endCallRef.current = endCall;
  }, [endCall]);

  // 5. Toggle Audio Mute
  const toggleMute = useCallback(() => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  }, []);

  // 6. Toggle Video Off
  const toggleVideo = useCallback(() => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);
      }
    }
  }, []);

  // Keep latest callbacks in refs so socket listeners bind once per socket and never drop signals during state changes
  const getMediaRef = useRef(getMedia);
  const createPeerConnectionRef = useRef(createPeerConnection);
  const cleanupCallRef = useRef(cleanupCall);
  const drainCandidatesRef = useRef(drainPendingCandidates);

  useEffect(() => {
    getMediaRef.current = getMedia;
    createPeerConnectionRef.current = createPeerConnection;
    cleanupCallRef.current = cleanupCall;
    drainCandidatesRef.current = drainPendingCandidates;
  }, [getMedia, createPeerConnection, cleanupCall, drainPendingCandidates]);

  // Socket event listeners (stable across callState transitions)
  useEffect(() => {
    if (!socket) return;

    // Incoming call
    const handleIncoming = (data: IncomingCallData) => {
      if (callStateRef.current !== 'idle') {
        socket.emit('call:decline', { callId: data.callId });
        return;
      }
      callTypeRef.current = data.callType;
      activeCallIdRef.current = data.callId;
      otherUserIdRef.current = data.callerId;
      incomingCallRef.current = data;
      callStateRef.current = 'ringing';

      setIncomingCall(data);
      setCallType(data.callType);
      setActiveCallId(data.callId);
      setOtherUserId(data.callerId);
      setCallState('ringing');
    };

    // Call accepted by remote party (caller side handler)
    const handleAccepted = async (data: { callId: string; answeredAt: string }) => {
      if (callStateRef.current !== 'calling' || !otherUserIdRef.current) return;
      if (activeCallIdRef.current && activeCallIdRef.current !== data.callId) return;

      const targetUserId = otherUserIdRef.current;
      const stream = localStreamRef.current || (await getMediaRef.current(callTypeRef.current));
      if (!stream || callStateRef.current !== 'calling') {
        endCallRef.current();
        return;
      }

      const pc = createPeerConnectionRef.current(targetUserId, data.callId);
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      callStateRef.current = 'connected';
      setCallState('connected');

      // Create WebRTC Offer
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('webrtc:signal', {
          callId: data.callId,
          to: targetUserId,
          signal: offer,
        });
      } catch (err) {
        console.error('Error creating WebRTC offer:', err);
        endCallRef.current();
      }
    };

    // Call ended by remote party or timeout
    const handleEnded = (data: { callId: string; reason?: string }) => {
      if (activeCallIdRef.current && data.callId && activeCallIdRef.current !== data.callId) {
        return;
      }
      if (data.reason === 'declined') {
        toast.info('Call was declined');
      } else if (data.reason === 'missed') {
        toast.info('Call was not answered');
      } else if (data.reason === 'busy') {
        toast.info('User is busy on another call');
      }
      cleanupCallRef.current();
    };

    // WebRTC Signaling (relay offer, answer, ice-candidate)
    const handleSignal = async (data: {
      from: string;
      callId?: string;
      signal: RTCSessionDescriptionInit | { type: 'candidate'; candidate: RTCIceCandidateInit };
    }) => {
      const signal = data.signal;
      if (!signal) return;
      if (data.callId && activeCallIdRef.current && data.callId !== activeCallIdRef.current) return;

      if ('type' in signal && signal.type === 'offer') {
        let currentPc = pcRef.current;
        if (!currentPc || currentPc.signalingState === 'closed') {
          const stream = localStreamRef.current || (await getMediaRef.current(callTypeRef.current));
          currentPc = createPeerConnectionRef.current(data.from, data.callId || activeCallIdRef.current || '');
          if (stream) {
            stream.getTracks().forEach((track) => currentPc?.addTrack(track, stream));
          }
        }

        try {
          await currentPc.setRemoteDescription(new RTCSessionDescription(signal as RTCSessionDescriptionInit));
          await drainCandidatesRef.current(currentPc);

          const answer = await currentPc.createAnswer();
          await currentPc.setLocalDescription(answer);

          socket.emit('webrtc:signal', {
            callId: data.callId || activeCallIdRef.current,
            to: data.from,
            signal: answer,
          });
          callStateRef.current = 'connected';
          setCallState('connected');
        } catch (err) {
          console.error('Error handling offer signal:', err);
        }
      } else if ('type' in signal && signal.type === 'answer') {
        const pc = pcRef.current;
        if (pc && pc.signalingState !== 'closed') {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(signal as RTCSessionDescriptionInit));
            await drainCandidatesRef.current(pc);
          } catch (err) {
            console.error('Error setting remote answer:', err);
          }
        }
      } else if ('type' in signal && signal.type === 'candidate') {
        const cand = (signal as { type: 'candidate'; candidate: RTCIceCandidateInit }).candidate;
        const pc = pcRef.current;
        if (pc && pc.signalingState !== 'closed' && pc.remoteDescription && pc.remoteDescription.type) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch (err) {
            console.warn('Error adding ICE candidate:', err);
          }
        } else {
          pendingCandidatesRef.current.push(cand);
        }
      }
    };

    const handleCallError = (data: { message?: string; error?: string }) => {
      const msg = data?.message || data?.error || 'Call failed';
      toast.error(msg);
      cleanupCallRef.current();
    };

    socket.on('call:incoming', handleIncoming);
    socket.on('call:accepted', handleAccepted);
    socket.on('call:ended', handleEnded);
    socket.on('call:error', handleCallError);
    socket.on('webrtc:signal', handleSignal);

    return () => {
      socket.off('call:incoming', handleIncoming);
      socket.off('call:accepted', handleAccepted);
      socket.off('call:ended', handleEnded);
      socket.off('call:error', handleCallError);
      socket.off('webrtc:signal', handleSignal);
    };
  }, [socket]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupCall();
    };
  }, [cleanupCall]);

  return {
    callState,
    activeCallId,
    otherUserId,
    callType,
    incomingCall,
    callDuration,
    isMuted,
    isVideoOff,
    localStream,
    remoteStream,
    startCall,
    acceptCall,
    declineCall,
    endCall,
    toggleMute,
    toggleVideo,
  };
}
