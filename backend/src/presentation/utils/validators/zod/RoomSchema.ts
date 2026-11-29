import { z } from "zod";

export const createRoomSchema = z.object({
    hostId: z.string().min(1, "Host ID is required"),
    roomType: z.string().min(2, "Room type is required"),
    monthlyRent: z.coerce.number().min(500, "Monthly rent must be at least ₹500").max(1000000, "Monthly rent cannot exceed ₹10,00,000"),
    location: z.string().trim().min(2, "Location must be at least 2 characters").max(200, "Location cannot exceed 200 characters"),
    capacity: z.coerce.number().int().min(1, "Capacity must be at least 1 person").max(50, "Capacity cannot exceed 50 persons").default(1),
    availabilityNotes: z.string().max(500, "Availability notes cannot exceed 500 characters").optional(),
    amenities: z.array(z.string()).optional(),
    description: z.string().max(2000, "Description cannot exceed 2000 characters").optional(),
    images: z.array(z.string()).optional(),
    imagesBase64: z.array(z.string()).optional(),
    coordinates: z
        .object({
            lat: z.number(),
            lng: z.number(),
        })
        .optional(),
});

export type CreateRoomRequest = z.infer<typeof createRoomSchema>;
