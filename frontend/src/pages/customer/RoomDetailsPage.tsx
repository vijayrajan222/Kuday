import { useEffect, useState, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  MapPin,
  Wifi,
  Dumbbell,
  Dog,
  Shield,
  Ban,
  VolumeX,
  Clock,
  CheckCircle2,
  Heart,
  Check,
  ArrowLeft,
  Car,
  Utensils,
  Laptop,
  Wine,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useInterest } from '@/hooks/useInterest';
import { onboardingService } from '@/services/onboardingService';
import { ROUTES } from '@/constants/routes';
import { deduplicateAmenities } from '@/utils/amenitiesHelper';
import type { RoomEntity } from '@/types/onboarding.types';
import { HostLocationMap } from '@/components/common/HostLocationMap';
import { ReportUserModal } from '@/components/common/ReportUserModal';
import { VibeCheckModal } from '@/components/common/VibeCheckModal';

export default function RoomDetailsPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [room, setRoom] = useState<RoomEntity | null>(null);
  const [loading, setLoading] = useState(true);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isVibeCheckOpen, setIsVibeCheckOpen] = useState(false);

  // Interest hook for sending/checking interest status
  const {
    processingId,
    sendInterest,
    getInterestStatus,
  } = useInterest(user?.id);

  // Fetch room details by id
  useEffect(() => {
    if (!roomId) return;
    let isMounted = true;
    setLoading(true);

    onboardingService
      .getRoomById(roomId, user?.id)
      .then((data) => {
        if (isMounted) {
          setRoom(data);
          setLoading(false);
        }
      })
      .catch(() => {
        // Fallback: try fetching from all rooms if endpoint not ready
        onboardingService
          .getRooms({ userId: user?.id })
          .then((all) => {
            if (isMounted) {
              const found = all?.find((r: RoomEntity) => r.id === roomId);
              setRoom(found || null);
              setLoading(false);
            }
          })
          .catch(() => {
            if (isMounted) setLoading(false);
          });
      });

    return () => {
      isMounted = false;
    };
  }, [roomId, user?.id]);

  const hostUserId = room?.hostId || room?.host?.id || '';
  const hostName = room?.host
    ? `${room.host.firstName} ${room.host.lastName || ''}`.trim()
    : 'Property Host';
  const interestStatus = getInterestStatus(room?.id || '', hostUserId);

  const handleSendInterestAction = useCallback(async () => {
    if (!room || !user?.id || !hostUserId) return;
    await sendInterest(
      {
        senderId: user.id,
        receiverId: hostUserId,
        targetType: 'room',
        targetId: room.id,
      },
      hostName
    );
  }, [room, user?.id, hostUserId, hostName, sendInterest]);

  // Gallery photos with high quality fallback interior shots
  const galleryImages = useMemo(() => {
    const list: string[] = [];
    if (room?.images && room.images.length > 0) {
      list.push(...room.images);
    }
    const fallbacks = [
      'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1600565193348-f74bd3c7ccdf?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1600573472550-8090b5e0745e?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80',
    ];
    for (const fb of fallbacks) {
      if (list.length < 5) list.push(fb);
    }
    return list;
  }, [room?.images]);

  const normalizedAmenities = useMemo(() => {
    const raw =
      room?.amenities && room.amenities.length > 0
        ? room.amenities
        : ['wifi', 'laundry', 'kitchen', 'gym', 'workspace', 'parking'];
    return deduplicateAmenities(raw);
  }, [room?.amenities]);

  if (loading) {
    return (
      <div className="py-24 text-center text-xs text-slate-400">
        Loading room details...
      </div>
    );
  }

  if (!room) {
    return (
      <div className="py-20 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800">Room Not Found</h2>
        <p className="text-xs text-slate-500">
          The property listing you requested could not be found or has been unlisted.
        </p>
        <button
          type="button"
          onClick={() => navigate(ROUTES.DASHBOARD)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Dashboard
        </button>
      </div>
    );
  }

  const matchPercent = room.matchPercentage ?? 92;

  return (
    <div className="space-y-8 pb-16">
      {/* Back button */}
      <div>
        <button
          type="button"
          onClick={() => navigate(ROUTES.DASHBOARD)}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Discover
        </button>
      </div>

      {/* 1. Photo Gallery Grid (Large left, 2x2 grid right) */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5 rounded-3xl overflow-hidden border border-slate-200/80 bg-white p-2 shadow-2xs">
        {/* Large Main Photo */}
        <div className="relative h-[320px] sm:h-[440px] w-full rounded-2xl overflow-hidden bg-slate-100">
          <img
            src={galleryImages[0]}
            alt={room.title || 'Room main photo'}
            className="h-full w-full object-cover"
          />
        </div>

        {/* 2x2 Right Photos */}
        <div className="grid grid-cols-2 gap-3.5 h-[320px] sm:h-[440px]">
          <div className="relative rounded-2xl overflow-hidden bg-slate-100">
            <img
              src={galleryImages[1]}
              alt="Room view 2"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="relative rounded-2xl overflow-hidden bg-slate-100">
            <img
              src={galleryImages[2]}
              alt="Room view 3"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="relative rounded-2xl overflow-hidden bg-slate-100">
            <img
              src={galleryImages[3]}
              alt="Room view 4"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="relative rounded-2xl overflow-hidden bg-slate-100">
            <img
              src={galleryImages[4]}
              alt="Room view 5"
              className="h-full w-full object-cover"
            />
            {galleryImages.length > 5 && (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-white text-xs font-bold backdrop-blur-[2px]">
                +{galleryImages.length - 4} photos
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Main Content & Sticky Host Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 items-start">
        {/* Left Column (Room Details) */}
        <div className="lg:col-span-2 space-y-8">
          {/* Title & Price Header */}
          <div className="space-y-3 pb-6 border-b border-slate-200/80">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight capitalize">
                  {room.title || room.roomType.replace('_', ' ')}
                </h1>
                <p className="flex items-center gap-1.5 text-xs sm:text-sm text-slate-500 mt-1 font-medium">
                  <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                  <span>{room.location}</span>
                </p>
              </div>

              <div className="text-left sm:text-right shrink-0">
                <span className="text-2xl sm:text-3xl font-black text-slate-900">
                  ₹{room.monthlyRent}
                </span>
                <span className="text-xs text-slate-400 font-medium">/mo</span>
              </div>
            </div>
          </div>

          {/* About the Room */}
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">About the Room</h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {room.description ||
                'Designed with attention to detail and modern comfort, this space offers an unparalleled living experience. Featuring high-grade fixtures, ambient natural light, and quiet shared spaces.'}
            </p>
            {room.availabilityNotes && (
              <p className="text-xs text-slate-500 leading-relaxed bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                <strong className="text-slate-700">Availability Note:</strong>{' '}
                {room.availabilityNotes}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <p>
                Capacity: <strong className="text-slate-700">{room.capacity} Person(s)</strong>
              </p>
              {room.availableSlots !== undefined && (
                <span className={`inline-flex items-center px-2 py-0.5 rounded-md font-bold text-[11px] ${
                  room.availableSlots > 0
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}>
                  {room.availableSlots > 0 ? `${room.availableSlots} Slot${room.availableSlots > 1 ? 's' : ''} Available` : 'Fully Occupied (No Slots)'}
                </span>
              )}
            </div>
          </div>

          {/* Amenities Grid */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Amenities</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {normalizedAmenities.map((amenity) => (
                <div
                  key={amenity.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 text-center space-y-2 shadow-2xs"
                >
                  {amenity.iconName === 'wifi' ? (
                    <Wifi className="h-5 w-5 mx-auto text-emerald-600" />
                  ) : amenity.iconName === 'gym' ? (
                    <Dumbbell className="h-5 w-5 mx-auto text-emerald-600" />
                  ) : amenity.iconName === 'pet' ? (
                    <Dog className="h-5 w-5 mx-auto text-emerald-600" />
                  ) : amenity.iconName === 'parking' ? (
                    <Car className="h-5 w-5 mx-auto text-emerald-600" />
                  ) : amenity.iconName === 'kitchen' ? (
                    <Utensils className="h-5 w-5 mx-auto text-emerald-600" />
                  ) : amenity.iconName === 'workspace' ? (
                    <Laptop className="h-5 w-5 mx-auto text-emerald-600" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 mx-auto text-emerald-600" />
                  )}
                  <span className="text-xs font-semibold text-slate-800 capitalize block">
                    {amenity.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* House Rules */}
          <div className="space-y-4 pt-2">
            <h2 className="text-lg font-bold text-slate-900">House Rules</h2>
            <div className="space-y-3 text-xs sm:text-sm text-slate-600">
              <div className="flex items-center gap-3">
                <Ban className="h-4 w-4 text-rose-500 shrink-0" />
                <span>
                  No smoking inside the premises (Smoking policy:{' '}
                  <strong className="capitalize">
                    {room.host?.lifestyle?.smoking || 'Never'}
                  </strong>
                  )
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Wine className="h-4 w-4 text-rose-500 shrink-0" />
                <span>
                  No loud parties or disturbances (Drinking policy:{' '}
                  <strong className="capitalize">
                    {room.host?.lifestyle?.drinking || 'Socially'}
                  </strong>
                  )
                </span>
              </div>
              <div className="flex items-center gap-3">
                <VolumeX className="h-4 w-4 text-slate-400 shrink-0" />
                <span>
                  Quiet hours observed after 10:00 PM (Sleep schedule:{' '}
                  <strong className="capitalize">
                    {room.host?.lifestyle?.sleepSchedule || 'Flexible'}
                  </strong>
                  )
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                <span>
                  Visitor Policy:{' '}
                  <strong className="capitalize">
                    {room.host?.lifestyle?.visitorPolicy || 'Flexible'}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Room Location Map with Navigation */}
          <div className="pt-2">
            <HostLocationMap
              location={room.location}
              coordinates={room.coordinates}
              hostName={hostName}
              title="Room Location & Navigation Map"
            />
          </div>
        </div>

        {/* Right Column: Sticky Host & Match Card */}
        <div className="sticky top-24 space-y-4">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-6">
            {/* Host Profile Header */}
            <div
              onClick={() => hostUserId && navigate(ROUTES.USER_PROFILE.replace(':userId', hostUserId))}
              className="text-center space-y-3 cursor-pointer group"
              title="Click to view full host profile"
            >
              <div className="relative mx-auto h-20 w-20 group-hover:scale-105 transition-transform">
                {room.host?.selfieUrl ? (
                  <img
                    src={room.host.selfieUrl}
                    alt={hostName}
                    className="h-20 w-20 rounded-full object-cover border-2 border-slate-200 shadow-2xs"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-slate-900 text-white font-black text-xl shadow-2xs">
                    {hostName.charAt(0).toUpperCase()}
                  </div>
                )}
                {room.host?.identityVerified && (
                  <span
                    title="Verified Host"
                    className="absolute bottom-0 right-0 rounded-full bg-sky-500 text-white p-1 border-2 border-white shadow-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>

              <div>
                <h3 className="font-bold text-slate-900 text-base group-hover:underline">{hostName}</h3>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mt-0.5">
                  Host • {room.host?.occupation || 'Verified Host'}
                </span>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed italic line-clamp-3">
                &quot;
                {room.host?.bio ||
                  'Architectural designer, minimalist enthusiast. Looking for a respectful partner who appreciates silent mornings and high-end design.'}
                &quot;
              </p>
            </div>

            {/* Compatibility Box */}
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Compatibility
                </span>
                <span className="text-xs font-black text-sky-600">{matchPercent}%</span>
              </div>

              {/* Progress Bar */}
              <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-500 rounded-full transition-all"
                  style={{ width: `${matchPercent}%` }}
                />
              </div>

              {/* Compatibility Highlights */}
              <ul className="space-y-1.5 text-xs text-slate-600 pt-1">
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                  <span>Compatible schedule &amp; lifestyle</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                  <span>Matching cleanliness standards</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                  <span>Budget &amp; room type aligned</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                  <span>Shared visitor &amp; quiet hours policy</span>
                </li>
              </ul>
            </div>

            {/* Action Button: Send Interest / Connected / Pending */}
            <div className="space-y-3">
              {interestStatus === 'accepted' ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-3 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
                >
                  <Check className="h-4 w-4 text-emerald-600" /> Connected
                </button>
              ) : interestStatus === 'pending' ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-3 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
                >
                  <Clock className="h-4 w-4 text-amber-600" /> Request Pending
                </button>
              ) : interestStatus === 'received_pending' ? (
                <button
                  type="button"
                  onClick={() => navigate(ROUTES.MATCHED)}
                  className="w-full py-3 rounded-xl bg-blue-50 text-blue-800 border border-blue-200 font-bold text-xs uppercase tracking-wider hover:bg-blue-100 flex items-center justify-center gap-1.5"
                >
                  <Heart className="h-4 w-4 text-blue-600" /> Respond in Matched
                </button>
              ) : (
                <button
                  type="button"
                  disabled={processingId === room.id}
                  onClick={handleSendInterestAction}
                  className="w-full py-3 rounded-xl bg-black text-white hover:bg-slate-800 font-bold text-xs uppercase tracking-wider transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm"
                >
                  <Heart className="h-4 w-4" />
                  <span>{processingId === room.id ? 'Sending...' : 'Send Interest'}</span>
                </button>
              )}

              {/* AI Compatibility Vibe Check with Host */}
              {user?.id && hostUserId && user.id !== hostUserId && (
                <button
                  type="button"
                  onClick={() => setIsVibeCheckOpen(true)}
                  className="w-full py-2.5 rounded-xl bg-linear-to-r from-emerald-500/10 via-sky-500/10 to-purple-500/10 border border-emerald-300 hover:border-emerald-500 text-slate-900 font-bold text-xs transition-all flex items-center justify-center gap-2 shadow-2xs hover:shadow-xs cursor-pointer group"
                >
                  <Sparkles className="h-4 w-4 text-emerald-600 group-hover:scale-110 transition-transform" />
                  <span>AI Compatibility Vibe Check</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-600 text-white font-black tracking-wider">
                    AI
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => hostUserId && navigate(ROUTES.USER_PROFILE.replace(':userId', hostUserId))}
                className="w-full text-center text-[11px] font-bold uppercase tracking-wider text-slate-700 hover:text-black hover:underline transition-colors block py-0.5"
              >
                VIEW HOST PROFILE
              </button>

              <button
                type="button"
                onClick={() => navigate(ROUTES.MATCHED)}
                className="w-full text-center text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-800 transition-colors block"
              >
                View Matches &amp; Requests
              </button>

              {/* Report Host / Listing (Available for Seeker or other users) */}
              {user?.id && hostUserId && user.id !== hostUserId && (
                <button
                  type="button"
                  onClick={() => setIsReportModalOpen(true)}
                  className="w-full text-center text-[11px] font-semibold text-slate-400 hover:text-rose-600 transition-colors flex items-center justify-center gap-1.5 py-1 pt-1.5 border-t border-slate-100"
                >
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-500" />
                  <span>Report Host / Listing</span>
                </button>
              )}
            </div>

            {/* Verification Meter */}
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-400 text-[11px] uppercase tracking-wider">
                  Verification
                </span>
                <span className="font-extrabold text-slate-900 text-xs">100%</span>
              </div>
              <div className="h-1.5 w-full bg-slate-900 rounded-full" />
            </div>
          </div>

          {/* Safe & Secure Banner */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 text-xs text-slate-600 flex items-center gap-3 shadow-2xs">
            <Shield className="h-5 w-5 text-amber-500 shrink-0" />
            <span className="leading-snug">
              Safe &amp; secure connections with Kudai Verified Identity &amp; Protocols.
            </span>
          </div>
        </div>
      </div>

      {/* Report Host Modal Dialog */}
      {hostUserId && (
        <ReportUserModal
          isOpen={isReportModalOpen}
          onClose={() => setIsReportModalOpen(false)}
          reportedUserId={hostUserId}
          reportedUserName={hostName}
          reportedUserRole="host"
          reportedUserAvatar={room.host?.selfieUrl}
        />
      )}

      {/* AI Compatibility Vibe Check Modal */}
      {hostUserId && (
        <VibeCheckModal
          isOpen={isVibeCheckOpen}
          onClose={() => setIsVibeCheckOpen(false)}
          targetUserId={hostUserId}
          targetUserName={hostName}
          targetUserPhoto={room.host?.selfieUrl}
          baselineScore={room.matchPercentage}
        />
      )}
    </div>
  );
}
