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
import Nightlight from '@mui/icons-material/NightlightRound';
import Sun from '@mui/icons-material/WbSunnyRounded';
import { MafiaChat, MafiaResults, MafiaRules } from './MafiaPanels';
import './MafiaTable.css';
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
    if (me?.confirmed) return 'Выбор подтверждён. Ждём остальных игроков.';
    if (phase === 'night' && me?.canAct) return 'Выберите цель. Общий чат спит, напарники-саботажники видят выбор друг друга.';
    if (phase === 'night') return 'Ночь. Общий чат спит, утром будет стендап.';
    if (phase === 'dawn') return game.log.at(-1)?.text;
    if (phase === 'day') return 'Обсуждайте в чате, кто роняет прод. Потом команда голосует.';
    if (phase === 'vote' && me?.canAct) return 'Один голос. Большинство решает, ничья никого не откатывает.';
    if (phase === 'vote') return 'Ждём голоса тех, кто ещё в созвоне.';
    if (phase === 'verdict') return game.log.at(-1)?.text;
    if (game.winner === 'developers') return 'Команда удержала прод.';
    return 'Саботажники дожали релиз.';
  })();

  return (
    <Box sx={{ minHeight: '100%', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', p: 2 }}>
      <Paper elevation={3} sx={{ width: '100%', maxWidth: 920, minWidth: 0, overflowWrap: 'anywhere', p: { xs: 1.5, md: 3 }, borderRadius: 1 }}>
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
              Утром роль выбывшего скрыта. Днём команда обсуждает подозреваемых и голосует.
              Разработчики побеждают, когда саботажников не осталось. Саботажники — когда их не меньше, чем остальных на связи.
            </Typography>
            <MafiaRules settings={game.settings} change={store.isAdmin ? patch => store.socketService?.configureMafia(patch) : undefined} />
          </Box>
        )}

        {game.watching && (
          <Paper variant="outlined" sx={{ p: 1.5, mb: 2 }}>
            <Typography variant="body2">Вы зашли по ходу партии и смотрите до конца.</Typography>
          </Paper>
        )}

        {me && phase !== 'ended' && (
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

        <div className="mafia-stage" data-phase={phase}>
          <div className={game.players.length <= 12 && game.players.length >= 4 ? 'mafia-table mafia-ring' : 'mafia-table'}>
            <div className="mafia-center" key={phase}>
              {phase === 'night' ? <Nightlight /> : <Sun />}
              <strong>{remaining || (phase === 'ended' ? 'Итоги' : 'Лобби')}</strong>
              {phase === 'vote'
                ? `Голоса · ${game.players.filter(p => p.voted).length} из ${game.players.filter(p => p.alive).length}`
                : game.round ? `Раунд ${game.round}` : `Игроков · ${rosterCount}`}
            </div>
            {game.players.map((player, index) => {
              const self = player.name === myName;
              const canPick = me?.canAct && player.alive && (canTargetSelf || !self);
              const angle = index * 2 * Math.PI / game.players.length;
              const allies = me?.teammatePicks.filter(pick => pick.target === player.name).map(pick => pick.name);
              const status = player.role ? mafiaRoleLabel(player.role) : player.voted ? 'Голос принят' : absenceLabel(player);
              return (
                <button type="button" key={player.name} className="mafia-seat" disabled={!canPick}
                  aria-pressed={selected === player.name} data-out={!player.alive}
                  title={[player.name, status, ...(allies || [])].join(' · ')}
                  style={{ left: `${50 + 40 * Math.sin(angle)}%`, top: `${50 - 39 * Math.cos(angle)}%` }}
                  onClick={() => store.socketService?.pickMafia(player.name)}>
                  <span className="mafia-avatar" aria-hidden style={{ background: `hsl(${index * 137}, 43%, 37%)` }}>
                    {Array.from(player.name)[0]?.toUpperCase()}
                  </span>
                  <b>{player.name}{self && ' · вы'}</b>
                  <small>{allies?.length ? `Цель · ${allies.join(', ')}` : status}</small>
                </button>
              );
            })}
          </div>
        </div>

        {me?.canAct && (
          <Box sx={{ mb: 2 }}>
            <Button variant="contained" disabled={!selected}
              onClick={() => selected && store.socketService?.pickMafia(selected, true)}>
              {selected ? `Подтвердить выбор · ${selected}` : 'Выберите игрока'}
            </Button>
            <Typography variant="body2" sx={{ mt: 1 }}>
              Подтверждение закрепит выбор. По таймеру засчитывается и неподтверждённый выбор.
            </Typography>
          </Box>
        )}
        {me?.chat && me.teammates.length > 0 && (
          <MafiaChat key={game.round} messages={me.chat} send={text => store.socketService?.chatMafia(text)} />
        )}
        {phase === 'ended' && <MafiaResults game={game} />}

        {store.isAdmin && (
          <Button
            variant="contained"
            onClick={() => store.socketService?.advanceMafia()}
            disabled={!game.active || (phase === 'lobby' && rosterCount < game.minPlayers)}
          >
            {HOST_ACTION[phase]}
          </Button>
        )}

        {phase !== 'ended' && game.log.length > 0 && (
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
