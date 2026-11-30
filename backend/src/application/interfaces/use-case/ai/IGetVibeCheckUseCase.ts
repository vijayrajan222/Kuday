import type { VibeCheckResultDto } from "@application/dto/ai/VibeCheckDto";

export interface IGetVibeCheckUseCase {
    execute(viewerUserId: string, targetUserId: string): Promise<VibeCheckResultDto>;
}
