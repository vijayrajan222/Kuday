import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  X,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Home,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useInterest } from '@/hooks/useInterest';
import { onboardingService } from '@/services/onboardingService';
import { PotentialMatchCard } from '@/components/dashboard/PotentialMatchCard';
import { VibeCheckModal } from '@/components/common/VibeCheckModal';
import { ROUTES } from '@/constants/routes';
import { toast } from '@/hooks/useToast';
import { getErrorMessage } from '@/utils/errorHandler';
import type { RoomEntity, SeekerPreferenceEntity } from '@/types/onboarding.types';

export default function CustomerDashboard() {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();

  const isHost = user?.role === 'host';
  const activeTab: 'rooms' | 'seekers' = isHost ? 'seekers' : 'rooms';

  // Role switching state
  const [switchingRole, setSwitchingRole] = useState(false);

  // Data states
  const [rooms, setRooms] = useState<RoomEntity[]>([]);
  const [seekers, setSeekers] = useState<SeekerPreferenceEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [vibeTargetUser, setVibeTargetUser] = useState<{ id: string; name: string; photo?: string; matchScore?: number } | null>(null);

  // Interest hook
  const { getInterestStatus, sendInterest, processingId } = useInterest(user?.id);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoomType, setSelectedRoomType] = useState<string>('all');
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [pricePreset, setPricePreset] = useState<string>('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'match' | 'priceAsc' | 'priceDesc' | 'newest'>('match');
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);

  // Pagination states (8 per page)
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 8;

  // Load Data based on role
  const loadDiscoverData = useCallback(async () => {
    try {
      setLoading(true);
      if (isHost) {
        const seekersData = await onboardingService.getSeekerPreferences(user?.id);
        setSeekers(seekersData || []);
        setRooms([]);
      } else {
        const roomsData = await onboardingService.getRooms({ userId: user?.id });
        setRooms(roomsData || []);
        setSeekers([]);
      }
    } catch (err) {
      console.error('Failed to load discovery data', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id, isHost]);

  useEffect(() => {
    loadDiscoverData();
  }, [loadDiscoverData]);

  // Handle Role Switch
  const handleRoleSwitch = async () => {
    if (!user?.id || switchingRole) return;
    const targetRole = isHost ? 'seeker' : 'host';
    try {
      setSwitchingRole(true);
      await onboardingService.updateRole(user.id, targetRole);
      updateUser({ role: targetRole });
      if (targetRole === 'seeker') {
        toast.success('Switched to Room Seeker mode!', 'Now browsing available rooms and verified hosts.');
      } else {
        toast.success('Switched to Room Host mode!', 'Now browsing verified seekers seeking living spaces.');
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err) || 'Failed to switch role');
    } finally {
      setSwitchingRole(false);
    }
  };

  // Unique locations for dropdown
  const availableLocations = useMemo(() => {
    const list = isHost ? seekers : rooms;
    const locs = new Set<string>();
    list.forEach((item) => {
      const loc = 'location' in item ? item.location : item.preferredLocation;
      if (loc && loc.trim()) locs.add(loc.trim());
    });
    return Array.from(locs).sort();
  }, [isHost, rooms, seekers]);

  // Active filter count
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedRoomType !== 'all') count++;
    if (selectedLocation !== 'all') count++;
    if (pricePreset !== 'all') count++;
    if (verifiedOnly) count++;
    return count;
  }, [selectedRoomType, selectedLocation, pricePreset, verifiedOnly]);

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedRoomType('all');
    setSelectedLocation('all');
    setPricePreset('all');
    setVerifiedOnly(false);
    setSortBy('match');
    setCurrentPage(1);
  };

  // Filter & Sort Rooms
  const filteredRooms = useMemo(() => {
    if (activeTab !== 'rooms') return [];
    let list = [...rooms];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (r) =>
          r.title?.toLowerCase().includes(q) ||
          r.location?.toLowerCase().includes(q) ||
          r.description?.toLowerCase().includes(q) ||
          r.roomType?.toLowerCase().includes(q) ||
          r.host?.firstName?.toLowerCase().includes(q) ||
          r.host?.lastName?.toLowerCase().includes(q)
      );
    }

    if (selectedRoomType !== 'all') {
      list = list.filter((r) => r.roomType === selectedRoomType);
    }

    if (selectedLocation !== 'all') {
      list = list.filter((r) => r.location?.toLowerCase().includes(selectedLocation.toLowerCase()));
    }

    if (verifiedOnly) {
      list = list.filter((r) => Boolean(r.host?.identityVerified));
    }

    if (pricePreset === 'under15k') {
      list = list.filter((r) => r.monthlyRent <= 15000);
    } else if (pricePreset === '15k-30k') {
      list = list.filter((r) => r.monthlyRent >= 15000 && r.monthlyRent <= 30000);
    } else if (pricePreset === '30k-50k') {
      list = list.filter((r) => r.monthlyRent >= 30000 && r.monthlyRent <= 50000);
    } else if (pricePreset === 'above50k') {
      list = list.filter((r) => r.monthlyRent > 50000);
    }

    if (sortBy === 'priceAsc') {
      list.sort((a, b) => a.monthlyRent - b.monthlyRent);
    } else if (sortBy === 'priceDesc') {
      list.sort((a, b) => b.monthlyRent - a.monthlyRent);
    } else if (sortBy === 'newest') {
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    } else {
      list.sort((a, b) => (b.matchPercentage ?? 85) - (a.matchPercentage ?? 85));
    }

    return list;
  }, [activeTab, rooms, searchQuery, selectedRoomType, selectedLocation, verifiedOnly, pricePreset, sortBy]);

  // Filter & Sort Seekers
  const filteredSeekers = useMemo(() => {
    if (activeTab !== 'seekers') return [];
    let list = [...seekers];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (s) =>
          s.preferredLocation?.toLowerCase().includes(q) ||
          s.roomTypePreference?.toLowerCase().includes(q) ||
          s.seeker?.firstName?.toLowerCase().includes(q) ||
          s.seeker?.lastName?.toLowerCase().includes(q) ||
          s.seeker?.occupation?.toLowerCase().includes(q) ||
          s.seeker?.bio?.toLowerCase().includes(q)
      );
    }

    if (selectedRoomType !== 'all') {
      list = list.filter((s) => s.roomTypePreference === selectedRoomType);
    }

    if (selectedLocation !== 'all') {
      list = list.filter((s) => s.preferredLocation?.toLowerCase().includes(selectedLocation.toLowerCase()));
    }

    if (verifiedOnly) {
      list = list.filter((s) => Boolean(s.seeker?.identityVerified));
    }

    if (pricePreset === 'under15k') {
      list = list.filter((s) => s.maxBudget <= 15000);
    } else if (pricePreset === '15k-30k') {
      list = list.filter((s) => s.maxBudget >= 15000 && s.maxBudget <= 30000);
    } else if (pricePreset === '30k-50k') {
      list = list.filter((s) => s.maxBudget >= 30000 && s.maxBudget <= 50000);
    } else if (pricePreset === 'above50k') {
      list = list.filter((s) => s.maxBudget > 50000);
    }

    if (sortBy === 'priceAsc') {
      list.sort((a, b) => a.maxBudget - b.maxBudget);
    } else if (sortBy === 'priceDesc') {
      list.sort((a, b) => b.maxBudget - a.maxBudget);
    } else if (sortBy === 'newest') {
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    } else {
      list.sort((a, b) => (b.matchPercentage ?? 85) - (a.matchPercentage ?? 85));
    }

    return list;
  }, [activeTab, seekers, searchQuery, selectedRoomType, selectedLocation, verifiedOnly, pricePreset, sortBy]);

  const activeList = activeTab === 'rooms' ? filteredRooms : filteredSeekers;
  const totalItems = activeList.length;
  const totalPages = Math.ceil(totalItems / PAGE_SIZE) || 1;

  // Paginated window
  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return activeList.slice(startIndex, startIndex + PAGE_SIZE);
  }, [activeList, currentPage]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSendInterest = (targetId: string, name: string, targetUserId?: string) => {
    if (!user?.id || !targetUserId) return;
    sendInterest(
      {
        senderId: user.id,
        receiverId: targetUserId,
        targetType: isHost ? 'seeker' : 'room',
        targetId,
      },
      name
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Top Header & Role Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {isHost ? 'Discover Potential Roommates' : 'Discover Available Rooms'}
            </h1>
            <span className="text-xs font-bold bg-slate-900 text-white px-3 py-1 rounded-full shrink-0">
              {totalItems} Available
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            {isHost
              ? 'Browse verified seekers looking for living spaces compatible with your property.'
              : 'Browse verified listings, rooms, and compatible roommates tailored to your lifestyle.'}
          </p>
        </div>

        {/* Role Switcher Pill */}
        <button
          type="button"
          onClick={handleRoleSwitch}
          disabled={switchingRole}
          className="self-start sm:self-auto inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-800 shadow-2xs transition-all cursor-pointer shrink-0"
          title={`Switch mode to ${isHost ? 'Seeker' : 'Host'}`}
        >
          {isHost ? (
            <>
              <UserCheck className="h-4 w-4 text-emerald-600" />
              <span>Looking for Rooms? Switch to Seeker</span>
            </>
          ) : (
            <>
              <Home className="h-4 w-4 text-teal-600" />
              <span>Have a Room? Switch to Host</span>
            </>
          )}
        </button>
      </div>

      {/* Filter, Search & Sort Toolbar */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-4 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={
                isHost
                  ? 'Search seekers by location, name, occupation, bio...'
                  : 'Search rooms by location, host name, amenities, description...'
              }
              className="w-full rounded-2xl border border-slate-200/90 bg-slate-50/70 py-2.5 pl-10 pr-4 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-slate-900 focus:outline-hidden transition-all shadow-2xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Quick Filters & Sort */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Filter Drawer Toggle Button */}
            <button
              type="button"
              onClick={() => setIsFilterDrawerOpen((prev) => !prev)}
              className={`flex items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                activeFilterCount > 0 || isFilterDrawerOpen
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="ml-1 h-4 w-4 rounded-full bg-emerald-500 text-white text-[10px] flex items-center justify-center font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as 'match' | 'priceAsc' | 'priceDesc' | 'newest');
                  setCurrentPage(1);
                }}
                className="bg-transparent border-none text-xs font-semibold text-slate-800 focus:outline-hidden cursor-pointer"
              >
                <option value="match">Sort: Highest Match %</option>
                <option value="priceAsc">Price: Low to High</option>
                <option value="priceDesc">Price: High to Low</option>
                <option value="newest">Sort: Newest First</option>
              </select>
            </div>
          </div>
        </div>

        {/* Expandable Filter Panel */}
        {isFilterDrawerOpen && (
          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-in fade-in">
            {/* 1. Room Type Filter */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Space Type
              </label>
              <select
                value={selectedRoomType}
                onChange={(e) => {
                  setSelectedRoomType(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-medium text-slate-800 focus:bg-white focus:outline-hidden"
              >
                <option value="all">All Types</option>
                <option value="single_room">Single Room</option>
                <option value="shared_room">Shared Room</option>
                <option value="entire_flat">Entire Flat</option>
              </select>
            </div>

            {/* 2. Location Filter */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Location
              </label>
              <select
                value={selectedLocation}
                onChange={(e) => {
                  setSelectedLocation(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-medium text-slate-800 focus:bg-white focus:outline-hidden"
              >
                <option value="all">All Locations</option>
                {availableLocations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Budget / Rent Preset */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                {isHost ? 'Max Budget' : 'Monthly Rent'}
              </label>
              <select
                value={pricePreset}
                onChange={(e) => {
                  setPricePreset(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-medium text-slate-800 focus:bg-white focus:outline-hidden"
              >
                <option value="all">Any Price</option>
                <option value="under15k">Under ₹15,000</option>
                <option value="15k-30k">₹15,000 - ₹30,000</option>
                <option value="30k-50k">₹30,000 - ₹50,000</option>
                <option value="above50k">Above ₹50,000</option>
              </select>
            </div>

            {/* 4. Verified Only & Reset */}
            <div className="space-y-2 flex flex-col justify-end">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 py-1">
                <input
                  type="checkbox"
                  checked={verifiedOnly}
                  onChange={(e) => {
                    setVerifiedOnly(e.target.checked);
                    setCurrentPage(1);
                  }}
                  className="rounded border-slate-300 text-slate-900 focus:ring-slate-900 h-4 w-4"
                />
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Verified Profiles Only
                </span>
              </label>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:underline pt-0.5 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset all filters
                </button>
              )}
            </div>
          </div>
        )}

        {/* Active Filter Chips */}
        {activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Active Filters:
            </span>
            {selectedRoomType !== 'all' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                Type: {selectedRoomType.replace('_', ' ')}
                <button type="button" onClick={() => setSelectedRoomType('all')} className="cursor-pointer">
                  <X className="h-3 w-3 hover:text-slate-900" />
                </button>
              </span>
            )}
            {selectedLocation !== 'all' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                Location: {selectedLocation}
                <button type="button" onClick={() => setSelectedLocation('all')} className="cursor-pointer">
                  <X className="h-3 w-3 hover:text-slate-900" />
                </button>
              </span>
            )}
            {pricePreset !== 'all' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                Price: {pricePreset}
                <button type="button" onClick={() => setPricePreset('all')} className="cursor-pointer">
                  <X className="h-3 w-3 hover:text-slate-900" />
                </button>
              </span>
            )}
            {verifiedOnly && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium">
                Verified Only
                <button type="button" onClick={() => setVerifiedOnly(false)} className="cursor-pointer">
                  <X className="h-3 w-3 hover:text-emerald-950" />
                </button>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Main Listings Grid (Paginated 12 per page) */}
      {loading ? (
        <div className="py-24 text-center space-y-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-900 border-t-transparent mx-auto" />
          <p className="text-xs font-semibold text-slate-500">Loading discovery listings...</p>
        </div>
      ) : activeList.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-12 text-center space-y-3 max-w-lg mx-auto">
          <div className="h-12 w-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Search className="h-6 w-6" />
          </div>
          <h3 className="font-bold text-slate-900 text-base">No matching results found</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            We couldn&apos;t find any {isHost ? 'potential roommates' : 'rooms'} matching your
            current search criteria or filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {!isHost
              ? (paginatedItems as RoomEntity[]).map((room) => {
                  const hostUserId = room.hostId || room.host?.id || '';
                  const interestStatus = getInterestStatus(room.id, hostUserId);
                  const hostName = room.host
                    ? `${room.host.firstName} ${room.host.lastName || ''}`.trim()
                    : 'Property Host';

                  return (
                    <PotentialMatchCard
                      key={room.id}
                      id={room.id}
                      type="room"
                      name={room.title || room.roomType.replace('_', ' ')}
                      location={room.location}
                      priceOrBudget={`₹${room.monthlyRent}`}
                      priceLabel="/month"
                      badgeTag={room.roomType.replace('_', ' ')}
                      occupationOrType={`Host: ${hostName}`}
                      imageUrl={room.images?.[0] || room.host?.selfieUrl}
                      matchScore={room.matchPercentage ?? 85}
                      isVerified={Boolean(room.host?.identityVerified)}
                      availableSlots={room.availableSlots}
                      capacity={room.capacity}
                      status={interestStatus}
                      isProcessing={processingId === room.id}
                      onDetails={() => navigate(ROUTES.ROOM_DETAILS.replace(':roomId', room.id))}
                      onAction={() => handleSendInterest(room.id, hostName, hostUserId)}
                      onVibeCheck={
                        hostUserId && hostUserId !== user?.id
                          ? () => setVibeTargetUser({ id: hostUserId, name: hostName, photo: room.host?.selfieUrl, matchScore: room.matchPercentage ?? 85 })
                          : undefined
                      }
                    />
                  );
                })
              : (paginatedItems as SeekerPreferenceEntity[]).map((seeker) => {
                  const seekerUserId = seeker.userId || seeker.seeker?.id;
                  const interestStatus = getInterestStatus(seeker.id, seekerUserId);
                  const seekerName = seeker.seeker
                    ? `${seeker.seeker.firstName} ${seeker.seeker.lastName || ''}`.trim()
                    : 'Room Seeker';

                  return (
                    <PotentialMatchCard
                      key={seeker.id}
                      id={seeker.id}
                      type="seeker"
                      name={seekerName}
                      location={seeker.preferredLocation}
                      priceOrBudget={`₹${seeker.maxBudget}`}
                      priceLabel="max budget"
                      badgeTag={seeker.roomTypePreference.replace('_', ' ')}
                      occupationOrType={seeker.seeker?.occupation?.replace('_', ' ')}
                      imageUrl={seeker.seeker?.selfieUrl}
                      matchScore={seeker.matchPercentage ?? 85}
                      isVerified={Boolean(seeker.seeker?.identityVerified)}
                      status={interestStatus}
                      isProcessing={processingId === seeker.id}
                      onDetails={() => {
                        if (seekerUserId) {
                          navigate(ROUTES.USER_PROFILE.replace(':userId', seekerUserId));
                        }
                      }}
                      onAction={() => handleSendInterest(seeker.id, seekerName, seekerUserId)}
                      onVibeCheck={
                        seekerUserId && seekerUserId !== user?.id
                          ? () => setVibeTargetUser({ id: seekerUserId, name: seekerName, photo: seeker.seeker?.selfieUrl, matchScore: seeker.matchPercentage ?? 85 })
                          : undefined
                      }
                    />
                  );
                })}
          </div>

          {/* Clean Pagination Bar */}
          {totalItems > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-5 border-t border-slate-200/80 text-xs">
              <span className="text-slate-500 font-medium">
                Showing{' '}
                <span className="font-bold text-slate-800">
                  {(currentPage - 1) * PAGE_SIZE + 1}
                </span>{' '}
                to{' '}
                <span className="font-bold text-slate-800">
                  {Math.min(currentPage * PAGE_SIZE, totalItems)}
                </span>{' '}
                of <span className="font-bold text-slate-800">{totalItems}</span> listings
                {totalPages > 1 && (
                  <span className="ml-2 text-slate-400">
                    (Page {currentPage} of {totalPages})
                  </span>
                )}
              </span>

              {totalPages > 1 ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => handlePageChange(currentPage - 1)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Prev</span>
                  </button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                      .map((p, idx, arr) => {
                        const showEllipsis = idx > 0 && p - arr[idx - 1] > 1;
                        return (
                          <div key={p} className="flex items-center gap-1">
                            {showEllipsis && <span className="text-slate-400 px-1">...</span>}
                            <button
                              type="button"
                              onClick={() => handlePageChange(p)}
                              className={`h-8 w-8 rounded-xl font-bold transition-all cursor-pointer ${
                                currentPage === p
                                  ? 'bg-slate-900 text-white shadow-2xs'
                                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {p}
                            </button>
                          </div>
                        );
                      })}
                  </div>

                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => handlePageChange(currentPage + 1)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <span className="text-[11px] text-slate-400 font-medium bg-slate-100 px-2.5 py-1 rounded-full">
                  All listings fit on this page
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* AI Compatibility Vibe Check Modal */}
      {vibeTargetUser && (
        <VibeCheckModal
          isOpen={Boolean(vibeTargetUser)}
          onClose={() => setVibeTargetUser(null)}
          targetUserId={vibeTargetUser.id}
          targetUserName={vibeTargetUser.name}
          targetUserPhoto={vibeTargetUser.photo}
          baselineScore={vibeTargetUser.matchScore}
        />
      )}
    </div>
  );
}
