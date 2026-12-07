import { useEffect, useRef } from 'react';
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

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, isVideoOff, callState, callType]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md">
          <div className="relative w-full max-w-4xl h-[85vh] max-h-[720px] bg-slate-950 rounded-3xl overflow-hidden shadow-2xl flex flex-col border border-slate-800">
            {/* Top Bar with peer name & call duration */}
            <div className="absolute top-0 inset-x-0 z-20 p-4 bg-gradient-to-b from-black/80 via-black/40 to-transparent flex items-center justify-between text-white">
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

            {/* Main Screen (Remote Video or Audio Avatar) */}
            <div className="flex-1 relative flex items-center justify-center bg-slate-900">
              {callType === 'video' && hasRemoteVideo ? (
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <>
                  {/* Keep hidden audio element mounted when remote sends audio without video */}
                  {hasRemoteAudio && (
                    <video ref={remoteVideoRef} autoPlay playsInline className="hidden" />
                  )}
                  <div className="flex flex-col items-center justify-center space-y-4 text-center">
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

              {/* Local PIP Video */}
              {callType === 'video' && (
                <div className="absolute bottom-20 right-4 w-32 sm:w-48 aspect-video bg-black rounded-2xl overflow-hidden border-2 border-white/20 shadow-2xl z-20">
                  {hasLocalVideo && !isVideoOff ? (
                    <video
                      ref={localVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover -scale-x-100"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-400 text-xs">
                      <VideoOff className="h-6 w-6" />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Controls Bar: Mute, Video Off, Hangup on both caller & receiver screens */}
            <div className="relative z-20 p-4 bg-gradient-to-t from-black/90 to-transparent flex items-center justify-center gap-4">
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
