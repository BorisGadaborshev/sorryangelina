import React, { useEffect, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { Box, Button, Chip, Paper, Typography } from '@mui/material';
import {
  MafiaPhase,
  MafiaPublicPlayer,
  MafiaRole,
  mafiaRoleHint,
  mafiaRoleLabel,
  mafiaRosterLine
} from '../types';
import { RetroStore } from '../store/RetroStore';

interface Props {
  store: RetroStore;
}

const ROLE_ACCENT: Record<MafiaRole, string> = {
  developer: '#2e7d32',
  saboteur: '#c62828',
  oncall: '#00838f',
  auditor: '#ef6c00'
};

const PHASE_TITLE: Record<MafiaPhase, string> = {
  lobby: 'Команда на связи',
  night: 'Ночь. Выкладка идёт тихо',
  dawn: 'Рассвет. Смотрим мониторинг',
  day: 'Стендап',
  vote: 'Кого откатываем из релиза',
  verdict: 'Итог голосования',
  ended: 'Инцидент закрыт'
};

const HOST_ACTION: Record<MafiaPhase, string> = {
  lobby: 'Начать инцидент',
  night: 'Закрыть ночь',
  dawn: 'К стендапу',
  day: 'Открыть голосование',
  vote: 'Закрыть голосование',
  verdict: 'Следующая ночь',
  ended: 'Новая партия'
};

const FLOW: Array<{ id: MafiaPhase; label: string }> = [
  { id: 'night', label: 'Ночь' },
  { id: 'dawn', label: 'Утро' },
  { id: 'day', label: 'Стендап' },
  { id: 'vote', label: 'Голос' }
];

const absenceLabel = (player: MafiaPublicPlayer): string => {
  if (player.alive) return 'в строю';
  if (player.eliminatedBy === 'vote') return 'откатили';
  if (player.eliminatedBy === 'left') return 'вышел';
  return 'не на связи';
};

const formatRemaining = (endsAt: number | undefined, now: number): string | null => {
  if (!endsAt) return null;
  const seconds = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${rest.toString().padStart(2, '0')}`;
};

const MafiaView: React.FC<Props> = observer(({ store }) => {
  const game = store.mafia;
  const [now, setNow] = useState(() => Date.now());
  const myName = store.currentUser?.name;
  const phase = game.phase;
  const me = game.me;
  const selected = phase === 'night' ? me?.nightTarget : me?.voteTarget;
  const canTargetSelf = phase === 'night' && me?.role === 'oncall';
  const rosterCount = game.players.length || store.users.length;
  const remaining = formatRemaining(game.phaseEndsAt, now);
  const flowPhase = phase === 'verdict' ? 'vote' : phase;

  useEffect(() => {
    if (!game.phaseEndsAt) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [game.phaseEndsAt]);

  const phaseDetail = (() => {
    if (!game.active) return 'Подключаем инцидент…';
    if (phase === 'lobby') return 'Администратор запускает партию, когда в комнате минимум 4 человека. Роли придут только вам.';
    if (phase === 'night' && me?.canAct) return 'Выберите цель. Общий чат спит, напарники-саботажники видят выбор друг друга.';
    if (phase === 'night') return 'Ночь. Общий чат спит, утром будет стендап.';
    if (phase === 'dawn') return 'Смотрим, пережил ли прод ночь.';
    if (phase === 'day') return 'Обсуждайте в чате, кто роняет прод. Потом команда голосует.';
    if (phase === 'vote' && me?.canAct) return 'Один голос. Большинство решает, ничья никого не откатывает.';
    if (phase === 'vote') return 'Ждём голоса тех, кто ещё в созвоне.';
    if (phase === 'verdict') return 'Роль раскрывается только у того, кого откатили голосованием.';
    if (game.winner === 'developers') return 'Команда удержала прод.';
    return 'Саботажники дожали релиз.';
  })();

  return (
    <Box sx={{ minHeight: '100%', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', p: 2 }}>
      <Paper elevation={3} sx={{ width: '100%', maxWidth: 860, p: { xs: 2.5, md: 3 }, borderRadius: 1 }}>
        <Typography variant="overline" sx={{ letterSpacing: '0.14em', fontWeight: 800, color: 'text.secondary' }}>
          Инцидент
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2, mb: 1 }}>
          <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1.15 }}>
            {PHASE_TITLE[phase]}
          </Typography>
          <Typography variant="h6" sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 800 }}>
            {remaining || (game.round > 0 ? `Раунд ${game.round}` : '')}
          </Typography>
        </Box>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
          {phaseDetail}
        </Typography>

        {phase !== 'lobby' && phase !== 'ended' && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 2 }}>
            {FLOW.map((step) => (
              <Chip
                key={step.id}
                size="small"
                label={step.label}
                color={flowPhase === step.id ? 'primary' : 'default'}
                variant={flowPhase === step.id ? 'filled' : 'outlined'}
              />
            ))}
          </Box>
        )}

        {phase === 'lobby' && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" sx={{ mb: 1 }}>{mafiaRosterLine(rosterCount)}</Typography>
            <Typography variant="body2" color="text.secondary">
              Ночью саботажники выбирают, кого выключить. Дежурный может откатить одного, аудитор смотрит чужой diff.
              Утром роль заблокированного скрыта. Днём обсуждение в чате и голосование: кого откатили — того роль видна всем.
              Разработчики побеждают, когда саботажников не осталось. Саботажники — когда их не меньше, чем остальных на связи.
            </Typography>
          </Box>
        )}

        {game.watching && (
          <Paper variant="outlined" sx={{ p: 1.5, mb: 2 }}>
            <Typography variant="body2">Вы зашли по ходу партии и смотрите до конца.</Typography>
          </Paper>
        )}

        {me && (
          <Paper
            variant="outlined"
            sx={{ p: 1.5, mb: 2, borderColor: ROLE_ACCENT[me.role], borderWidth: 2 }}
          >
            <Typography variant="subtitle1" sx={{ fontWeight: 800, color: ROLE_ACCENT[me.role] }}>
              {mafiaRoleLabel(me.role)}
              {!me.alive ? ' · вас уже нет в созвоне' : ''}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {mafiaRoleHint(me.role)}
            </Typography>
            {me.teammates.length > 0 && (
              <Typography variant="body2" sx={{ mt: 1 }}>
                В сговоре: {me.teammates.join(', ')}
              </Typography>
            )}
            {me.teammatePicks.length > 0 && (
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                Выбор напарников: {me.teammatePicks.map((pick) => `${pick.name} → ${pick.target || 'думает'}`).join(', ')}
              </Typography>
            )}
            {me.auditLog.length > 0 && (
              <Box sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                {me.auditLog.map((entry) => (
                  <Typography key={`${entry.round}-${entry.name}`} variant="body2">
                    Раунд {entry.round} · {entry.name}: {entry.saboteur ? 'подозрительный diff' : 'чистый коммит'}
                  </Typography>
                ))}
              </Box>
            )}
          </Paper>
        )}

        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
          {game.players.map((player) => {
            const isSelf = player.name === myName;
            const isSelected = selected === player.name;
            const canPick = Boolean(me?.canAct) && player.alive && (canTargetSelf || !isSelf);
            const label = (
              <Box sx={{ textAlign: 'left' }}>
                <Typography variant="body2" sx={{ fontWeight: 800 }}>
                  {player.name}{isSelf ? ' · вы' : ''}{player.voted ? ' · голос есть' : ''}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                  {player.role
                    ? `${mafiaRoleLabel(player.role)}${player.alive ? '' : ` · ${absenceLabel(player)}`}`
                    : absenceLabel(player)}
                </Typography>
              </Box>
            );
            const sx = {
              justifyContent: 'flex-start',
              textTransform: 'none',
              flex: '1 1 200px',
              opacity: player.alive ? 1 : 0.62,
              borderColor: player.role ? ROLE_ACCENT[player.role] : 'divider',
              borderWidth: 1,
              borderStyle: 'solid',
              borderRadius: 1,
              px: 1.5,
              py: 1
            };
            if (!canPick) {
              return (
                <Box key={player.name} sx={{ ...sx, bgcolor: isSelected ? 'action.selected' : 'transparent' }}>
                  {label}
                </Box>
              );
            }
            return (
              <Button
                key={player.name}
                variant={isSelected ? 'contained' : 'outlined'}
                onClick={() => store.socketService?.pickMafia(player.name)}
                sx={sx}
              >
                {label}
              </Button>
            );
          })}
        </Box>

        {store.isAdmin && (
          <Button
            variant="contained"
            onClick={() => store.socketService?.advanceMafia()}
            disabled={!game.active || (phase === 'lobby' && rosterCount < game.minPlayers)}
          >
            {HOST_ACTION[phase]}
          </Button>
        )}

        {game.log.length > 0 && (
          <Box sx={{ mt: 2.5 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.75 }}>Журнал</Typography>
            {game.log.map((entry) => (
              <Typography key={entry.id} variant="body2" color="text.secondary" sx={{ mb: 0.4 }}>
                {entry.text}
              </Typography>
            ))}
          </Box>
        )}

        <Typography variant="body2" sx={{ mt: 2, fontWeight: 700 }}>
          Чтобы закончить игру, перейдите на этап «Создание».
        </Typography>
      </Paper>
    </Box>
  );
});

export default MafiaView;
