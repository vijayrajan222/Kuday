import type { IOfferRepository } from "@application/interfaces/repository/IOfferRepository";
import type { OfferResponseDto } from "@application/dto/offer/OfferDto";
import { NotFoundError } from "@application/errors/AppError";

export class ToggleOfferStatusUseCase {
    constructor(private readonly offerRepo: IOfferRepository) {}

    async execute(id: string): Promise<OfferResponseDto> {
        const existing = await this.offerRepo.findById(id);
        if (!existing) {
            throw new NotFoundError("Offer not found.");
        }

        const updated = await this.offerRepo.update(id, {
            isActive: !existing.isActive,
        });

        if (!updated) {
            throw new NotFoundError("Failed to toggle offer status.");
        }

        return updated;
    }
}
