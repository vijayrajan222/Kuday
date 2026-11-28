import type { IOfferRepository } from "@application/interfaces/repository/IOfferRepository";
import type { CreateOfferDto, OfferResponseDto } from "@application/dto/offer/OfferDto";
import { ValidationError } from "@application/errors/AppError";

export class CreateOfferUseCase {
    constructor(private readonly offerRepo: IOfferRepository) {}

    async execute(dto: CreateOfferDto): Promise<OfferResponseDto> {
        if (!dto.name || !dto.name.trim()) {
            throw new ValidationError("Offer name is required.");
        }
        if (typeof dto.discountPercentage !== "number" || isNaN(dto.discountPercentage)) {
            throw new ValidationError("Discount percentage must be a valid number.");
        }
        if (dto.discountPercentage < 1 || dto.discountPercentage > 100) {
            throw new ValidationError("Discount percentage must be between 1 and 100.");
        }

        const applicableTo = dto.applicableTo || "all";
        if (!["all", "premium", "agreement"].includes(applicableTo)) {
            throw new ValidationError("Applicable to must be 'all', 'premium', or 'agreement'.");
        }

        return await this.offerRepo.create({
            name: dto.name.trim(),
            description: dto.description?.trim() || "",
            discountPercentage: Math.round(dto.discountPercentage),
            applicableTo,
            isActive: dto.isActive !== undefined ? dto.isActive : true,
            startDate: dto.startDate,
            endDate: dto.endDate,
        });
    }
}
