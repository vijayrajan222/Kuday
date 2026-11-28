export type OfferApplicableTo = 'all' | 'premium' | 'agreement';

export interface Offer {
  id: string;
  name: string;
  description?: string;
  discountPercentage: number;
  applicableTo: OfferApplicableTo;
  isActive: boolean;
  startDate?: string;
  endDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateOfferPayload {
  name: string;
  description?: string;
  discountPercentage: number;
  applicableTo?: OfferApplicableTo;
  isActive?: boolean;
  startDate?: string;
  endDate?: string;
}

export interface UpdateOfferPayload {
  name?: string;
  description?: string;
  discountPercentage?: number;
  applicableTo?: OfferApplicableTo;
  isActive?: boolean;
  startDate?: string;
  endDate?: string;
}

export interface ActiveOffersResponse {
  premiumOffer: Offer | null;
  agreementOffer: Offer | null;
  allActiveOffers: Offer[];
}
