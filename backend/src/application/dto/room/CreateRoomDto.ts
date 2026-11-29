export interface CreateRoomDto {
    hostId: string;
    title?: string | undefined;
    roomType: string;
    monthlyRent: number;
    location: string;
    coordinates?: {
        lat: number;
        lng: number;
    } | undefined;
    capacity: number;
    availableSlots?: number | undefined;
    availabilityNotes?: string | undefined;
    amenities?: string[] | undefined;
    imagesBase64?: string[] | undefined;
    images?: string[] | undefined;
    description?: string | undefined;
}
