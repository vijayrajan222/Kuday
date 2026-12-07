import type { AgreementEntity } from "@domain/entities/AgreementEntity";
import type { UserEntity } from "@domain/entities/UserEntity";
import type { RoomEntity } from "@domain/entities/RoomEntity";
import type { AgreementResponseDto } from "@application/dto/agreement/AgreementResponseDto";
import type { IUserRepository } from "@application/interfaces/repository/IUserRepository";
import type { IRoomRepository } from "@application/interfaces/repository/IRoomRepository";

export async function enrichAgreement(
    agreement: AgreementEntity,
    userRepository: IUserRepository,
    roomRepository: IRoomRepository,
    preloaded?: {
        host?: UserEntity | null | undefined;
        seeker?: UserEntity | null | undefined;
        room?: RoomEntity | null | undefined;
    }
): Promise<AgreementResponseDto> {
    const [host, seeker, room] = await Promise.all([
        preloaded?.host !== undefined ? Promise.resolve(preloaded.host) : userRepository.findById(agreement.hostId),
        preloaded?.seeker !== undefined ? Promise.resolve(preloaded.seeker) : userRepository.findById(agreement.seekerId),
        preloaded?.room !== undefined ? Promise.resolve(preloaded.room) : roomRepository.findById(agreement.roomId),
    ]);

    return {
        ...agreement,
        host: host
            ? {
                  id: host.id,
                  firstName: host.firstName,
                  lastName: host.lastName,
                  email: host.email,
                  role: host.role || "host",
                  selfieUrl: host.selfieUrl,
                  isPremium: host.isPremium,
              }
            : undefined,
        seeker: seeker
            ? {
                  id: seeker.id,
                  firstName: seeker.firstName,
                  lastName: seeker.lastName,
                  email: seeker.email,
                  role: seeker.role || "seeker",
                  selfieUrl: seeker.selfieUrl,
                  isPremium: seeker.isPremium,
              }
            : undefined,
        room: room
            ? {
                  id: room.id,
                  title: room.title,
                  roomType: room.roomType,
                  monthlyRent: room.monthlyRent,
                  location: room.location,
                  images: room.images || [],
              }
            : undefined,
    };
}
