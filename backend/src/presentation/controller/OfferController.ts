import type { Request, Response } from "express";
import type { CreateOfferUseCase } from "@application/use-case/offer/CreateOfferUseCase";
import type { GetOffersUseCase } from "@application/use-case/offer/GetOffersUseCase";
import type { GetActiveOffersUseCase } from "@application/use-case/offer/GetActiveOffersUseCase";
import type { UpdateOfferUseCase } from "@application/use-case/offer/UpdateOfferUseCase";
import type { ToggleOfferStatusUseCase } from "@application/use-case/offer/ToggleOfferStatusUseCase";
import type { DeleteOfferUseCase } from "@application/use-case/offer/DeleteOfferUseCase";
import { ApiResponse } from "@presentation/utils/ApiResponse";
import { HttpStatusCodes } from "@presentation/utils/HttpStatusCodes";

export class OfferController {
    constructor(
        private readonly createOfferUseCase: CreateOfferUseCase,
        private readonly getOffersUseCase: GetOffersUseCase,
        private readonly getActiveOffersUseCase: GetActiveOffersUseCase,
        private readonly updateOfferUseCase: UpdateOfferUseCase,
        private readonly toggleOfferStatusUseCase: ToggleOfferStatusUseCase,
        private readonly deleteOfferUseCase: DeleteOfferUseCase
    ) {}

    async createOffer(req: Request, res: Response): Promise<void> {
        try {
            const offer = await this.createOfferUseCase.execute(req.body);
            res.status(HttpStatusCodes.CREATED).json(
                ApiResponse.success(offer, "Offer created successfully")
            );
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Failed to create offer.";
            res.status(HttpStatusCodes.BAD_REQUEST).json(
                ApiResponse.error(msg, HttpStatusCodes.BAD_REQUEST)
            );
        }
    }

    async getOffers(req: Request, res: Response): Promise<void> {
        try {
            const offers = await this.getOffersUseCase.execute();
            res.status(HttpStatusCodes.OK).json(
                ApiResponse.success(offers, "Offers retrieved successfully")
            );
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Failed to retrieve offers.";
            res.status(HttpStatusCodes.INTERNAL_SERVER_ERROR).json(
                ApiResponse.error(msg, HttpStatusCodes.INTERNAL_SERVER_ERROR)
            );
        }
    }

    async getActiveOffers(req: Request, res: Response): Promise<void> {
        try {
            const activeOffers = await this.getActiveOffersUseCase.execute();
            res.status(HttpStatusCodes.OK).json(
                ApiResponse.success(activeOffers, "Active offers retrieved successfully")
            );
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Failed to retrieve active offers.";
            res.status(HttpStatusCodes.INTERNAL_SERVER_ERROR).json(
                ApiResponse.error(msg, HttpStatusCodes.INTERNAL_SERVER_ERROR)
            );
        }
    }

    async updateOffer(req: Request, res: Response): Promise<void> {
        try {
            const offerId = Array.isArray(req.params.offerId) ? req.params.offerId[0] : req.params.offerId;
            if (!offerId) {
                res.status(HttpStatusCodes.BAD_REQUEST).json(ApiResponse.error("Offer ID is required"));
                return;
            }
            const updated = await this.updateOfferUseCase.execute(offerId, req.body);
            res.status(HttpStatusCodes.OK).json(
                ApiResponse.success(updated, "Offer updated successfully")
            );
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Failed to update offer.";
            res.status(HttpStatusCodes.BAD_REQUEST).json(
                ApiResponse.error(msg, HttpStatusCodes.BAD_REQUEST)
            );
        }
    }

    async toggleOfferStatus(req: Request, res: Response): Promise<void> {
        try {
            const offerId = Array.isArray(req.params.offerId) ? req.params.offerId[0] : req.params.offerId;
            if (!offerId) {
                res.status(HttpStatusCodes.BAD_REQUEST).json(ApiResponse.error("Offer ID is required"));
                return;
            }
            const updated = await this.toggleOfferStatusUseCase.execute(offerId);
            res.status(HttpStatusCodes.OK).json(
                ApiResponse.success(updated, "Offer status updated successfully")
            );
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Failed to toggle offer status.";
            res.status(HttpStatusCodes.BAD_REQUEST).json(
                ApiResponse.error(msg, HttpStatusCodes.BAD_REQUEST)
            );
        }
    }

    async deleteOffer(req: Request, res: Response): Promise<void> {
        try {
            const offerId = Array.isArray(req.params.offerId) ? req.params.offerId[0] : req.params.offerId;
            if (!offerId) {
                res.status(HttpStatusCodes.BAD_REQUEST).json(ApiResponse.error("Offer ID is required"));
                return;
            }
            const result = await this.deleteOfferUseCase.execute(offerId);
            res.status(HttpStatusCodes.OK).json(
                ApiResponse.success(result, "Offer deleted successfully")
            );
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "Failed to delete offer.";
            res.status(HttpStatusCodes.BAD_REQUEST).json(
                ApiResponse.error(msg, HttpStatusCodes.BAD_REQUEST)
            );
        }
    }
}
