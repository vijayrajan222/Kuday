import type { VibeCheckResultDto } from "@application/dto/ai/VibeCheckDto";

export interface UserLifestyleProfile {
    id: string;
    name: string;
    gender?: string | undefined;
    occupation?: string | undefined;
    bio?: string | undefined;
    smoking?: string | undefined;
    drinking?: string | undefined;
    sleepSchedule?: string | undefined;
    diet?: string | undefined;
    cleanliness?: string | undefined;
    visitorPolicy?: string | undefined;
    roommateGenderPref?: string | undefined;
    budget?: number | undefined;
    preferredLocation?: string | undefined;
}

export interface IVibeCheckService {
    analyzeCompatibility(
        viewer: UserLifestyleProfile,
        target: UserLifestyleProfile,
        baselineScore?: number | undefined
    ): Promise<VibeCheckResultDto>;
}
