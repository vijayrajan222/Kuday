import type { IOfferRepository } from "@application/interfaces/repository/IOfferRepository";
import { NotFoundError } from "@application/errors/AppError";

export class DeleteOfferUseCase {
    constructor(private readonly offerRepo: IOfferRepository) {}

    async execute(id: string): Promise<{ success: boolean; message: string }> {
        const existing = await this.offerRepo.findById(id);
        if (!existing) {
            throw new NotFoundError("Offer not found.");
        }

        const deleted = await this.offerRepo.delete(id);
        return {
            success: deleted,
            message: deleted ? "Offer deleted successfully." : "Failed to delete offer.",
        };
    }
}
