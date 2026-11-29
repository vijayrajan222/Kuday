import { useState, useEffect, useMemo } from 'react';
import {
  Tag,
  Plus,
  Percent,
  Calendar,
  Sparkles,
  Crown,
  FileCheck,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  Loader2,
  Clock,
  Layers,
  Search,
} from 'lucide-react';
import { offerService } from '@/services/offerService';
import type { Offer, CreateOfferPayload, OfferApplicableTo } from '@/types/offer.types';
import { toast } from '@/hooks/useToast';
import { getErrorMessage } from '@/utils/errorHandler';
import { offerSchema } from '@/shared/schema/offer/OfferSchema';

export default function AdminOffersPage() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'active' | 'inactive' | 'premium' | 'agreement'>('all');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formDiscount, setFormDiscount] = useState<number>(20);
  const [formApplicableTo, setFormApplicableTo] = useState<OfferApplicableTo>('all');
  const [formIsActive, setFormIsActive] = useState(true);
  const [formStartDate, setFormStartDate] = useState('');
  const [formEndDate, setFormEndDate] = useState('');

  const loadOffers = async () => {
    try {
      setLoading(true);
      const data = await offerService.getOffers();
      setOffers(data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load promotional offers.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOffers();
  }, []);

  const openCreateModal = () => {
    setEditingOffer(null);
    setFormName('');
    setFormDescription('');
    setFormDiscount(20);
    setFormApplicableTo('all');
    setFormIsActive(true);
    setFormStartDate('');
    setFormEndDate('');
    setIsModalOpen(true);
  };

  const openEditModal = (offer: Offer) => {
    setEditingOffer(offer);
    setFormName(offer.name);
    setFormDescription(offer.description || '');
    setFormDiscount(offer.discountPercentage);
    setFormApplicableTo(offer.applicableTo);
    setFormIsActive(offer.isActive);
    setFormStartDate(offer.startDate ? offer.startDate.split('T')[0] : '');
    setFormEndDate(offer.endDate ? offer.endDate.split('T')[0] : '');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingOffer(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate with Zod
    const offerValidation = offerSchema.safeParse({
      name: formName,
      description: formDescription,
      discountPercentage: formDiscount,
      applicableTo: formApplicableTo,
      isActive: formIsActive,
      startDate: formStartDate ? new Date(formStartDate).toISOString() : undefined,
      endDate: formEndDate ? new Date(formEndDate).toISOString() : undefined,
    });

    if (!offerValidation.success) {
      toast.error(offerValidation.error.issues[0]?.message || 'Please check offer form details.');
      return;
    }

    try {
      setSubmitting(true);
      const payload: CreateOfferPayload = {
        name: offerValidation.data.name,
        description: offerValidation.data.description || '',
        discountPercentage: offerValidation.data.discountPercentage,
        applicableTo: offerValidation.data.applicableTo,
        isActive: offerValidation.data.isActive,
        startDate: offerValidation.data.startDate,
        endDate: offerValidation.data.endDate,
      };

      if (editingOffer) {
        const updated = await offerService.updateOffer(editingOffer.id, payload);
        setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
        toast.success(`Offer "${updated.name}" updated successfully!`);
      } else {
        const created = await offerService.createOffer(payload);
        setOffers((prev) => [created, ...prev]);
        toast.success(`Offer "${created.name}" created successfully!`);
      }
      closeModal();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save offer.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (offer: Offer) => {
    try {
      setActionLoadingId(offer.id);
      const updated = await offerService.toggleOfferStatus(offer.id);
      setOffers((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      toast.success(
        `Offer "${updated.name}" is now ${updated.isActive ? 'Active' : 'Inactive'}.`
      );
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to toggle offer status.'));
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDelete = async (offer: Offer) => {
    if (!window.confirm(`Are you sure you want to delete offer "${offer.name}"?`)) {
      return;
    }

    try {
      setActionLoadingId(offer.id);
      await offerService.deleteOffer(offer.id);
      setOffers((prev) => prev.filter((o) => o.id !== offer.id));
      toast.success(`Offer "${offer.name}" deleted successfully.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete offer.'));
    } finally {
      setActionLoadingId(null);
    }
  };

  // Filtered offers
  const filteredOffers = useMemo(() => {
    return offers.filter((offer) => {
      // Search match
      const query = searchQuery.toLowerCase().trim();
      if (
        query &&
        !offer.name.toLowerCase().includes(query) &&
        !(offer.description || '').toLowerCase().includes(query)
      ) {
        return false;
      }

      // Filter category
      if (filterType === 'active') return offer.isActive;
      if (filterType === 'inactive') return !offer.isActive;
      if (filterType === 'premium') return offer.applicableTo === 'premium' || offer.applicableTo === 'all';
      if (filterType === 'agreement') return offer.applicableTo === 'agreement' || offer.applicableTo === 'all';

      return true;
    });
  }, [offers, searchQuery, filterType]);

  // Statistics
  const totalOffers = offers.length;
  const activeOffersCount = offers.filter((o) => o.isActive).length;
  const premiumOffersCount = offers.filter((o) => o.applicableTo === 'premium' || o.applicableTo === 'all').length;
  const agreementOffersCount = offers.filter((o) => o.applicableTo === 'agreement' || o.applicableTo === 'all').length;

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Tag className="h-6 w-6" />
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Promotional Offers &amp; Discounts
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1.5">
            Configure platform discounts for Premium Subscriptions &amp; Agreement Creation fees.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 px-4 py-2.5 text-xs font-bold transition-all shadow-md shadow-amber-500/20 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Create New Offer</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4.5 space-y-2">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Total Offers</span>
            <Layers className="h-4 w-4 text-slate-500" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-white">{totalOffers}</p>
          <p className="text-[11px] text-slate-500">Recorded discount campaigns</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4.5 space-y-2">
          <div className="flex items-center justify-between text-emerald-400 text-xs">
            <span>Active Offers</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-emerald-400">{activeOffersCount}</p>
          <p className="text-[11px] text-slate-500">Currently live &amp; applied</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4.5 space-y-2">
          <div className="flex items-center justify-between text-indigo-400 text-xs">
            <span>Premium Plans</span>
            <Crown className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-indigo-300">{premiumOffersCount}</p>
          <p className="text-[11px] text-slate-500">Applicable to memberships</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4.5 space-y-2">
          <div className="flex items-center justify-between text-amber-400 text-xs">
            <span>Agreement Creation</span>
            <FileCheck className="h-4 w-4 text-amber-400" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-amber-300">{agreementOffersCount}</p>
          <p className="text-[11px] text-slate-500">Applicable to seeker fees</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search offers by name or description..."
            className="w-full rounded-xl border border-slate-800 bg-slate-950/60 pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500/50"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'all', label: 'All' },
            { id: 'active', label: 'Active' },
            { id: 'inactive', label: 'Inactive' },
            { id: 'premium', label: 'Premium Subscriptions' },
            { id: 'agreement', label: 'Agreement Fees' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id as typeof filterType)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                filterType === tab.id
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-xs'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200 border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Offers Cards List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 text-slate-500 space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
          <p className="text-xs">Loading promotional offers...</p>
        </div>
      ) : filteredOffers.length === 0 ? (
        <div className="rounded-3xl border border-slate-800 bg-slate-950/40 p-12 text-center space-y-3">
          <div className="h-12 w-12 rounded-2xl bg-slate-900 border border-slate-800 text-slate-500 flex items-center justify-center mx-auto">
            <Tag className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-slate-200">No promotional offers found</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {searchQuery
              ? `No offers match your search "${searchQuery}". Try different keywords.`
              : 'Create an offer like "Summer Offer" or "Anniversary Special" to give discounts on premium plans & agreements.'}
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 px-4 py-2 text-xs font-bold transition-all cursor-pointer mt-2"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Offer</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredOffers.map((offer) => {
            const isLoadingAction = actionLoadingId === offer.id;
            const isLive = offer.isActive;

            return (
              <div
                key={offer.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between transition-all relative ${
                  isLive
                    ? 'border-slate-800 bg-slate-950/80 shadow-md hover:border-slate-700'
                    : 'border-slate-900 bg-slate-950/30 opacity-70 hover:opacity-100'
                }`}
              >
                <div className="space-y-3.5">
                  {/* Top Badges */}
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-300 border border-amber-500/30">
                      <Percent className="h-3.5 w-3.5 text-amber-400" />
                      <span>{offer.discountPercentage}% OFF</span>
                    </span>

                    <button
                      type="button"
                      disabled={isLoadingAction}
                      onClick={() => handleToggleStatus(offer)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer disabled:opacity-50 ${
                        isLive
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                          : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700'
                      }`}
                      title={isLive ? 'Click to deactivate' : 'Click to activate'}
                    >
                      {isLoadingAction ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : isLive ? (
                        <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <XCircle className="h-3 w-3 text-slate-400" />
                      )}
                      <span>{isLive ? 'Active' : 'Inactive'}</span>
                    </button>
                  </div>

                  {/* Offer Info */}
                  <div>
                    <h3 className="text-lg font-black text-white flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
                      <span>{offer.name}</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                      {offer.description || 'Promotional percentage discount applied across eligible platform charges.'}
                    </p>
                  </div>

                  {/* Scope & Applicability */}
                  <div className="space-y-2 pt-2 border-t border-slate-800/80 text-xs">
                    <div className="flex items-center justify-between text-slate-400">
                      <span>Applies To:</span>
                      <span className="font-semibold text-slate-200">
                        {offer.applicableTo === 'all'
                          ? '🌟 All Services (Premium & Agreement)'
                          : offer.applicableTo === 'premium'
                          ? '👑 Premium Subscriptions Only'
                          : '📄 Agreement Creation Fee Only'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-400">
                      <span>Validity:</span>
                      <span className="font-medium text-slate-300 flex items-center gap-1">
                        <Clock className="h-3 w-3 text-slate-500" />
                        {offer.endDate
                          ? `Ends ${new Date(offer.endDate).toLocaleDateString()}`
                          : 'Ongoing (No expiry)'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-800/80">
                  <span className="text-[10px] text-slate-500">
                    Created {offer.createdAt ? new Date(offer.createdAt).toLocaleDateString() : 'recently'}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isLoadingAction}
                      onClick={() => openEditModal(offer)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                      title="Edit Offer"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={isLoadingAction}
                      onClick={() => handleDelete(offer)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/50 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                      title="Delete Offer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Offer Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  <Tag className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-lg font-black text-white">
                    {editingOffer ? 'Edit Promotional Offer' : 'Create Promotional Offer'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Set discount rate and target services.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeModal}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Offer Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">
                  Offer Name <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Summer Offer, Anniversary Special, Diwali Dhamaka"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>

              {/* Discount Percentage */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-300">
                    Discount Percentage (%) <span className="text-rose-400">*</span>
                  </label>
                  <span className="text-xs font-black text-amber-400">
                    {formDiscount}% OFF
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="1"
                    max="100"
                    value={formDiscount}
                    onChange={(e) => setFormDiscount(Number(e.target.value))}
                    className="flex-1 accent-amber-500 cursor-pointer"
                  />
                  <input
                    type="number"
                    min="1"
                    max="100"
                    required
                    value={formDiscount}
                    onChange={(e) => setFormDiscount(Number(e.target.value))}
                    className="w-16 text-center rounded-xl border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white font-bold"
                  />
                </div>
              </div>

              {/* Applicable To Dropdown */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">
                  Applicable To <span className="text-rose-400">*</span>
                </label>
                <select
                  value={formApplicableTo}
                  onChange={(e) => setFormApplicableTo(e.target.value as OfferApplicableTo)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                >
                  <option value="all">🌟 All Services (Premium &amp; Agreement Fee)</option>
                  <option value="premium">👑 Premium Subscriptions Only (Monthly &amp; Yearly)</option>
                  <option value="agreement">📄 Agreement Creation Fee Only (Seeker Archival Fee)</option>
                </select>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">
                  Description / Marketing Tagline
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="e.g. Special festive celebration discount applied automatically at checkout."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500 resize-none"
                />
              </div>

              {/* Date Validity */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-400 flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-slate-500" />
                    <span>Start Date (Optional)</span>
                  </label>
                  <input
                    type="date"
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-400 flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-slate-500" />
                    <span>End Date (Optional)</span>
                  </label>
                  <input
                    type="date"
                    value={formEndDate}
                    onChange={(e) => setFormEndDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* Active Toggle Checkbox */}
              <div className="pt-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  id="formIsActive"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-amber-500 focus:ring-amber-500 cursor-pointer"
                />
                <label htmlFor="formIsActive" className="text-xs font-semibold text-slate-300 cursor-pointer">
                  Activate this offer immediately upon saving
                </label>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={submitting}
                  className="rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-300 px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 px-5 py-2 text-xs font-bold transition-all shadow-md shadow-amber-500/20 cursor-pointer disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{editingOffer ? 'Update Offer' : 'Save & Publish Offer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
