import { api } from '@/services/api';
import { API_ENDPOINTS } from '@/constants/apiEndpoints';
import type { VibeCheckResult } from '@/types/vibeCheck.types';

export const vibeCheckService = {
  async getVibeCheck(targetUserId: string, baselineScore?: number): Promise<VibeCheckResult> {
    const { data } = await api.get(API_ENDPOINTS.USER.VIBE_CHECK(targetUserId, baselineScore), {
      timeout: 30_000,
    });
    return data.data;
  },
};
