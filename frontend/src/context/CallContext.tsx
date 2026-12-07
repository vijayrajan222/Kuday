/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useSocket } from '@/context/SocketContext';
import { useCall } from '@/hooks/useCall';
import { CallOverlay } from '@/components/call/CallOverlay';

type CallContextValue = ReturnType<typeof useCall>;

const CallContext = createContext<CallContextValue | null>(null);

export const CallProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const call = useCall(socket, user?.id);

  return (
    <CallContext.Provider value={call}>
      {children}
      <CallOverlay
        callState={call.callState}
        incomingCall={call.incomingCall}
        peerName={call.peerName}
        callDuration={call.callDuration}
        callType={call.callType}
        isMuted={call.isMuted}
        isVideoOff={call.isVideoOff}
        localStream={call.localStream}
        remoteStream={call.remoteStream}
        acceptCall={call.acceptCall}
        declineCall={call.declineCall}
        endCall={call.endCall}
        toggleMute={call.toggleMute}
        toggleVideo={call.toggleVideo}
      />
    </CallContext.Provider>
  );
};

export function useCallContext(): CallContextValue {
  const ctx = useContext(CallContext);
  if (!ctx) {
    throw new Error('useCallContext must be used inside a CallProvider');
  }
  return ctx;
}
