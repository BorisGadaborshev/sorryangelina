import { Socket } from 'socket.io';
import { on, rejectAction } from '../on';
import { RealtimeSession } from '../session';
import { RoomService } from '../../services/RoomService';
import { isRoomAdmin } from '../access';
import { chatMafia, configureMafia, hostAdvanceMafia, pickMafia } from '../mafia';
import { resolveSocketActor } from '../runtime';

export function registerMafiaHandlers(socket: Socket, session: RealtimeSession): void {
  const context = async (admin = false) => {
    const actor = await resolveSocketActor(socket, session.currentUser);
    if (!actor?.roomId) return;
    session.currentUser = actor;
    const room = await RoomService.getRoom(actor.roomId);
    if (!room) return;
    if (admin && !isRoomAdmin(room, actor.name)) {
      rejectAction(socket, 'Управлять партией может только администратор');
      return;
    }
    return { room, name: actor.name };
  };

  on(socket, 'mafia-advance', async (expected) => {
    const ctx = await context(true);
    if (!ctx) return;
    const error = await hostAdvanceMafia(ctx.room, expected);
    if (error) rejectAction(socket, error);
  });

  on(socket, 'mafia-settings', async (settings) => {
    const ctx = await context(true);
    if (ctx && !await configureMafia(ctx.room, settings)) {
      rejectAction(socket, 'Правила можно менять только до начала партии');
    }
  });

  on(socket, 'mafia-chat', async ({ text, deadline }) => {
    const ctx = await context();
    if (ctx && !await chatMafia(ctx.room, ctx.name, text, deadline)) {
      rejectAction(socket, 'Ночной чат недоступен');
    }
  });

  on(socket, 'mafia-pick', async (payload) => {
    const ctx = await context();
    if (ctx && !await pickMafia(ctx.room, ctx.name, payload)) {
      rejectAction(socket, 'Сейчас нельзя выбрать этого участника');
    }
  });
}
