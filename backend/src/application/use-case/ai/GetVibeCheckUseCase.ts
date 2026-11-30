import type { IGetVibeCheckUseCase } from "@application/interfaces/use-case/ai/IGetVibeCheckUseCase";
import type { VibeCheckResultDto } from "@application/dto/ai/VibeCheckDto";
import type { IVibeCheckService, UserLifestyleProfile } from "@application/interfaces/services/IVibeCheckService";
import type { IUserRepository } from "@application/interfaces/repository/IUserRepository";
import type { ILifestyleRepository } from "@application/interfaces/repository/ILifestyleRepository";
import type { ISeekerPreferenceRepository } from "@application/interfaces/repository/ISeekerPreferenceRepository";
import { NotFoundError, ValidationError } from "@application/errors/AppError";

export class GetVibeCheckUseCase implements IGetVibeCheckUseCase {
    constructor(
        private readonly userRepository: IUserRepository,
        private readonly lifestyleRepository: ILifestyleRepository,
        private readonly seekerPreferenceRepository: ISeekerPreferenceRepository,
        private readonly vibeCheckService: IVibeCheckService
    ) {}

    async execute(viewerUserId: string, targetUserId: string): Promise<VibeCheckResultDto> {
        if (!viewerUserId || !targetUserId) {
            throw new ValidationError("Viewer and target user IDs are required.");
        }

        if (viewerUserId === targetUserId) {
            throw new ValidationError("Cannot perform a compatibility check with yourself.");
        }

        const [viewerUser, targetUser] = await Promise.all([
            this.userRepository.findById(viewerUserId),
            this.userRepository.findById(targetUserId),
        ]);

        if (!viewerUser) {
            throw new NotFoundError("Viewer user profile not found.");
        }
        if (!targetUser) {
            throw new NotFoundError("Target user profile not found.");
        }

        const [viewerLifestyle, targetLifestyle, viewerPref, targetPref] = await Promise.all([
            this.lifestyleRepository.findByUserId(viewerUserId),
            this.lifestyleRepository.findByUserId(targetUserId),
            this.seekerPreferenceRepository.findByUserId(viewerUserId),
            this.seekerPreferenceRepository.findByUserId(targetUserId),
        ]);

        const viewerProfile: UserLifestyleProfile = {
            id: viewerUser.id,
            name: `${viewerUser.firstName} ${viewerUser.lastName || ""}`.trim() || "You",
            gender: viewerUser.gender,
            occupation: viewerUser.occupation,
            bio: viewerUser.bio,
            smoking: viewerLifestyle?.smoking,
            drinking: viewerLifestyle?.drinking,
            sleepSchedule: viewerLifestyle?.sleepSchedule,
            diet: viewerLifestyle?.diet,
            cleanliness: viewerLifestyle?.cleanliness,
            visitorPolicy: viewerLifestyle?.visitorPolicy,
            roommateGenderPref: viewerLifestyle?.roommateGenderPref,
            budget: viewerPref?.maxBudget,
            preferredLocation: viewerPref?.preferredLocation,
        };

        const targetProfile: UserLifestyleProfile = {
            id: targetUser.id,
            name: `${targetUser.firstName} ${targetUser.lastName || ""}`.trim() || "Potential Roommate",
            gender: targetUser.gender,
            occupation: targetUser.occupation,
            bio: targetUser.bio,
            smoking: targetLifestyle?.smoking,
            drinking: targetLifestyle?.drinking,
            sleepSchedule: targetLifestyle?.sleepSchedule,
            diet: targetLifestyle?.diet,
            cleanliness: targetLifestyle?.cleanliness,
            visitorPolicy: targetLifestyle?.visitorPolicy,
            roommateGenderPref: targetLifestyle?.roommateGenderPref,
            budget: targetPref?.maxBudget,
            preferredLocation: targetPref?.preferredLocation,
        };

        return await this.vibeCheckService.analyzeCompatibility(viewerProfile, targetProfile);
    }
}
