import { API_ENDPOINTS } from '@/constants/apiEndpoints';
import { api } from '@/services/api';
import type {
  Offer,
  CreateOfferPayload,
  UpdateOfferPayload,
  ActiveOffersResponse,
} from '@/types/offer.types';

export const offerService = {
  /**
   * Admin: List all promotional offers
   */
  async getOffers(): Promise<Offer[]> {
    const response = await api.get<{ success: boolean; data: Offer[] }>(
      API_ENDPOINTS.ADMIN.OFFERS
    );
    return response.data.data;
  },

  /**
   * Admin: Create a new offer
   */
  async createOffer(payload: CreateOfferPayload): Promise<Offer> {
    const response = await api.post<{ success: boolean; data: Offer }>(
      API_ENDPOINTS.ADMIN.OFFERS,
      payload
    );
    return response.data.data;
  },

  /**
   * Admin: Update an existing offer
   */
  async updateOffer(offerId: string, payload: UpdateOfferPayload): Promise<Offer> {
    const response = await api.patch<{ success: boolean; data: Offer }>(
      API_ENDPOINTS.ADMIN.OFFER_BY_ID(offerId),
      payload
    );
    return response.data.data;
  },

  /**
   * Admin: Toggle offer active/inactive status
   */
  async toggleOfferStatus(offerId: string): Promise<Offer> {
    const response = await api.patch<{ success: boolean; data: Offer }>(
      API_ENDPOINTS.ADMIN.TOGGLE_OFFER_STATUS(offerId)
    );
    return response.data.data;
  },

  /**
   * Admin: Delete an offer
   */
  async deleteOffer(offerId: string): Promise<{ success: boolean; message: string }> {
    const response = await api.delete<{ success: boolean; data: { success: boolean; message: string } }>(
      API_ENDPOINTS.ADMIN.OFFER_BY_ID(offerId)
    );
    return response.data.data;
  },

  /**
   * Public / User: Fetch active offers (for premium & agreement)
   */
  async getActiveOffers(): Promise<ActiveOffersResponse> {
    const response = await api.get<{ success: boolean; data: ActiveOffersResponse }>(
      API_ENDPOINTS.OFFERS.ACTIVE
    );
    return response.data.data;
  },
};
