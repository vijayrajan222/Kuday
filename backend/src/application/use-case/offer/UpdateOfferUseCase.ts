import type { IOfferRepository } from "@application/interfaces/repository/IOfferRepository";
import type { UpdateOfferDto, OfferResponseDto } from "@application/dto/offer/OfferDto";
import { NotFoundError, ValidationError } from "@application/errors/AppError";

export class UpdateOfferUseCase {
    constructor(private readonly offerRepo: IOfferRepository) {}

    async execute(id: string, dto: UpdateOfferDto): Promise<OfferResponseDto> {
        const existing = await this.offerRepo.findById(id);
        if (!existing) {
            throw new NotFoundError("Offer not found.");
        }

        if (dto.name !== undefined && !dto.name.trim()) {
            throw new ValidationError("Offer name cannot be empty.");
        }
        if (dto.discountPercentage !== undefined) {
            if (typeof dto.discountPercentage !== "number" || isNaN(dto.discountPercentage)) {
                throw new ValidationError("Discount percentage must be a valid number.");
            }
            if (dto.discountPercentage < 1 || dto.discountPercentage > 100) {
                throw new ValidationError("Discount percentage must be between 1 and 100.");
            }
        }
        if (dto.applicableTo !== undefined) {
            if (!["all", "premium", "agreement"].includes(dto.applicableTo)) {
                throw new ValidationError("Applicable to must be 'all', 'premium', or 'agreement'.");
            }
        }

        const updated = await this.offerRepo.update(id, {
            ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
            ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
            ...(dto.discountPercentage !== undefined ? { discountPercentage: Math.round(dto.discountPercentage) } : {}),
            ...(dto.applicableTo !== undefined ? { applicableTo: dto.applicableTo } : {}),
            ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
            ...(dto.startDate !== undefined ? { startDate: dto.startDate } : {}),
            ...(dto.endDate !== undefined ? { endDate: dto.endDate } : {}),
        });

        if (!updated) {
            throw new NotFoundError("Failed to update offer.");
        }

        return updated;
    }
}
