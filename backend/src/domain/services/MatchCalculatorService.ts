import type { RoomEntity } from "@domain/entities/RoomEntity";
import type { SeekerPreferenceEntity } from "@domain/entities/SeekerPreferenceEntity";
import type { LifestyleEntity } from "@domain/entities/LifestyleEntity";

export interface SeekerContext {
    seekerPreference?: SeekerPreferenceEntity | null;
    seekerLifestyle?: LifestyleEntity | null;
}

export class MatchCalculatorService {
    /**
     * Calculates combined compatibility score (0-100%) between a Seeker and a Room listing + Host Lifestyle
     */
    static calculateRoomMatch(
        room: RoomEntity,
        hostLifestyle?: LifestyleEntity | null,
        context?: SeekerContext | null
    ): number {
        if (!context || (!context.seekerPreference && !context.seekerLifestyle)) {
            return 85; // Baseline high match score for active verified rooms
        }

        let roomScore = 0; // max 50 points
        let lifestyleScore = 0; // max 50 points

        const pref = context.seekerPreference;

        // 1. Room Requirements Match (Max 50 Points)
        if (pref) {
            // Location match (15 points)
            if (pref.preferredLocation && room.location) {
                const roomLoc = room.location.toLowerCase();
                const prefLoc = pref.preferredLocation.toLowerCase();
                if (roomLoc.includes(prefLoc) || prefLoc.includes(roomLoc)) {
                    roomScore += 15;
                } else {
                    roomScore += 7; // Regional match
                }
            } else {
                roomScore += 10;
            }

            // Budget match (15 points)
            if (pref.maxBudget && room.monthlyRent) {
                if (room.monthlyRent <= pref.maxBudget) {
                    roomScore += 15;
                } else {
                    const diff = room.monthlyRent - pref.maxBudget;
                    const diffPercent = diff / pref.maxBudget;
                    if (diffPercent <= 0.15) roomScore += 10;
                    else if (diffPercent <= 0.3) roomScore += 5;
                }
            } else {
                roomScore += 10;
            }

            // Room Type match (10 points)
            if (pref.roomTypePreference && room.roomType) {
                if (
                    pref.roomTypePreference.toLowerCase() === room.roomType.toLowerCase() ||
                    pref.roomTypePreference === "any"
                ) {
                    roomScore += 10;
                } else {
                    roomScore += 4;
                }
            } else {
                roomScore += 8;
            }

            // Amenities match (10 points)
            if (pref.requiredAmenities && pref.requiredAmenities.length > 0 && room.amenities) {
                const required = pref.requiredAmenities;
                const matchedCount = required.filter((a) =>
                    room.amenities.some((ra) => ra.toLowerCase() === a.toLowerCase())
                ).length;

                const ratio = matchedCount / required.length;
                roomScore += Math.round(ratio * 10);
            } else {
                roomScore += 8;
            }
        } else {
            roomScore = 40;
        }

        // 2. Lifestyle Compatibility (Max 50 Points)
        const seekerLf = context.seekerLifestyle;
        if (seekerLf && hostLifestyle) {
            // Cleanliness (10 points)
            if (seekerLf.cleanliness === hostLifestyle.cleanliness) lifestyleScore += 10;
            else lifestyleScore += 5;

            // Smoking (10 points)
            if (seekerLf.smoking === hostLifestyle.smoking) lifestyleScore += 10;
            else if (seekerLf.smoking === "never" && hostLifestyle.smoking === "never") lifestyleScore += 10;
            else lifestyleScore += 4;

            // Drinking (10 points)
            if (seekerLf.drinking === hostLifestyle.drinking) lifestyleScore += 10;
            else lifestyleScore += 5;

            // Sleep Schedule (10 points)
            if (seekerLf.sleepSchedule === hostLifestyle.sleepSchedule || seekerLf.sleepSchedule === "flexible") lifestyleScore += 10;
            else lifestyleScore += 5;

            // Visitor Policy (10 points)
            if (seekerLf.visitorPolicy === hostLifestyle.visitorPolicy || seekerLf.visitorPolicy === "flexible") lifestyleScore += 10;
            else lifestyleScore += 5;
        } else {
            lifestyleScore = 42;
        }

        const total = roomScore + lifestyleScore;
        // Clamp between 60% and 99% for verified matches
        return Math.min(Math.max(total, 65), 98);
    }

    /**
     * Calculates lifestyle and preference compatibility score (65-98%) between two users (e.g. Seeker-Seeker or Seeker-Host)
     */
    static calculateUserMatch(
        user1Lifestyle?: LifestyleEntity | null,
        user1Pref?: SeekerPreferenceEntity | null,
        user2Lifestyle?: LifestyleEntity | null,
        user2Pref?: SeekerPreferenceEntity | null
    ): number {
        let lifestyleScore = 0; // max 50 points
        let prefScore = 0; // max 50 points

        // 1. Lifestyle Factors
        if (user1Lifestyle && user2Lifestyle) {
            // Cleanliness (10 points)
            if (user1Lifestyle.cleanliness === user2Lifestyle.cleanliness) lifestyleScore += 10;
            else lifestyleScore += 5;

            // Smoking (10 points)
            if (user1Lifestyle.smoking === user2Lifestyle.smoking) lifestyleScore += 10;
            else if (user1Lifestyle.smoking === "never" && user2Lifestyle.smoking === "never") lifestyleScore += 10;
            else lifestyleScore += 4;

            // Drinking (10 points)
            if (user1Lifestyle.drinking === user2Lifestyle.drinking) lifestyleScore += 10;
            else lifestyleScore += 5;

            // Sleep Schedule (10 points)
            if (user1Lifestyle.sleepSchedule === user2Lifestyle.sleepSchedule || user1Lifestyle.sleepSchedule === "flexible") lifestyleScore += 10;
            else lifestyleScore += 5;

            // Visitor Policy (10 points)
            if (user1Lifestyle.visitorPolicy === user2Lifestyle.visitorPolicy || user1Lifestyle.visitorPolicy === "flexible") lifestyleScore += 10;
            else lifestyleScore += 5;
        } else {
            lifestyleScore = 40;
        }

        // 2. Preferences (Budget & Location)
        if (user1Pref && user2Pref) {
            // Location
            if (user1Pref.preferredLocation && user2Pref.preferredLocation) {
                const loc1 = user1Pref.preferredLocation.toLowerCase();
                const loc2 = user2Pref.preferredLocation.toLowerCase();
                if (loc1.includes(loc2) || loc2.includes(loc1)) prefScore += 25;
                else prefScore += 12;
            } else {
                prefScore += 18;
            }

            // Budget
            if (user1Pref.maxBudget && user2Pref.maxBudget) {
                const diff = Math.abs(user1Pref.maxBudget - user2Pref.maxBudget);
                const avg = (user1Pref.maxBudget + user2Pref.maxBudget) / 2;
                if (diff / avg <= 0.2) prefScore += 25;
                else if (diff / avg <= 0.4) prefScore += 18;
                else prefScore += 10;
            } else {
                prefScore += 20;
            }
        } else {
            prefScore = 45;
        }

        const total = lifestyleScore + prefScore;
        return Math.min(Math.max(total, 65), 98);
    }
}
