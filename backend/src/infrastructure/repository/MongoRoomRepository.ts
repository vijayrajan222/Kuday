import type { IRoomRepository } from "@application/interfaces/repository/IRoomRepository";
import type { RoomEntity } from "@domain/entities/RoomEntity";
import { RoomModel, type RoomDoc } from "@infrastructure/database/model/RoomModel";

export class MongoRoomRepository implements IRoomRepository {
    private mapToEntity(doc: RoomDoc): RoomEntity {
        return {
            id: typeof doc._id === "string" ? doc._id : doc._id.toString(),
            hostId: doc.hostId,
            title: doc.title ?? undefined,
            roomType: doc.roomType,
            monthlyRent: doc.monthlyRent,
            location: doc.location,
            coordinates:
                doc.coordinates &&
                typeof doc.coordinates.lat === "number" &&
                typeof doc.coordinates.lng === "number"
                    ? { lat: doc.coordinates.lat, lng: doc.coordinates.lng }
                    : undefined,
            capacity: doc.capacity,
            availableSlots: doc.availableSlots ?? 0,
            availabilityNotes: doc.availabilityNotes,
            amenities: doc.amenities ?? [],
            images: doc.images ?? [],
            description: doc.description ?? undefined,
            isActive: doc.isActive ?? true,
            createdAt: doc.createdAt ? String(doc.createdAt) : undefined,
            updatedAt: doc.updatedAt ? String(doc.updatedAt) : undefined,
        };
    }

    async create(roomData: Omit<RoomEntity, "id">): Promise<RoomEntity> {
        const capacityNum = Number(roomData.capacity) || 1;
        const availableSlotsNum = Number(roomData.availableSlots ?? roomData.capacity ?? 1);
        const payload: Record<string, unknown> = {
            hostId: roomData.hostId,
            roomType: roomData.roomType,
            monthlyRent: roomData.monthlyRent,
            location: roomData.location,
            capacity: capacityNum,
            availableSlots: availableSlotsNum,
            availabilityNotes: roomData.availabilityNotes,
            amenities: roomData.amenities,
            images: roomData.images,
            title: roomData.title || "",
            description: roomData.description || "",
            isActive: roomData.isActive !== undefined ? roomData.isActive : availableSlotsNum > 0,
        };
        if (roomData.coordinates) {
            payload.coordinates = roomData.coordinates;
        }
        const doc = await RoomModel.create(payload);
        return this.mapToEntity(doc);
    }

    async update(id: string, roomData: Partial<RoomEntity>): Promise<RoomEntity | null> {
        const doc = await RoomModel.findByIdAndUpdate(
            id,
            { $set: roomData },
            { new: true }
        ).exec();
        return doc ? this.mapToEntity(doc) : null;
    }

    async decrementAvailableSlots(roomId: string): Promise<RoomEntity | null> {
        // Defensive backfill if availableSlots is undefined or null on this room
        await RoomModel.updateOne(
            { _id: roomId, $or: [{ availableSlots: { $exists: false } }, { availableSlots: null }] },
            [{ $set: { availableSlots: { $ifNull: ["$capacity", 1] } } }],
            { updatePipeline: true }
        ).exec();

        const doc = await RoomModel.findOneAndUpdate(
            { _id: roomId, availableSlots: { $gt: 0 } },
            { $inc: { availableSlots: -1 } },
            { returnDocument: 'after' }
        ).exec();
        if (doc) {
            if ((doc.availableSlots ?? 0) <= 0) {
                await RoomModel.findByIdAndUpdate(roomId, { $set: { isActive: false } }).exec();
                doc.isActive = false;
            } else {
                await RoomModel.findByIdAndUpdate(roomId, { $set: { isActive: true } }).exec();
                doc.isActive = true;
            }
        }
        return doc ? this.mapToEntity(doc) : null;
    }

    async incrementAvailableSlots(roomId: string): Promise<RoomEntity | null> {
        // Defensive backfill if availableSlots is undefined or null on this room
        await RoomModel.updateOne(
            { _id: roomId, $or: [{ availableSlots: { $exists: false } }, { availableSlots: null }] },
            { $set: { availableSlots: 0 } }
        ).exec();

        const doc = await RoomModel.findOneAndUpdate(
            {
                _id: roomId,
                $expr: { $lt: [{ $ifNull: ["$availableSlots", 0] }, { $ifNull: ["$capacity", 1] }] },
            },
            { $inc: { availableSlots: 1 } },
            { returnDocument: 'after' }
        ).exec();
        if (doc && (doc.availableSlots ?? 0) > 0) {
            await RoomModel.findByIdAndUpdate(roomId, { $set: { isActive: true } }).exec();
            doc.isActive = true;
        }
        return doc ? this.mapToEntity(doc) : null;
    }

    async updateStatusByHostId(hostId: string, isActive: boolean): Promise<void> {
        if (isActive) {
            await RoomModel.updateMany({ hostId, availableSlots: { $gt: 0 } }, { $set: { isActive: true } }).exec();
        } else {
            await RoomModel.updateMany({ hostId }, { $set: { isActive: false } }).exec();
        }
    }

    async findByHostId(hostId: string): Promise<RoomEntity[]> {
        const docs = await RoomModel.find({ hostId }).exec();
        return docs.map((doc) => this.mapToEntity(doc));
    }

    async findAll(): Promise<RoomEntity[]> {
        const docs = await RoomModel.find().exec();
        return docs.map((doc) => this.mapToEntity(doc));
    }

    async findById(id: string): Promise<RoomEntity | null> {
        const doc = await RoomModel.findById(id).exec();
        return doc ? this.mapToEntity(doc) : null;
    }
}
