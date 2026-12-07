import { useCallback, useEffect, useRef } from 'react';
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from 'lucide-react';
import type { CallState, IncomingCallData } from '@/hooks/useCall';
import type { CallType } from '@/types/chat.types';

interface CallOverlayProps {
  callState: CallState;
  incomingCall: IncomingCallData | null;
  peerName: string;
  callDuration: number;
  callType: CallType;
  isMuted: boolean;
  isVideoOff: boolean;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  acceptCall: () => void | Promise<void>;
  declineCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  toggleVideo: () => void;
}

export function CallOverlay({
  callState,
  incomingCall,
  peerName,
  callDuration,
  callType,
  isMuted,
  isVideoOff,
  localStream,
  remoteStream,
  acceptCall,
  declineCall,
  endCall,
  toggleMute,
  toggleVideo,
}: CallOverlayProps) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  const hasRemoteVideo = Boolean(remoteStream && remoteStream.getVideoTracks().length > 0);
  const hasRemoteAudio = Boolean(remoteStream && remoteStream.getAudioTracks().length > 0);
  const hasLocalVideo = Boolean(localStream && localStream.getVideoTracks().length > 0);

  const attachLocalVideo = useCallback(
    (node: HTMLVideoElement | null) => {
      localVideoRef.current = node;
      if (node && localStream) {
        if (node.srcObject !== localStream) {
          node.srcObject = localStream;
        }
        void node.play().catch(() => {});
      }
    },
    [localStream]
  );

  const attachRemoteVideo = useCallback(
    (node: HTMLVideoElement | null) => {
      remoteVideoRef.current = node;
      if (node && remoteStream) {
        if (node.srcObject !== remoteStream) {
          node.srcObject = remoteStream;
        }
        void node.play().catch(() => {});
      }
    },
    [remoteStream]
  );

  useEffect(() => {
    const node = localVideoRef.current;
    if (node && localStream) {
      if (node.srcObject !== localStream) {
        node.srcObject = localStream;
      }
      void node.play().catch(() => {});
    }
  }, [localStream, isVideoOff, callState, callType]);

  useEffect(() => {
    const node = remoteVideoRef.current;
    if (node && remoteStream) {
      if (node.srcObject !== remoteStream) {
        node.srcObject = remoteStream;
      }
      void node.play().catch(() => {});
    }
  }, [remoteStream, callState, callType]);

  const displayName = peerName || incomingCall?.callerName || 'Call';
  const avatarInitial = displayName.charAt(0).toUpperCase() || 'U';

  return (
    <>
      {/* Incoming Call Modal (visible on any page) */}
      {incomingCall && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 text-center space-y-5 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="relative mx-auto w-20 h-20">
              <div className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-25" />
              <div className="relative w-20 h-20 rounded-full bg-slate-900 text-white flex items-center justify-center text-2xl font-bold border-4 border-white shadow-lg">
                {incomingCall.callerName ? (
                  incomingCall.callerName.charAt(0).toUpperCase()
                ) : incomingCall.callType === 'video' ? (
                  <Video className="h-8 w-8" />
                ) : (
                  <Phone className="h-8 w-8" />
                )}
              </div>
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {incomingCall.callerName || 'Incoming Call'}
              </h3>
              <p className="text-xs text-slate-500 mt-1 flex items-center justify-center gap-1.5">
                {incomingCall.callType === 'video' ? (
                  <>
                    <Video className="h-3.5 w-3.5 text-indigo-500" /> Incoming Video Call...
                  </>
                ) : (
                  <>
                    <Phone className="h-3.5 w-3.5 text-emerald-500" /> Incoming Audio Call...
                  </>
                )}
              </p>
            </div>

            <div className="flex items-center justify-center gap-4 pt-2">
              <button
                type="button"
                onClick={declineCall}
                className="flex-1 py-3 px-4 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs flex items-center justify-center gap-2 border border-rose-200 transition-colors cursor-pointer"
              >
                <PhoneOff className="h-4 w-4" /> Decline
              </button>
              <button
                type="button"
                onClick={acceptCall}
                className="flex-1 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all cursor-pointer"
              >
                <Phone className="h-4 w-4" /> Accept
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active Call Screen (Caller & Receiver) */}
      {(callState === 'calling' || callState === 'connected') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-6 bg-black/90 backdrop-blur-md">
          <div className="relative w-full h-full sm:max-w-4xl sm:h-[85vh] sm:max-h-[720px] bg-slate-950 rounded-none sm:rounded-3xl overflow-hidden shadow-2xl grid grid-rows-[minmax(0,1fr)_auto] border-0 sm:border sm:border-slate-800 isolate">
            {/* Top Bar with peer name & call duration */}
            <div className="absolute top-0 inset-x-0 z-30 p-4 bg-gradient-to-b from-black/80 via-black/40 to-transparent flex items-center justify-between text-white pointer-events-none">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm">{displayName}</span>
                <span className="text-xs text-slate-300">
                  {callState === 'calling'
                    ? 'Calling / Ringing...'
                    : `${Math.floor(callDuration / 60)}:${(callDuration % 60).toString().padStart(2, '0')}`}
                </span>
              </div>
              <div className="text-xs px-2.5 py-1 rounded-full bg-white/10 backdrop-blur font-mono">
                {callType === 'video' ? 'WebRTC Video' : 'WebRTC Audio'}
              </div>
            </div>

            {/* Main Screen (Row 1: Video is absolute inset-0 so intrinsic video dimensions never push controls) */}
            <div className="relative min-h-0 w-full h-full flex items-center justify-center bg-black overflow-hidden">
              {callType === 'video' && hasRemoteVideo ? (
                <video
                  ref={attachRemoteVideo}
                  autoPlay
                  playsInline
                  className="absolute inset-0 w-full h-full object-contain bg-black"
                />
              ) : (
                <>
                  {hasRemoteAudio && (
                    <video ref={attachRemoteVideo} autoPlay playsInline className="hidden" />
                  )}
                  <div className="flex flex-col items-center justify-center space-y-4 text-center px-4">
                    <div className="relative">
                      <div className="w-24 h-24 rounded-full bg-slate-800 border-4 border-slate-700 flex items-center justify-center text-white text-3xl font-bold shadow-xl">
                        {avatarInitial}
                      </div>
                      {callState === 'connected' && (
                        <div className="absolute -inset-2 rounded-full border-2 border-emerald-500 animate-pulse pointer-events-none" />
                      )}
                    </div>
                    <div>
                      <p className="text-white font-bold text-lg">{displayName}</p>
                      <p className="text-slate-400 text-xs mt-1">
                        {callState === 'calling' ? 'Calling...' : 'Connected'}
                      </p>
                    </div>
                  </div>
                </>
              )}

              {/* WhatsApp-style Self-Preview PIP Box (adapts to mobile portrait or desktop landscape without cropping) */}
              {callType === 'video' && (
                <div className="absolute bottom-3 right-3 max-w-[132px] sm:max-w-[200px] min-w-[96px] min-h-[72px] bg-slate-900 rounded-2xl overflow-hidden border-2 border-white/25 shadow-2xl z-20 flex items-center justify-center">
                  {hasLocalVideo && !isVideoOff ? (
                    <>
                      <video
                        ref={attachLocalVideo}
                        autoPlay
                        playsInline
                        muted
                        className="block max-h-[160px] sm:max-h-[150px] w-auto h-auto max-w-full object-contain -scale-x-100"
                      />
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/60 text-[10px] font-medium text-white">
                        You
                      </span>
                    </>
                  ) : (
                    <div className="w-28 h-20 sm:w-40 sm:h-28 flex flex-col items-center justify-center gap-1 bg-slate-800 text-slate-400 text-[10px]">
                      <VideoOff className="h-5 w-5" />
                      <span>Camera Off</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Controls Bar (Row 2: always pinned above safe-area and GPU-composited above video) */}
            <div className="relative z-30 px-4 py-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] bg-slate-950/95 border-t border-slate-800/80 flex items-center justify-center gap-4 [transform:translateZ(0)]">
              <button
                type="button"
                onClick={toggleMute}
                className={`p-3.5 rounded-full transition-all cursor-pointer ${
                  isMuted ? 'bg-rose-500 text-white' : 'bg-white/15 text-white hover:bg-white/25'
                }`}
                title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
              >
                {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>

              <button
                type="button"
                onClick={toggleVideo}
                disabled={callType !== 'video'}
                className={`p-3.5 rounded-full transition-all ${
                  callType !== 'video'
                    ? 'bg-white/10 text-slate-500 cursor-not-allowed'
                    : isVideoOff
                      ? 'bg-rose-500 text-white cursor-pointer'
                      : 'bg-white/15 text-white hover:bg-white/25 cursor-pointer'
                }`}
                title={
                  callType !== 'video'
                    ? 'Audio-only call'
                    : isVideoOff
                      ? 'Turn Video On'
                      : 'Turn Video Off'
                }
              >
                {isVideoOff || callType !== 'video' ? (
                  <VideoOff className="h-5 w-5" />
                ) : (
                  <Video className="h-5 w-5" />
                )}
              </button>

              <button
                type="button"
                onClick={endCall}
                className="p-3.5 px-6 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-rose-600/30 transition-all cursor-pointer"
                title="Hang Up"
              >
                <PhoneOff className="h-5 w-5" />
                <span>End</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
