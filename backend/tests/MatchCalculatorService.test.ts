import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { MatchCalculatorService } from "@domain/services/MatchCalculatorService";
import type { RoomEntity } from "@domain/entities/RoomEntity";
import type { LifestyleEntity } from "@domain/entities/LifestyleEntity";
import type { SeekerPreferenceEntity } from "@domain/entities/SeekerPreferenceEntity";

describe("MatchCalculatorService", () => {
    const sampleRoom: RoomEntity = {
        id: "room-1",
        hostId: "host-1",
        roomType: "single_room",
        monthlyRent: 12000,
        location: "Koramangala, Bangalore",
        amenities: ["wifi", "washing_machine", "kitchen"],
        images: [],
        capacity: 2,
        availableSlots: 1,
        isActive: true,
    };

    const alignedLifestyle: LifestyleEntity = {
        id: "lf-1",
        userId: "u1",
        smoking: "never",
        drinking: "socially",
        sleepSchedule: "night_owl",
        diet: "vegetarian",
        cleanliness: "very_clean",
        visitorPolicy: "weekends",
        roommateGenderPref: "any",
    };

    const seekerPref: SeekerPreferenceEntity = {
        id: "sp-1",
        userId: "u2",
        preferredLocation: "Koramangala",
        maxBudget: 14000,
        roomTypePreference: "single_room",
        requiredAmenities: ["wifi", "kitchen"],
        isActive: true,
    };

    it("returns baseline 85% when seeker context is missing", () => {
        const score = MatchCalculatorService.calculateRoomMatch(sampleRoom, alignedLifestyle, null);
        assert.equal(score, 85);
    });

    it("returns high compatibility score (<= 98%) for matching budget, location, and habits", () => {
        const score = MatchCalculatorService.calculateRoomMatch(sampleRoom, alignedLifestyle, {
            seekerPreference: seekerPref,
            seekerLifestyle: { ...alignedLifestyle, id: "lf-2", userId: "u2" },
        });
        assert.equal(score, 98);
    });

    it("clamps user-to-user match score within 65% to 98%", () => {
        const mismatchedLifestyle: LifestyleEntity = {
            ...alignedLifestyle,
            id: "lf-3",
            smoking: "regularly",
            drinking: "never",
            sleepSchedule: "early_riser",
            cleanliness: "casual",
            visitorPolicy: "no_guests",
        };
        const farPref: SeekerPreferenceEntity = {
            ...seekerPref,
            preferredLocation: "Whitefield",
            maxBudget: 35000,
        };

        const score = MatchCalculatorService.calculateUserMatch(
            alignedLifestyle,
            seekerPref,
            mismatchedLifestyle,
            farPref
        );
        assert.ok(score >= 65 && score <= 98, `Expected clamped score 65..98, got ${score}`);
    });
});
