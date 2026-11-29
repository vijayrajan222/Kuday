import { useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { onboardingService } from '@/services/onboardingService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { toast } from '@/hooks/useToast';
import { getErrorMessage } from '@/utils/errorHandler';
import { ROUTES } from '@/constants/routes';
import {
  CheckCircle2,
  XCircle,
  Edit3,
  Home,
  UserCheck,
  MapPin,
  DollarSign,
  Users,
  Clock,
  Calendar,
  Briefcase,
  User,
  X,
  Upload,
  Camera,
  Plus,
  Trash2,
  ShieldAlert,
  Lock,
  Crown,
  Check,
  LayoutDashboard,
  Heart,
  MessageSquare,
} from 'lucide-react';
import type { RoomEntity, SeekerPreferenceEntity } from '@/types/onboarding.types';
import type { ActiveRoommateResponse } from '@/types/agreement.types';
import { MetricCard } from '@/components/dashboard/MetricCard';
import { ActiveListingCard } from '@/components/dashboard/ActiveListingCard';
import { YourRoommateSection } from '@/components/agreement/YourRoommateSection';
import { useInterest } from '@/hooks/useInterest';
import { agreementService } from '@/services/agreementService';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { PasswordStrength } from '@/components/common/PasswordStrength';
import { roomSchema } from '@/shared/schema/room/RoomSchema';
import { seekerPreferenceSchema } from '@/shared/schema/seeker/SeekerPreferenceSchema';
import { changePasswordSchema } from '@/shared/schema/auth/ChangePasswordSchema';
import { MAX_DOB, MIN_DOB, validateDob } from '../onboarding/OnboardingProfilePage';
import { LocationCoordinatePicker, type Coordinates } from '@/components/common/LocationCoordinatePicker';
import { HostLocationMap } from '@/components/common/HostLocationMap';

// Available Amenities for Host/Seeker checklists
const AMENITY_OPTIONS = [
  { id: 'wifi', label: 'WiFi' },
  { id: 'laundry', label: 'Laundry / Washing Machine' },
  { id: 'ac', label: 'Air Conditioner (AC)' },
  { id: 'pet_friendly', label: 'Pet Friendly' },
  { id: 'kitchen', label: 'Equipped Kitchen' },
  { id: 'workspace', label: 'Dedicated Workspace' },
  { id: 'gym', label: 'Gym Facility' },
  { id: 'parking', label: 'Vehicle Parking' },
];

function compressImage(file: File, maxWidth = 1200, maxHeight = 1200, quality = 0.75): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedBase64);
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, updateUser } = useAuth();
  const [refreshKey, setRefreshKey] = useState(0);

  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    email: user?.email || '',
    dob: user?.dob || '',
    gender: user?.gender || '',
    occupation: user?.occupation || '',
    bio: user?.bio || '',
    role: user?.role || 'seeker',
    identityVerified: Boolean(user?.identityVerified),
    selfieUrl: user?.selfieUrl || '',
    idCardUrl: user?.idCardUrl || '',
  });

  const [activeTab, setActiveTab] = useState<'overview' | 'profile' | 'security'>(() => {
    const st = (location.state as { tab?: 'overview' | 'profile' | 'security'; openAddListing?: boolean; openEditSeeker?: boolean } | null);
    if (st?.tab) return st.tab;
    if (st?.openAddListing || st?.openEditSeeker) return 'profile';
    return 'overview';
  });

  // Overview states: Roommate & Interests
  const [activeRoommate, setActiveRoommate] = useState<ActiveRoommateResponse | ActiveRoommateResponse[] | null>(null);
  const [showAllInterestsModal, setShowAllInterestsModal] = useState(false);
  const [verifiedCount, setVerifiedCount] = useState<number>(0);

  const {
    sentInterests,
    receivedInterests,
    acceptInterest,
    declineInterest,
    processingId,
  } = useInterest(user?.id);

  const pendingReceivedCount = useMemo(
    () => receivedInterests.filter((i) => i.status === 'pending').length,
    [receivedInterests]
  );

  const connectedCount = useMemo(() => {
    const s = new Set<string>();
    sentInterests.forEach((i) => {
      if (i.status === 'accepted') s.add(i.receiverId);
    });
    receivedInterests.forEach((i) => {
      if (i.status === 'accepted') s.add(i.senderId);
    });
    return s.size;
  }, [sentInterests, receivedInterests]);

  const loadActiveRoommate = useCallback(() => {
    agreementService
      .getActiveRoommate()
      .then((data) => setActiveRoommate(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadActiveRoommate();
  }, [loadActiveRoommate]);

  useEffect(() => {
    if (!user?.id) return;
    if (userProfile.role === 'host') {
      onboardingService
        .getSeekerPreferences(user.id)
        .then((data) => {
          const list = data || [];
          const count = list.filter((s: SeekerPreferenceEntity) => Boolean(s.seeker?.identityVerified)).length;
          setVerifiedCount(count > 0 ? count : list.length);
        })
        .catch(() => {});
    } else {
      onboardingService
        .getRooms({ userId: user.id })
        .then((data) => {
          const list = data || [];
          const count = list.filter((r: RoomEntity) => Boolean(r.host?.identityVerified)).length;
          setVerifiedCount(count > 0 ? count : list.length);
        })
        .catch(() => {});
    }
  }, [user?.id, userProfile.role]);

  const fetchProfileData = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
  }, []);

  const [lifestyle, setLifestyle] = useState({
    smoking: 'never',
    drinking: 'never',
    sleepSchedule: 'flexible',
    diet: 'anything',
    cleanliness: 'very_clean',
    visitorPolicy: 'flexible',
    roommateGenderPref: 'any',
  });

  const [room, setRoom] = useState<RoomEntity | null>(null);
  const [seekerPref, setSeekerPref] = useState<SeekerPreferenceEntity | null>(null);

  // Edit Modals State
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isEditRoomOpen, setIsEditRoomOpen] = useState(false);
  const [isEditSeekerOpen, setIsEditSeekerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [profileDobError, setProfileDobError] = useState<string | null>(null);

  // Change Password Modal State
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [changePasswordError, setChangePasswordError] = useState<string | null>(null);
  const [changePasswordForm, setChangePasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  // Edit Form Inputs
  const [editProfileForm, setEditProfileForm] = useState({
    firstName: '',
    lastName: '',
    dob: '',
    gender: 'male',
    occupation: 'student',
    bio: '',
    smoking: 'never',
    drinking: 'never',
    sleepSchedule: 'flexible',
    diet: 'anything',
    cleanliness: 'very_clean',
    visitorPolicy: 'flexible',
    roommateGenderPref: 'any',
  });

  const [editRoomForm, setEditRoomForm] = useState({
    roomType: 'private_bedroom',
    monthlyRent: '',
    location: '',
    coordinates: null as Coordinates | null,
    capacity: '1',
    availabilityNotes: '',
    description: '',
    amenities: [] as string[],
    imagesBase64: [] as string[],
  });

  const [editSeekerForm, setEditSeekerForm] = useState({
    preferredLocation: '',
    maxBudget: '',
    roomTypePreference: 'any',
    requiredAmenities: [] as string[],
  });

  useEffect(() => {
    if (!user?.id) return;
    const userId = user.id;
    let active = true;

    async function loadAllProfileData() {
      try {
        const profileData = await onboardingService.getUserProfile(userId);
        if (!active) return;
        if (profileData) {
          setUserProfile({
            firstName: profileData.firstName || user?.firstName || '',
            lastName: profileData.lastName || user?.lastName || '',
            email: profileData.email || user?.email || '',
            dob: profileData.dob || '',
            gender: profileData.gender || 'male',
            occupation: profileData.occupation || 'student',
            bio: profileData.bio || '',
            role: profileData.role || 'seeker',
            identityVerified: Boolean(profileData.identityVerified),
            selfieUrl: profileData.selfieUrl || '',
            idCardUrl: profileData.idCardUrl || '',
          });
        }

        // Fetch Lifestyle
        try {
          const ls = await onboardingService.getLifestyle(userId);
          if (active && ls) {
            setLifestyle({
              smoking: ls.smoking || 'never',
              drinking: ls.drinking || 'never',
              sleepSchedule: ls.sleepSchedule || 'flexible',
              diet: ls.diet || 'anything',
              cleanliness: ls.cleanliness || 'very_clean',
              visitorPolicy: ls.visitorPolicy || 'flexible',
              roommateGenderPref: ls.roommateGenderPref || 'any',
            });
          }
        } catch {
          // Ignored if not found
        }

        // Fetch Room if Host, or Seeker Preference if Seeker
        const currentRole = profileData?.role || user?.role;
        if (currentRole === 'host') {
          const roomsList = await onboardingService.getRooms(userId);
          if (active && roomsList && roomsList.length > 0) {
            setRoom(roomsList[0]);
          }
        } else if (currentRole === 'seeker') {
          const seekerData = await onboardingService.getSeekerPreferences(userId);
          if (active && seekerData) {
            const singlePref = Array.isArray(seekerData)
              ? (seekerData.length > 0 ? seekerData[0] : null)
              : seekerData;
            setSeekerPref(singlePref);
          }
        }
      } catch (err) {
        if (active) toast.error(`Failed to load profile data: ${getErrorMessage(err)}`);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAllProfileData();

    return () => {
      active = false;
    };
  }, [user?.id, refreshKey]);

  // Open Profile Edit Modal
  const openEditProfile = () => {
    setProfileDobError(null);
    setEditProfileForm({
      firstName: userProfile.firstName,
      lastName: userProfile.lastName,
      dob: userProfile.dob,
      gender: userProfile.gender || 'male',
      occupation: userProfile.occupation || 'student',
      bio: userProfile.bio,
      smoking: lifestyle.smoking,
      drinking: lifestyle.drinking,
      sleepSchedule: lifestyle.sleepSchedule,
      diet: lifestyle.diet,
      cleanliness: lifestyle.cleanliness,
      visitorPolicy: lifestyle.visitorPolicy,
      roommateGenderPref: lifestyle.roommateGenderPref,
    });
    setIsEditProfileOpen(true);
  };

  const handleProfileUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    if (editProfileForm.dob) {
      const dobErr = validateDob(editProfileForm.dob);
      if (dobErr) {
        setProfileDobError(dobErr);
        toast.error(dobErr);
        return;
      }
    }
    try {
      setSubmitting(true);
      // Update User Profile fields
      await onboardingService.updateProfile(user.id, {
        dob: editProfileForm.dob,
        gender: editProfileForm.gender,
        occupation: editProfileForm.occupation,
        bio: editProfileForm.bio,
      });

      // Update Lifestyle
      await onboardingService.saveLifestyle({
        userId: user.id,
        smoking: editProfileForm.smoking,
        drinking: editProfileForm.drinking,
        sleepSchedule: editProfileForm.sleepSchedule,
        diet: editProfileForm.diet,
        cleanliness: editProfileForm.cleanliness,
        visitorPolicy: editProfileForm.visitorPolicy,
        roommateGenderPref: editProfileForm.roommateGenderPref,
      });

      toast.success("Profile updated successfully!");
      setIsEditProfileOpen(false);
      fetchProfileData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  // Open Room Edit Modal
  const openEditRoom = () => {
    if (room) {
      setEditRoomForm({
        roomType: room.roomType || 'private_bedroom',
        monthlyRent: String(room.monthlyRent || ''),
        location: room.location || '',
        coordinates: room.coordinates || null,
        capacity: String(room.capacity || '1'),
        availabilityNotes: room.availabilityNotes || '',
        description: room.description || '',
        amenities: room.amenities || [],
        imagesBase64: [],
      });
    } else {
      setEditRoomForm({
        roomType: 'private_bedroom',
        monthlyRent: '',
        location: '',
        coordinates: null,
        capacity: '1',
        availabilityNotes: '',
        description: '',
        amenities: [],
        imagesBase64: [],
      });
    }
    setIsEditRoomOpen(true);
  };

  const handleRoomUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;

    // Validate with Zod
    const roomValidation = roomSchema.safeParse({
      roomType: editRoomForm.roomType,
      monthlyRent: editRoomForm.monthlyRent,
      location: editRoomForm.location,
      capacity: editRoomForm.capacity,
      availabilityNotes: editRoomForm.availabilityNotes,
      amenities: editRoomForm.amenities,
      description: editRoomForm.description,
      imagesBase64: editRoomForm.imagesBase64,
    });
    if (!roomValidation.success) {
      toast.error(roomValidation.error.issues[0]?.message || "Invalid room listing details.");
      return;
    }

    try {
      setSubmitting(true);
      await onboardingService.createRoom({
        hostId: user.id,
        roomType: roomValidation.data.roomType,
        monthlyRent: roomValidation.data.monthlyRent,
        location: roomValidation.data.location,
        coordinates: editRoomForm.coordinates || undefined,
        capacity: roomValidation.data.capacity,
        availabilityNotes: roomValidation.data.availabilityNotes || '',
        amenities: roomValidation.data.amenities || [],
        images: room?.images || [],
        imagesBase64: roomValidation.data.imagesBase64,
        description: roomValidation.data.description,
      });

      toast.success("Room listing updated successfully!");
      if (user?.role === "none") {
        updateUser({ role: "host" });
      }
      setIsEditRoomOpen(false);
      fetchProfileData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  // Replace Profile Picture Handler
  const handleProfilePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;
    try {
      toast.info("Uploading profile photo...");
      const compressed = await compressImage(file, 800, 800, 0.8);
      await onboardingService.updateProfile(user.id, { selfieBase64: compressed });
      toast.success("Profile photo updated successfully!");
      fetchProfileData();
    } catch (err) {
      toast.error(`Failed to update profile photo: ${getErrorMessage(err)}`);
    }
  };

  // Room Gallery Photo Direct Handlers
  const handleRemoveRoomPhoto = async (photoUrlToRemove: string) => {
    if (!user?.id || !room) return;
    try {
      const updatedImages = (room.images || []).filter((img) => img !== photoUrlToRemove);
      toast.info("Removing photo...");
      await onboardingService.createRoom({
        hostId: user.id,
        roomType: room.roomType,
        monthlyRent: room.monthlyRent,
        location: room.location,
        capacity: room.capacity,
        availabilityNotes: room.availabilityNotes,
        amenities: room.amenities,
        description: room.description,
        images: updatedImages,
      });
      toast.success("Photo removed successfully!");
      fetchProfileData();
    } catch (err) {
      toast.error(`Failed to remove photo: ${getErrorMessage(err)}`);
    }
  };

  const handleAddRoomPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !user?.id || !room) return;
    try {
      toast.info("Uploading room photo(s)...");
      const newBase64List: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (file) {
          const compressed = await compressImage(file);
          newBase64List.push(compressed);
        }
      }
      await onboardingService.createRoom({
        hostId: user.id,
        roomType: room.roomType,
        monthlyRent: room.monthlyRent,
        location: room.location,
        capacity: room.capacity,
        availabilityNotes: room.availabilityNotes,
        amenities: room.amenities,
        description: room.description,
        images: room.images || [],
        imagesBase64: newBase64List,
      });
      toast.success("Room photo(s) added successfully!");
      fetchProfileData();
    } catch (err) {
      toast.error(`Failed to upload photo(s): ${getErrorMessage(err)}`);
    }
  };

  // Switch Role Confirmation Modal Handler
  const [switchingRole, setSwitchingRole] = useState(false);
  const [isRoleSwitchModalOpen, setIsRoleSwitchModalOpen] = useState(false);
  const [showHostPremiumOfferModal, setShowHostPremiumOfferModal] = useState(false);

  const handleOpenRoleSwitchModal = () => {
    setIsRoleSwitchModalOpen(true);
  };

  const executeRoleSwitch = async () => {
    if (!user?.id) return;
    const targetRole = userProfile.role === 'host' ? 'seeker' : 'host';
    try {
      setSwitchingRole(true);
      setIsRoleSwitchModalOpen(false);
      toast.info(`Switching active role to ${targetRole === 'host' ? 'Room Host' : 'Room Seeker'}...`);
      await onboardingService.updateRole(user.id, targetRole);
      updateUser({ role: targetRole });

      setUserProfile((prev) => ({ ...prev, role: targetRole }));
      toast.success(
        `Role switched to ${targetRole === 'host' ? 'Room Host' : 'Room Seeker'}! Your previous post has been hidden.`
      );
      if (targetRole === 'host') {
        setShowHostPremiumOfferModal(true);
        if (!room) {
          openEditRoom();
        }
      }
      fetchProfileData();
    } catch (err) {
      toast.error(`Failed to switch role: ${getErrorMessage(err)}`);
    } finally {
      setSwitchingRole(false);
    }
  };

  // Open Seeker Edit Modal
  const openEditSeeker = () => {
    if (seekerPref) {
      setEditSeekerForm({
        preferredLocation: seekerPref.preferredLocation || '',
        maxBudget: String(seekerPref.maxBudget || ''),
        roomTypePreference: seekerPref.roomTypePreference || 'any',
        requiredAmenities: seekerPref.requiredAmenities || [],
      });
    }
    setIsEditSeekerOpen(true);
  };

  useEffect(() => {
    if (!loading) {
      if (location.state?.openAddListing || location.state?.openEditRoom) {
        openEditRoom();
      } else if (location.state?.openEditSeeker) {
        openEditSeeker();
      }
    }
  }, [loading, location.state]);

  const handleSeekerUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;

    // Validate with Zod
    const seekerValidation = seekerPreferenceSchema.safeParse({
      preferredLocation: editSeekerForm.preferredLocation,
      maxBudget: editSeekerForm.maxBudget,
      roomTypePreference: editSeekerForm.roomTypePreference,
      requiredAmenities: editSeekerForm.requiredAmenities,
    });
    if (!seekerValidation.success) {
      toast.error(seekerValidation.error.issues[0]?.message || "Invalid seeker search preferences.");
      return;
    }

    try {
      setSubmitting(true);
      await onboardingService.saveSeekerPreferences({
        userId: user.id,
        preferredLocation: seekerValidation.data.preferredLocation,
        maxBudget: seekerValidation.data.maxBudget,
        roomTypePreference: seekerValidation.data.roomTypePreference || 'any',
        requiredAmenities: seekerValidation.data.requiredAmenities || [],
      });

      toast.success("Seeker search preferences updated successfully!");
      setIsEditSeekerOpen(false);
      fetchProfileData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoomImagesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const maxFiles = Math.min(files.length, 5 - editRoomForm.imagesBase64.length);
    const newImages: string[] = [];

    for (let i = 0; i < maxFiles; i++) {
      const file = files[i];
      if (file) {
        try {
          const compressed = await compressImage(file);
          newImages.push(compressed);
        } catch {
          // Fallback
        }
      }
    }
    setEditRoomForm((prev) => ({
      ...prev,
      imagesBase64: [...prev.imagesBase64, ...newImages],
    }));
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setChangePasswordError(null);

    const { currentPassword, newPassword, confirmPassword } = changePasswordForm;

    // Validate with Zod
    const passwordValidation = changePasswordSchema.safeParse({
      currentPassword: currentPassword.trim() ? currentPassword : undefined,
      newPassword,
      confirmPassword,
    });

    if (!passwordValidation.success) {
      const errMsg = passwordValidation.error.issues[0]?.message || 'Invalid password data.';
      setChangePasswordError(errMsg);
      return;
    }

    try {
      setIsChangingPassword(true);
      await onboardingService.changePassword(user.id, {
        currentPassword: currentPassword.trim() ? currentPassword : undefined,
        newPassword,
        confirmPassword,
      });

      toast.success('Password changed successfully!');
      setIsChangePasswordOpen(false);
      setChangePasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      const msg = getErrorMessage(err);
      setChangePasswordError(msg);
      toast.error(msg);
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Top Banner Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            User Profile & Account
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage your personal profile, lifestyle preferences, identity verification, and role settings
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleOpenRoleSwitchModal}
            disabled={switchingRole}
            leftIcon={
              userProfile.role === 'host' ? (
                <UserCheck className="h-4 w-4 text-emerald-600" />
              ) : (
                <Home className="h-4 w-4 text-teal-600" />
              )
            }
          >
            {userProfile.role === 'host' ? 'Switch to Room Seeker' : 'Switch to Room Host'}
          </Button>

          <Button variant="outline" size="sm" leftIcon={<Edit3 className="h-4 w-4" />} onClick={openEditProfile}>
            Edit Profile
          </Button>
        </div>
      </div>

      {loading && (
        <div className="p-3 text-center bg-emerald-50 text-emerald-800 text-xs rounded-xl">
          Updating latest profile details...
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'overview'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <LayoutDashboard className="h-4 w-4" />
          <span>Dashboard Overview</span>
          {pendingReceivedCount > 0 && (
            <span className="h-4 min-w-4 px-1 rounded-full bg-rose-500 text-white text-[10px] flex items-center justify-center font-bold">
              {pendingReceivedCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'profile'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <User className="h-4 w-4" />
          <span>Profile & Preferences</span>
        </button>
      </div>

      {/* 1. OVERVIEW TAB: Dashboard Metrics, Roommate, Connection Requests & Active Listing */}
      {activeTab === 'overview' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Active Tenancy & Roommate Banner (if any) */}
          {activeRoommate && (
            <YourRoommateSection
              roommate={activeRoommate}
              onAgreementEnded={() => {
                agreementService.getActiveRoommate().then(setActiveRoommate).catch(() => {});
              }}
            />
          )}

          {/* Metric Cards Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              label={userProfile.role === 'host' ? 'Verified Seekers' : 'Verified Hosts'}
              value={verifiedCount}
            />
            <MetricCard label="Connected" value={connectedCount} />
            <MetricCard label="Pending Requests" value={pendingReceivedCount} />
            <MetricCard label="Sent Interests" value={sentInterests.length} />
          </div>

          {/* Split 2-Column: Left = Connection Requests, Right = Active Listing */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Column: Recent Received & Sent Requests */}
            <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Heart className="h-4 w-4 text-rose-500 fill-rose-500" /> Connection Requests
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Manage incoming requests and sent roommate connections.
                  </p>
                </div>
                {(receivedInterests.length > 0 || sentInterests.length > 0) && (
                  <button
                    type="button"
                    onClick={() => setShowAllInterestsModal(true)}
                    className="text-xs font-bold text-slate-900 hover:text-emerald-600 transition-colors cursor-pointer"
                  >
                    View All ({receivedInterests.length + sentInterests.length})
                  </button>
                )}
              </div>

              {receivedInterests.filter((i) => i.status === 'pending').length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                  <Heart className="h-8 w-8 text-slate-200 mx-auto" />
                  <p>No pending received requests at the moment.</p>
                  {sentInterests.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAllInterestsModal(true)}
                      className="text-xs font-semibold text-slate-900 hover:underline pt-1 inline-block cursor-pointer"
                    >
                      View {sentInterests.length} sent interest{sentInterests.length > 1 ? 's' : ''}
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {receivedInterests
                    .filter((i) => i.status === 'pending')
                    .slice(0, 3)
                    .map((item) => {
                      const senderName = item.sender
                        ? `${item.sender.firstName} ${item.sender.lastName || ''}`.trim()
                        : 'Interested User';
                      return (
                        <div
                          key={item.id}
                          className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {item.sender?.selfieUrl ? (
                              <img
                                src={item.sender.selfieUrl}
                                alt={senderName}
                                className="h-9 w-9 rounded-full object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="h-9 w-9 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center shrink-0">
                                {senderName.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="truncate">
                              <p className="font-bold text-slate-900 truncate">{senderName}</p>
                              <p className="text-[11px] text-slate-400 truncate">
                                Interested in your {item.targetType === 'room' ? 'Room' : 'Preference'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={processingId === item.id}
                              onClick={() => acceptInterest(item.id)}
                              className="py-1 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition cursor-pointer"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              disabled={processingId === item.id}
                              onClick={() => declineInterest(item.id)}
                              className="py-1 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 text-slate-600 font-semibold text-xs transition cursor-pointer"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Right Column: Active Listing / Preference Card */}
            <div className="space-y-4">
              {userProfile.role === 'host' ? (
                room ? (
                  <ActiveListingCard
                    title={room.title || room.roomType.replace(/_/g, ' ')}
                    subtitle={`${room.location} • ₹${room.monthlyRent.toLocaleString('en-IN')}/mo • ${
                      (room.availableSlots ?? 0) > 0
                        ? `${room.availableSlots} slot${(room.availableSlots ?? 0) > 1 ? 's' : ''} available`
                        : 'Fully Occupied'
                    }`}
                    imageUrl={room.images?.[0]}
                    fallbackInitial={userProfile.firstName || 'H'}
                    badgeText={room.isActive === false || (room.availableSlots ?? 0) <= 0 ? 'Inactive' : 'Active'}
                    isActive={room.isActive !== false && (room.availableSlots ?? 0) > 0}
                    buttonText="Manage Room Details"
                    onManage={() => {
                      setActiveTab('profile');
                      openEditRoom();
                    }}
                  />
                ) : (
                  <ActiveListingCard
                    title="No Active Listing"
                    subtitle="You haven't listed any room yet. Add one to receive roommate requests."
                    badgeText="Inactive"
                    isActive={false}
                    buttonText="Add Room Listing"
                    onManage={() => {
                      setActiveTab('profile');
                      openEditRoom();
                    }}
                  />
                )
              ) : seekerPref ? (
                <ActiveListingCard
                  title={seekerPref.roomTypePreference.replace(/_/g, ' ')}
                  subtitle={`${seekerPref.preferredLocation} • Max Budget ₹${seekerPref.maxBudget.toLocaleString('en-IN')}/mo`}
                  imageUrl={userProfile.selfieUrl}
                  fallbackInitial={userProfile.firstName || 'S'}
                  badgeText={seekerPref.isActive === false ? 'Inactive' : 'Active'}
                  isActive={seekerPref.isActive !== false}
                  buttonText="Manage Preferences"
                  onManage={() => {
                    setActiveTab('profile');
                    openEditSeeker();
                  }}
                />
              ) : (
                <ActiveListingCard
                  title="No Active Preference"
                  subtitle="Set your room preferences so compatible hosts can find you."
                  badgeText="Inactive"
                  isActive={false}
                  buttonText="Add Search Preference"
                  onManage={() => {
                    setActiveTab('profile');
                    openEditSeeker();
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. PROFILE & PREFERENCES TAB */}
      {activeTab === 'profile' && (
        <>
          {/* Main Profile Layout */}
          {userProfile.role === 'host' ? (
        /* HOST LAYOUT: Left side Personal Details, Right side Room Details */
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Left Column: Personal Profile & Verification */}
          <div className="space-y-6 lg:col-span-1">
            {/* Identity Card */}
            <Card className="p-6 text-center space-y-4 border border-slate-200 shadow-sm">
              <div className="relative inline-block mx-auto group">
                {userProfile.selfieUrl ? (
                  <img
                    src={userProfile.selfieUrl}
                    alt={userProfile.firstName}
                    className="h-28 w-28 rounded-full object-cover border-4 border-emerald-500 shadow"
                  />
                ) : (
                  <div className="h-28 w-28 rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 text-white font-bold text-3xl flex items-center justify-center border-4 border-emerald-500 shadow">
                    {userProfile.firstName ? userProfile.firstName[0].toUpperCase() : 'U'}
                  </div>
                )}

                <label
                  htmlFor="host-profile-image-upload"
                  className="absolute bottom-0 right-0 bg-emerald-600 hover:bg-emerald-700 text-white p-2 rounded-full shadow-lg border-2 border-white cursor-pointer transition-all hover:scale-110 flex items-center justify-center"
                  title="Change profile photo"
                >
                  <Camera className="w-4 h-4" />
                  <input
                    id="host-profile-image-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleProfilePhotoUpload}
                  />
                </label>
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {userProfile.firstName} {userProfile.lastName}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{userProfile.email}</p>
              </div>

              {/* Verification & Role Badges */}
              <div className="flex items-center justify-center gap-2 pt-1">
                {/* STRICT VERIFICATION STATUS BADGE */}
                {userProfile.identityVerified ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                    <XCircle className="h-3.5 w-3.5 text-amber-600" />
                    Not Verified
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleOpenRoleSwitchModal}
                  disabled={switchingRole}
                  className="inline-flex items-center gap-1 rounded-full bg-teal-50 hover:bg-teal-100 px-3 py-1 text-xs font-semibold text-teal-800 border border-teal-200 capitalize transition cursor-pointer"
                  title="Click to switch role to Seeker"
                >
                  <Home className="h-3.5 w-3.5 text-teal-600" />
                  <span>Role: Host (Click to Switch)</span>
                </button>
              </div>
            </Card>

            {/* Personal Profile Details Card */}
            <Card className="p-5 space-y-4 border border-slate-200 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                Personal Information
              </h3>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" /> Date of Birth
                  </span>
                  <span className="font-semibold text-slate-800">{userProfile.dob || 'Not specified'}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-slate-400" /> Gender
                  </span>
                  <span className="font-semibold text-slate-800 capitalize">{userProfile.gender || 'Not specified'}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-slate-400" /> Occupation
                  </span>
                  <span className="font-semibold text-slate-800 capitalize">{(userProfile.occupation || '').replace('_', ' ') || 'Not specified'}</span>
                </div>

                {userProfile.bio && (
                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-slate-500 block mb-1 font-medium">Bio</span>
                    <p className="text-slate-700 leading-relaxed italic bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                      "{userProfile.bio}"
                    </p>
                  </div>
                )}
              </div>
            </Card>

            {/* Lifestyle & Living Habits */}
            <Card className="p-5 space-y-3 border border-slate-200 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                Lifestyle & Living Habits
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block text-[10px]">Smoking</span>
                  <span className="font-semibold text-slate-800 capitalize">{lifestyle.smoking || 'never'}</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block text-[10px]">Drinking</span>
                  <span className="font-semibold text-slate-800 capitalize">{lifestyle.drinking || 'never'}</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block text-[10px]">Sleep Schedule</span>
                  <span className="font-semibold text-slate-800 capitalize">{(lifestyle.sleepSchedule || '').replace('_', ' ') || 'flexible'}</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block text-[10px]">Diet</span>
                  <span className="font-semibold text-slate-800 capitalize">{(lifestyle.diet || '').replace('_', ' ') || 'anything'}</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block text-[10px]">Cleanliness</span>
                  <span className="font-semibold text-slate-800 capitalize">{(lifestyle.cleanliness || '').replace('_', ' ') || 'very clean'}</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block text-[10px]">Visitor Policy</span>
                  <span className="font-semibold text-slate-800 capitalize">{(lifestyle.visitorPolicy || '').replace('_', ' ') || 'flexible'}</span>
                </div>
              </div>
            </Card>
            {/* Account Security Card */}
            <Card className="p-5 space-y-4 border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Lock className="h-4 w-4 text-emerald-600" /> Account Security
                </h3>
              </div>
              <p className="text-xs text-slate-500">
                Keep your account secure with a strong and updated password.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="w-full text-xs font-semibold justify-center"
                leftIcon={<Lock className="h-3.5 w-3.5" />}
                onClick={() => {
                  setChangePasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
                  setChangePasswordError(null);
                  setIsChangePasswordOpen(true);
                }}
              >
                Change Password
              </Button>
            </Card>
          </div>

          {/* Right Column: Host Room Details */}
          <div className="space-y-6 lg:col-span-2">
            <Card className="p-6 space-y-6 border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                      <Home className="h-5 w-5 text-emerald-600" />
                      Host Room Listing Details
                    </h2>
                    {userProfile.role === 'host' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        Active Listing
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                        Listing Inactive (Disabled)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">Property information visible to potential room seekers</p>
                </div>

                <Button size="sm" variant="outline" leftIcon={<Edit3 className="h-4 w-4" />} onClick={openEditRoom}>
                  Edit Room
                </Button>
              </div>

              {room ? (
                <div className="space-y-6">
                  {/* Room Photos Gallery */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-xs font-bold text-slate-700">Room Gallery Photos</h3>
                      <span className="text-[11px] font-medium text-slate-400">
                        {room.images?.length || 0} photo(s) uploaded
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {/* Existing Room Photos with Remove button overlay */}
                      {room.images && room.images.map((img, i) => (
                        <div
                          key={i}
                          className="relative group aspect-video rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-slate-900"
                        >
                          <img
                            src={img}
                            alt={`Room photo ${i + 1}`}
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                          />
                          <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-black/80 via-black/40 to-transparent opacity-90 transition-opacity flex items-center justify-end">
                            <button
                              type="button"
                              onClick={() => handleRemoveRoomPhoto(img)}
                              className="inline-flex items-center gap-1 bg-red-600/90 hover:bg-red-600 text-white text-[11px] font-semibold px-2 py-1 rounded-md shadow transition-colors"
                              title="Remove photo"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      ))}

                      {/* '+' Add Photo Tile Button */}
                      <label
                        htmlFor="direct-add-room-photo-input"
                        className="aspect-video rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/70 hover:bg-slate-200/80 dark:bg-slate-800/70 dark:hover:bg-slate-700/80 backdrop-blur-sm flex flex-col items-center justify-center cursor-pointer transition-all hover:border-emerald-500 group p-2 text-center"
                        title="Add room photo"
                      >
                        <div className="h-9 w-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mb-1 group-hover:scale-110 transition-transform shadow-xs">
                          <Plus className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-bold text-slate-700 group-hover:text-emerald-700">Add Photo</span>
                        <span className="text-[10px] text-slate-400">Click to upload</span>
                        <input
                          id="direct-add-room-photo-input"
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={handleAddRoomPhotos}
                        />
                      </label>
                    </div>
                  </div>

                  {/* Room Key Information */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <Home className="h-3.5 w-3.5 text-emerald-600" /> Room Type
                      </span>
                      <p className="font-bold text-slate-900 capitalize text-base">
                        {(room.roomType || '').replace('_', ' ') || 'Private Bedroom'}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <DollarSign className="h-3.5 w-3.5 text-emerald-600" /> Monthly Rent
                      </span>
                      <p className="font-bold text-emerald-700 text-base">
                        ₹{room.monthlyRent} <span className="text-xs text-slate-500 font-normal">/month</span>
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-emerald-600" /> Location / City
                      </span>
                      <p className="font-bold text-slate-900 text-sm">
                        {room.location}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-emerald-600" /> Vacancy / Capacity
                      </span>
                      <p className="font-bold text-slate-900 text-sm">
                        {room.capacity} Person(s)
                        <span className="font-normal text-xs text-slate-500 ml-2">
                          ({room.availableSlots ?? room.capacity} open slot{(room.availableSlots ?? room.capacity) === 1 ? '' : 's'})
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Availability Notes */}
                  {room.availabilityNotes && (
                    <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-100 space-y-1">
                      <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-emerald-700" /> Appointment Visit Availability
                      </span>
                      <p className="text-xs text-emerald-800">
                        {room.availabilityNotes}
                      </p>
                    </div>
                  )}

                  {/* Amenities */}
                  <div>
                    <h3 className="text-xs font-bold text-slate-700 mb-2">Amenities Offered</h3>
                    <div className="flex flex-wrap gap-2">
                      {room.amenities && room.amenities.length > 0 ? (
                        room.amenities.map((a, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            {a.replace('_', ' ')}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">No specific amenities listed.</span>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  {room.description && (
                    <div>
                      <h3 className="text-xs font-bold text-slate-700 mb-1">Space Description</h3>
                      <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                        {room.description}
                      </p>
                    </div>
                  )}

                  {/* Property Location Map with Navigation */}
                  <div className="pt-2">
                    <HostLocationMap
                      location={room.location}
                      coordinates={room.coordinates}
                      hostName={`${userProfile.firstName} ${userProfile.lastName}`}
                      title="Property Location & Map Navigation"
                    />
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center text-slate-500 space-y-3">
                  <p className="text-sm">No room details listed yet.</p>
                  <Button size="sm" onClick={openEditRoom}>
                    Add Room Listing
                  </Button>
                </div>
              )}
            </Card>
          </div>
        </div>
      ) : (
        /* SEEKER LAYOUT: Personal Details & Search Preferences Cards */
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Left Column: Personal Profile & Verification */}
          <div className="space-y-6 lg:col-span-1">
            <Card className="p-6 text-center space-y-4 border border-slate-200 shadow-sm">
              <div className="relative inline-block mx-auto group">
                {userProfile.selfieUrl ? (
                  <img
                    src={userProfile.selfieUrl}
                    alt={userProfile.firstName}
                    className="h-28 w-28 rounded-full object-cover border-4 border-emerald-500 shadow"
                  />
                ) : (
                  <div className="h-28 w-28 rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 text-white font-bold text-3xl flex items-center justify-center border-4 border-emerald-500 shadow">
                    {userProfile.firstName ? userProfile.firstName[0].toUpperCase() : 'U'}
                  </div>
                )}

                <label
                  htmlFor="seeker-profile-image-upload"
                  className="absolute bottom-0 right-0 bg-emerald-600 hover:bg-emerald-700 text-white p-2 rounded-full shadow-lg border-2 border-white cursor-pointer transition-all hover:scale-110 flex items-center justify-center"
                  title="Change profile photo"
                >
                  <Camera className="w-4 h-4" />
                  <input
                    id="seeker-profile-image-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleProfilePhotoUpload}
                  />
                </label>
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {userProfile.firstName} {userProfile.lastName}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{userProfile.email}</p>
              </div>

              {/* Verification & Role Badges */}
              <div className="flex items-center justify-center gap-2 pt-1">
                {/* STRICT VERIFICATION STATUS BADGE */}
                {userProfile.identityVerified ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Verified
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                    <XCircle className="h-3.5 w-3.5 text-amber-600" />
                    Not Verified
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleOpenRoleSwitchModal}
                  disabled={switchingRole}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-50 hover:bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200 capitalize transition cursor-pointer"
                  title="Click to switch role to Host"
                >
                  <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Role: Seeker (Click to Switch)</span>
                </button>
              </div>
            </Card>

            <Card className="p-5 space-y-4 border border-slate-200 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                Personal Details
              </h3>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" /> Date of Birth
                  </span>
                  <span className="font-semibold text-slate-800">{userProfile.dob || 'Not specified'}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-slate-400" /> Gender
                  </span>
                  <span className="font-semibold text-slate-800 capitalize">{userProfile.gender || 'Not specified'}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-slate-400" /> Occupation
                  </span>
                  <span className="font-semibold text-slate-800 capitalize">{(userProfile.occupation || '').replace('_', ' ') || 'Not specified'}</span>
                </div>

                {userProfile.bio && (
                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-slate-500 block mb-1 font-medium">Bio</span>
                    <p className="text-slate-700 leading-relaxed italic bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                      "{userProfile.bio}"
                    </p>
                  </div>
                )}
              </div>
            </Card>

            {/* Account Security Card */}
            <Card className="p-5 space-y-4 border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Lock className="h-4 w-4 text-emerald-600" /> Account Security
                </h3>
              </div>
              <p className="text-xs text-slate-500">
                Keep your account secure with a strong and updated password.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="w-full text-xs font-semibold justify-center"
                leftIcon={<Lock className="h-3.5 w-3.5" />}
                onClick={() => {
                  setChangePasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
                  setChangePasswordError(null);
                  setIsChangePasswordOpen(true);
                }}
              >
                Change Password
              </Button>
            </Card>
          </div>

          {/* Right Column: Seeker Preferences & Lifestyle */}
          <div className="space-y-6 lg:col-span-2">
            <Card className="p-6 space-y-5 border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                      <UserCheck className="h-5 w-5 text-emerald-600" />
                      Home Search Preferences
                    </h2>
                    {userProfile.role === 'seeker' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        Active Seeking Post
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                        Post Inactive (Disabled)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">Your desired location, room budget, and required amenities</p>
                </div>

                <Button size="sm" variant="outline" leftIcon={<Edit3 className="h-4 w-4" />} onClick={openEditSeeker}>
                  Edit Search Preferences
                </Button>
              </div>

              {seekerPref ? (
                <div className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-emerald-600" /> Preferred Location
                      </span>
                      <p className="font-bold text-slate-900 text-sm">
                        {seekerPref.preferredLocation}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <DollarSign className="h-3.5 w-3.5 text-emerald-600" /> Max Monthly Budget
                      </span>
                      <p className="font-bold text-emerald-700 text-sm">
                        ₹{seekerPref.maxBudget} /mo
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <Home className="h-3.5 w-3.5 text-emerald-600" /> Room Type Pref
                      </span>
                      <p className="font-bold text-slate-900 capitalize text-sm">
                        {(seekerPref.roomTypePreference || '').replace('_', ' ') || 'Any'}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-slate-700 mb-2">Required Amenities</h3>
                    <div className="flex flex-wrap gap-2">
                      {seekerPref.requiredAmenities && seekerPref.requiredAmenities.length > 0 ? (
                        seekerPref.requiredAmenities.map((a, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            {(a || '').replace('_', ' ')}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">No specific required amenities selected.</span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center text-slate-500 space-y-3">
                  <p className="text-sm">No search preferences defined yet.</p>
                  <Button size="sm" onClick={openEditSeeker}>
                    Add Search Preferences
                  </Button>
                </div>
              )}
            </Card>

            {/* Lifestyle & Living Habits */}
            <Card className="p-6 space-y-4 border border-slate-200 shadow-sm">
              <h2 className="text-lg font-extrabold text-slate-900 border-b border-slate-100 pb-3">
                Living Habits & Lifestyle
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Smoking</span>
                  <span className="font-bold text-slate-800 capitalize mt-0.5 block">{lifestyle.smoking || 'never'}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Drinking</span>
                  <span className="font-bold text-slate-800 capitalize mt-0.5 block">{lifestyle.drinking || 'never'}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Sleep Schedule</span>
                  <span className="font-bold text-slate-800 capitalize mt-0.5 block">{(lifestyle.sleepSchedule || '').replace('_', ' ') || 'flexible'}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Diet</span>
                  <span className="font-bold text-slate-800 capitalize mt-0.5 block">{(lifestyle.diet || '').replace('_', ' ') || 'anything'}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Cleanliness</span>
                  <span className="font-bold text-slate-800 capitalize mt-0.5 block">{(lifestyle.cleanliness || '').replace('_', ' ') || 'very clean'}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Visitor Policy</span>
                  <span className="font-bold text-slate-800 capitalize mt-0.5 block">{(lifestyle.visitorPolicy || '').replace('_', ' ') || 'flexible'}</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}
        </>
      )}

      {/* EDIT PROFILE MODAL */}
      {isEditProfileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Edit Personal & Lifestyle Profile</h3>
              <button
                type="button"
                onClick={() => setIsEditProfileOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleProfileUpdateSubmit} className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="dob">Date of Birth</Label>
                  <Input
                    id="dob"
                    type="date"
                    min={MIN_DOB}
                    max={MAX_DOB}
                    required
                    value={editProfileForm.dob}
                    error={profileDobError || undefined}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditProfileForm({ ...editProfileForm, dob: val });
                      setProfileDobError(validateDob(val));
                    }}
                  />
                  {profileDobError && (
                    <p className="mt-1 text-xs text-rose-500">{profileDobError}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="gender">Gender</Label>
                  <select
                    id="gender"
                    value={editProfileForm.gender}
                    onChange={(e) => setEditProfileForm({ ...editProfileForm, gender: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <Label htmlFor="occupation">Occupation</Label>
                <select
                  id="occupation"
                  value={editProfileForm.occupation}
                  onChange={(e) => setEditProfileForm({ ...editProfileForm, occupation: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none"
                >
                  <option value="student">Student</option>
                  <option value="working_professional">Working Professional</option>
                  <option value="freelancer">Freelancer / Self-Employed</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <Label htmlFor="bio">Short Bio</Label>
                <textarea
                  id="bio"
                  rows={2}
                  value={editProfileForm.bio}
                  onChange={(e) => setEditProfileForm({ ...editProfileForm, bio: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none resize-none"
                />
              </div>

              <div className="border-t border-slate-100 pt-3">
                <h4 className="font-bold text-slate-800 mb-2">Lifestyle Habits</h4>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="smoking">Smoking</Label>
                    <select
                      id="smoking"
                      value={editProfileForm.smoking}
                      onChange={(e) => setEditProfileForm({ ...editProfileForm, smoking: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 p-2 text-xs"
                    >
                      <option value="never">Never</option>
                      <option value="socially">Socially</option>
                      <option value="regularly">Regularly</option>
                    </select>
                  </div>

                  <div>
                    <Label htmlFor="drinking">Drinking</Label>
                    <select
                      id="drinking"
                      value={editProfileForm.drinking}
                      onChange={(e) => setEditProfileForm({ ...editProfileForm, drinking: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 p-2 text-xs"
                    >
                      <option value="never">Never</option>
                      <option value="socially">Socially</option>
                      <option value="regularly">Regularly</option>
                    </select>
                  </div>

                  <div>
                    <Label htmlFor="sleepSchedule">Sleep Schedule</Label>
                    <select
                      id="sleepSchedule"
                      value={editProfileForm.sleepSchedule}
                      onChange={(e) => setEditProfileForm({ ...editProfileForm, sleepSchedule: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 p-2 text-xs"
                    >
                      <option value="early_bird">Early Bird</option>
                      <option value="night_owl">Night Owl</option>
                      <option value="flexible">Flexible</option>
                    </select>
                  </div>

                  <div>
                    <Label htmlFor="cleanliness">Cleanliness</Label>
                    <select
                      id="cleanliness"
                      value={editProfileForm.cleanliness}
                      onChange={(e) => setEditProfileForm({ ...editProfileForm, cleanliness: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 p-2 text-xs"
                    >
                      <option value="very_clean">Very Clean</option>
                      <option value="moderate">Moderate</option>
                      <option value="relaxed">Relaxed</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditProfileOpen(false)}
                  className="w-1/2"
                >
                  Cancel
                </Button>
                <Button type="submit" className="w-1/2" isLoading={submitting}>
                  Save Changes
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT ROOM MODAL */}
      {isEditRoomOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Edit Host Room Listing</h3>
              <button
                type="button"
                onClick={() => setIsEditRoomOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRoomUpdateSubmit} className="space-y-4 text-xs">
              <div>
                <Label htmlFor="roomType">Room Type</Label>
                <select
                  id="roomType"
                  value={editRoomForm.roomType}
                  onChange={(e) => setEditRoomForm({ ...editRoomForm, roomType: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 shadow-sm"
                >
                  <option value="private_bedroom">Private Bedroom</option>
                  <option value="shared_room">Shared Bedroom</option>
                  <option value="apartment">Full Apartment</option>
                  <option value="studio">Studio Apartment</option>
                  <option value="penthouse">Penthouse</option>
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="monthlyRent">Monthly Rent (₹)</Label>
                  <Input
                    id="monthlyRent"
                    type="number"
                    min="500"
                    required
                    value={editRoomForm.monthlyRent}
                    onChange={(e) => setEditRoomForm({ ...editRoomForm, monthlyRent: e.target.value })}
                  />
                </div>

                <div>
                  <Label htmlFor="capacity">Capacity / Vacant Count</Label>
                  <Input
                    id="capacity"
                    type="number"
                    min="1"
                    max="50"
                    value={editRoomForm.capacity}
                    onChange={(e) => setEditRoomForm({ ...editRoomForm, capacity: e.target.value })}
                  />
                </div>
              </div>

              {/* Location & Map Coordinates Picker */}
              <LocationCoordinatePicker
                location={editRoomForm.location}
                onLocationChange={(loc) => setEditRoomForm((prev) => ({ ...prev, location: loc }))}
                coordinates={editRoomForm.coordinates}
                onCoordinatesChange={(coords) => setEditRoomForm((prev) => ({ ...prev, coordinates: coords }))}
              />

              <div>
                <Label htmlFor="availabilityNotes">Visit Slot Availability</Label>
                <Input
                  id="availabilityNotes"
                  type="text"
                  value={editRoomForm.availabilityNotes}
                  onChange={(e) => setEditRoomForm({ ...editRoomForm, availabilityNotes: e.target.value })}
                />
              </div>

              {/* Add Room Photos */}
              <div>
                <Label>Add More Photos (Optional)</Label>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {editRoomForm.imagesBase64.map((img, idx) => (
                    <div key={idx} className="relative h-16 w-16 rounded-lg overflow-hidden border border-slate-200">
                      <img src={img} alt="Preview" className="h-full w-full object-cover" />
                    </div>
                  ))}
                  {editRoomForm.imagesBase64.length < 5 && (
                    <label className="flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 bg-slate-50 hover:bg-emerald-50 text-slate-400">
                      <Upload className="h-4 w-4" />
                      <span className="text-[9px] text-emerald-700">Add</span>
                      <input type="file" accept="image/*" multiple onChange={handleRoomImagesChange} className="hidden" />
                    </label>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="description">Space Description</Label>
                <textarea
                  id="description"
                  rows={2}
                  value={editRoomForm.description}
                  onChange={(e) => setEditRoomForm({ ...editRoomForm, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 shadow-sm resize-none"
                />
              </div>

              <div className="flex gap-2 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditRoomOpen(false)}
                  className="w-1/2"
                >
                  Cancel
                </Button>
                <Button type="submit" className="w-1/2" isLoading={submitting}>
                  Save Room Listing
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT SEEKER PREFERENCES MODAL */}
      {isEditSeekerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Edit Search Preferences</h3>
              <button
                type="button"
                onClick={() => setIsEditSeekerOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSeekerUpdateSubmit} className="space-y-4 text-xs">
              <div>
                <Label htmlFor="preferredLocation">Preferred City / Location</Label>
                <Input
                  id="preferredLocation"
                  type="text"
                  required
                  value={editSeekerForm.preferredLocation}
                  onChange={(e) => setEditSeekerForm({ ...editSeekerForm, preferredLocation: e.target.value })}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="maxBudget">Max Monthly Budget (₹)</Label>
                  <Input
                    id="maxBudget"
                    type="number"
                    min="500"
                    required
                    value={editSeekerForm.maxBudget}
                    onChange={(e) => setEditSeekerForm({ ...editSeekerForm, maxBudget: e.target.value })}
                  />
                </div>

                <div>
                  <Label htmlFor="roomTypePreference">Room Preference</Label>
                  <select
                    id="roomTypePreference"
                    value={editSeekerForm.roomTypePreference}
                    onChange={(e) => setEditSeekerForm({ ...editSeekerForm, roomTypePreference: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 shadow-sm"
                  >
                    <option value="any">Any Room Type</option>
                    <option value="private_bedroom">Private Bedroom</option>
                    <option value="shared_room">Shared Bedroom</option>
                    <option value="apartment">Full Apartment</option>
                    <option value="studio">Studio Apartment</option>
                  </select>
                </div>
              </div>

              <div>
                <Label>Required Amenities</Label>
                <div className="mt-1.5 grid grid-cols-2 gap-2 text-[11px]">
                  {AMENITY_OPTIONS.map((a) => {
                    const isChecked = editSeekerForm.requiredAmenities.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() =>
                          setEditSeekerForm((prev) => ({
                            ...prev,
                            requiredAmenities: isChecked
                              ? prev.requiredAmenities.filter((item) => item !== a.id)
                              : [...prev.requiredAmenities, a.id],
                          }))
                        }
                        className={`flex items-center gap-1.5 p-2 rounded-lg border text-left ${
                          isChecked ? 'bg-emerald-50 border-emerald-600 text-emerald-900 font-semibold' : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        {a.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-2 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditSeekerOpen(false)}
                  className="w-1/2"
                >
                  Cancel
                </Button>
                <Button type="submit" className="w-1/2" isLoading={submitting}>
                  Save Preferences
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM ROLE SWITCH MODAL */}
      {isRoleSwitchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-5 relative">
            <button
              type="button"
              onClick={() => setIsRoleSwitchModalOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Confirm Role Switch
                </h3>
                <p className="text-xs text-slate-500">
                  Switching active role from <span className="font-bold text-slate-800 capitalize">{userProfile.role}</span> to{' '}
                  <span className="font-bold text-emerald-700 capitalize">
                    {userProfile.role === 'host' ? 'Room Seeker' : 'Room Host'}
                  </span>
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-amber-50/80 border border-amber-200/80 p-4 text-xs text-amber-900 space-y-2 leading-relaxed">
              <p className="font-semibold">
                <strong>Notice:</strong> If you switch your role to{' '}
                <strong className="underline decoration-amber-500">
                  {userProfile.role === 'host' ? 'Room Seeker' : 'Room Host'}
                </strong>
                , your existing{' '}
                <strong className="underline decoration-amber-500">
                  {userProfile.role === 'host' ? 'Host Room Listing' : 'Room Seeker Search Preference'}
                </strong>{' '}
                post will be <strong className="text-red-700 font-extrabold">disabled and hidden</strong> from all other users until you switch your role back to{' '}
                <strong className="capitalize">{userProfile.role}</strong>.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsRoleSwitchModalOpen(false)}
                className="text-slate-600 border-slate-300 text-xs font-semibold"
              >
                Cancel
              </Button>

              <Button
                size="sm"
                disabled={switchingRole}
                onClick={executeRoleSwitch}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md"
              >
                {switchingRole ? 'Switching Role...' : 'Confirm & Switch Role'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* OPTIONAL HOST PREMIUM OFFER MODAL (Rule 2) */}
      {showHostPremiumOfferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200">
                <Crown className="w-6 h-6 fill-amber-500 text-amber-600" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Welcome to Host Mode!
                </h3>
                <p className="text-xs text-slate-500">
                  Optional Host Premium Membership
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs text-slate-600">
              <p className="font-semibold text-slate-900">
                Would you like to boost your room listings with Kuday Premium?
              </p>
              <ul className="space-y-1.5 pt-1">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Verified Host Badge on all your listings</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Top priority in seeker searches</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>100% refund within 3 days if unused</span>
                </li>
              </ul>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowHostPremiumOfferModal(false)}
                className="text-slate-600 border-slate-300 text-xs font-semibold"
              >
                Maybe Later
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setShowHostPremiumOfferModal(false);
                  navigate(ROUTES.MEMBERSHIP);
                }}
                className="bg-black hover:bg-slate-800 text-white text-xs font-bold shadow-md flex items-center gap-1.5"
              >
                <Crown className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                <span>Explore Premium</span>
              </Button>
            </div>
          </div>
        </div>
      )}
      {/* CHANGE PASSWORD MODAL */}
      {isChangePasswordOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-5 relative">
            <button
              type="button"
              onClick={() => setIsChangePasswordOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <Lock className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Change Password
                </h3>
                <p className="text-xs text-slate-500">
                  Update your account password to stay secure
                </p>
              </div>
            </div>

            <form onSubmit={handleChangePasswordSubmit} className="space-y-4">
              {changePasswordError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {changePasswordError}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="currentPassword">Current Password</Label>
                <PasswordInput
                  id="currentPassword"
                  name="currentPassword"
                  value={changePasswordForm.currentPassword}
                  onChange={(e) => {
                    setChangePasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }));
                    setChangePasswordError(null);
                  }}
                  placeholder="Enter current password (if set)"
                  autoComplete="current-password"
                />
                <p className="text-[11px] text-slate-400">
                  Leave blank if you registered via Google and have no password set.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="newPassword">New Password</Label>
                <PasswordInput
                  id="newPassword"
                  name="newPassword"
                  value={changePasswordForm.newPassword}
                  onChange={(e) => {
                    setChangePasswordForm((prev) => ({ ...prev, newPassword: e.target.value }));
                    setChangePasswordError(null);
                  }}
                  placeholder="Enter new password"
                  autoComplete="new-password"
                  required
                />
                <PasswordStrength password={changePasswordForm.newPassword} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <PasswordInput
                  id="confirmPassword"
                  name="confirmPassword"
                  value={changePasswordForm.confirmPassword}
                  onChange={(e) => {
                    setChangePasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }));
                    setChangePasswordError(null);
                  }}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsChangePasswordOpen(false)}
                  className="text-slate-600 border-slate-300 text-xs font-semibold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isChangingPassword}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md"
                >
                  {isChangingPassword ? 'Updating Password...' : 'Update Password'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ALL CONNECTION REQUESTS MODAL */}
      {showAllInterestsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-xl relative max-h-[85vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setShowAllInterestsModal(false)}
              className="absolute top-5 right-5 p-2 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Heart className="h-5 w-5 text-rose-500 fill-rose-500" /> Connection Requests
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Manage incoming and outgoing roommate connection requests.
              </p>
            </div>

            {/* Received Requests */}
            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Received ({receivedInterests.length})
              </h4>
              {receivedInterests.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">No incoming requests yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {receivedInterests.map((item) => {
                    const senderName = item.sender
                      ? `${item.sender.firstName} ${item.sender.lastName || ''}`.trim()
                      : 'A User';
                    const isConnected = item.status === 'accepted';

                    return (
                      <div
                        key={item.id}
                        className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {item.sender?.selfieUrl ? (
                              <img
                                src={item.sender.selfieUrl}
                                alt={senderName}
                                className="h-8 w-8 rounded-full object-cover border border-slate-200"
                              />
                            ) : (
                              <div className="h-8 w-8 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center">
                                {senderName.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <p className="font-bold text-slate-900">{senderName}</p>
                              <p className="text-[10px] text-slate-400 capitalize">
                                {item.sender?.role || 'User'} • Interested in your{' '}
                                {item.targetType === 'room' ? 'Room' : 'Profile'}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isConnected
                                ? 'bg-emerald-100 text-emerald-800'
                                : item.status === 'room_filled'
                                ? 'bg-slate-200 text-slate-700'
                                : item.status === 'declined'
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isConnected ? 'ACCEPTED' : item.status === 'room_filled' ? 'ROOM FILLED' : item.status.toUpperCase()}
                          </span>
                        </div>

                        {item.status === 'pending' && !isConnected && (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              disabled={processingId === item.id}
                              onClick={() => acceptInterest(item.id)}
                              className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Check className="h-3 w-3" /> Accept
                            </button>
                            <button
                              type="button"
                              disabled={processingId === item.id}
                              onClick={() => declineInterest(item.id)}
                              className="flex-1 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 text-slate-600 font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <X className="h-3 w-3" /> Decline
                            </button>
                          </div>
                        )}

                        {isConnected && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowAllInterestsModal(false);
                              if (item.sender?.id) {
                                navigate(ROUTES.MESSAGES, {
                                  state: {
                                    recipientId: item.sender.id,
                                    recipientName: senderName,
                                  },
                                });
                              } else {
                                navigate(ROUTES.MESSAGES);
                              }
                            }}
                            className="text-[11px] font-semibold text-slate-900 hover:underline flex items-center gap-1 pt-0.5 cursor-pointer"
                          >
                            <MessageSquare className="h-3 w-3 text-slate-700" />
                            Message in App
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Sent Requests */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Sent ({sentInterests.length})
              </h4>
              {sentInterests.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">No sent requests yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {sentInterests.map((item) => {
                    const receiverName = item.receiver
                      ? `${item.receiver.firstName} ${item.receiver.lastName || ''}`.trim()
                      : 'Community Match';
                    const isConnected = item.status === 'accepted';

                    return (
                      <div
                        key={item.id}
                        className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">{receiverName}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isConnected
                                ? 'bg-emerald-100 text-emerald-800'
                                : item.status === 'room_filled'
                                ? 'bg-slate-200 text-slate-700'
                                : item.status === 'declined'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isConnected ? 'ACCEPTED' : item.status === 'room_filled' ? 'ROOM FILLED' : item.status.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400">
                          Sent for {item.targetType === 'room' ? 'Room Listing' : 'Roommate Profile'}
                        </p>
                        {isConnected && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowAllInterestsModal(false);
                              if (item.receiver?.id) {
                                navigate(ROUTES.MESSAGES, {
                                  state: {
                                    recipientId: item.receiver.id,
                                    recipientName: receiverName,
                                  },
                                });
                              } else {
                                navigate(ROUTES.MESSAGES);
                              }
                            }}
                            className="text-[11px] font-semibold text-slate-900 hover:underline flex items-center gap-1 pt-0.5 cursor-pointer"
                          >
                            <MessageSquare className="h-3 w-3 text-slate-700" />
                            Message in App
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
