import { Socket } from 'socket.io';
import { on, rejectAction } from '../on';
import { logger } from '../../utils/logger';
import { RealtimeSession } from '../session';
import { RoomService } from '../../services/RoomService';
import { isRoomAdmin } from '../access';
import { hostAdvanceMafia, pickMafia } from '../mafia';
import { resolveSocketActor } from '../runtime';

export function registerMafiaHandlers(socket: Socket, session: RealtimeSession): void {
  on(socket, 'mafia-advance', async () => {
    const actor = await resolveSocketActor(socket, session.currentUser);
    if (actor?.roomId) session.currentUser = actor;
    if (!actor?.roomId) return;

    try {
      const room = await RoomService.getRoom(actor.roomId);
      if (!room || !isRoomAdmin(room, actor.name)) {
        rejectAction(socket, 'Фазы инцидента закрывает администратор');
        return;
      }
      const error = await hostAdvanceMafia(room);
      if (error) rejectAction(socket, error);
    } catch (error) {
      logger.error({ err: error }, 'failed to advance mafia');
      rejectAction(socket, 'Не удалось продолжить инцидент');
    }
  });

  on(socket, 'mafia-pick', async ({ target }) => {
    const actor = await resolveSocketActor(socket, session.currentUser);
    if (actor?.roomId) session.currentUser = actor;
    if (!actor?.roomId) return;

    try {
      const room = await RoomService.getRoom(actor.roomId);
      if (!room) return;
      const accepted = await pickMafia(room, actor.name, target);
      if (!accepted) rejectAction(socket, 'Сейчас нельзя выбрать этого участника');
    } catch (error) {
      logger.error({ err: error }, 'failed to pick mafia target');
      rejectAction(socket, 'Не удалось сохранить выбор');
    }
  });
}
