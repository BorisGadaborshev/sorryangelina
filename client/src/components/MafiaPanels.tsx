import React, { useEffect, useRef, useState } from 'react';
import { Box, Button, Checkbox, FormControlLabel, MenuItem, Paper, TextField, Typography } from '@mui/material';
import { observer } from 'mobx-react-lite';
import { MAFIA_MODES, MafiaAction, MafiaMessage, MafiaSettings, MafiaState, mafiaWinnerLine } from '../types';

const timers = [
  ['night', 'Ночь', [10, 15, 20, 30, 45, 60, 90, 120]],
  ['day', 'Обсуждение', [30, 45, 60, 90, 120, 180, 240, 300]],
  ['vote', 'Голосование', [10, 15, 20, 30, 40, 45, 60, 90, 120]]
] as const;

export const MafiaRules = observer(({ settings, change }: {
  settings: MafiaSettings;
  change?: (patch: Partial<MafiaSettings>) => void;
}) => (
  <Paper variant="outlined" sx={{ p: 2, mt: 2, borderRadius: 3 }}>
    <Typography fontWeight={800}>Правила партии</Typography>
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, my: 1.5 }}>
      {Object.entries(MAFIA_MODES).map(([name, mode]) => {
        const active = (Object.keys(mode) as (keyof MafiaSettings)[]).every(key => settings[key] === mode[key]);
        return <Button size="small" key={name} disabled={!change} aria-pressed={active}
          variant={active ? 'contained' : 'outlined'} onClick={() => change?.(mode)}>{name}</Button>;
      })}
    </Box>
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, py: 1 }}>
      {timers.map(([key, label, options]) => (
        <TextField select key={key} size="small" label={label} value={settings[key]} disabled={!change}
          sx={{ flex: '1 1 130px' }} onChange={event => change?.({ [key]: Number(event.target.value) })}>
          {Array.from(new Set<number>([...options, settings[key]])).map(value =>
            <MenuItem key={value} value={value}>{value} сек.</MenuItem>)}
        </TextField>
      ))}
    </Box>
    <FormControlLabel disabled={!change} control={<Checkbox checked={settings.autoAdvance}
      onChange={(_, autoAdvance) => change?.({ autoAdvance })} />} label="Закончить ночь и голосование, когда все подтвердят выбор" />
    <FormControlLabel disabled={!change} control={<Checkbox checked={settings.revealRole}
      onChange={(_, revealRole) => change?.({ revealRole })} />} label="Раскрывать роль после голосования" />
  </Paper>
));

export const MafiaChat = observer(({ messages, send }: {
  messages: MafiaMessage[];
  send: (text: string) => void;
}) => {
  const [draft, setDraft] = useState('');
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages]);
  return (
    <Paper variant="outlined" sx={{ p: 1.5, my: 2, borderRadius: 3 }}>
      <Typography fontWeight={800}>Ночной чат саботажников</Typography>
      <Typography variant="caption">Только для оставшихся в игре напарников. На рассвете чат очистится.</Typography>
      <Box ref={list} role="log" sx={{ maxHeight: 150, overflow: 'auto', overflowWrap: 'anywhere', my: 1 }}>
        {messages.map((message, i) => <Typography variant="body2" key={i}><b>{message.name}</b> · {message.text}</Typography>)}
      </Box>
      <Box component="form" sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }} onSubmit={event => {
        event.preventDefault();
        if (!draft.trim()) return;
        send(draft.trim());
        setDraft('');
      }}>
        <TextField sx={{ flex: '1 1 160px' }} size="small" label="Сообщение напарникам"
          inputProps={{ maxLength: 300 }} value={draft} onChange={event => setDraft(event.target.value)} />
        <Button type="submit" disabled={!draft.trim()}>Отправить</Button>
      </Box>
    </Paper>
  );
});

const actionText = ({ type, name, target, success }: MafiaAction) => {
  if (!target) return `${name} пропускает ход`;
  switch (type) {
    case 'attack': return `Атака · ${name} → ${target}`;
    case 'save': return `Защита · ${name} → ${target}${success ? ' · спасение' : ''}`;
    case 'audit': return `Проверка · ${name} → ${target} · ${success ? 'саботажник' : 'чисто'}`;
    case 'vote': return `Голос · ${name} → ${target}`;
  }
};

export const MafiaResults = observer(({ game }: { game: MafiaState }) => {
  const actions = game.log.flatMap(entry => entry.actions ?? []);
  const saboteurs = new Set(game.players.filter(player => player.role === 'saboteur').map(player => player.name));
  const votes = actions.filter(action => action.type === 'vote');
  const scores = game.players.map(({ name }) => ({
    name,
    hits: votes.filter(v => v.name === name && v.target && saboteurs.has(v.target)).length,
    received: votes.filter(v => v.target === name).length
  }));
  const town = scores.filter(p => !saboteurs.has(p.name));
  const team = scores.filter(p => saboteurs.has(p.name));
  const best = Math.max(0, ...town.map(p => p.hits));
  const least = Math.min(...team.map(p => p.received));
  return (
    <Box sx={{ my: 2, overflowWrap: 'anywhere' }}>
      <Typography variant="h6" fontWeight={800}>{game.winner && mafiaWinnerLine(game.winner)}</Typography>
      {best > 0 && <Typography>Лучший детектив · {town.filter(p => p.hits === best).map(p => p.name).join(', ')} · верных голосов {best}</Typography>}
      {votes.some(v => v.target) && team.length > 0 && <Typography>Мастер обмана · {team.filter(p => p.received === least).map(p => p.name).join(', ')} · голосов против {least}</Typography>}
      <Typography>Спасений за игру · {actions.filter(a => a.type === 'save' && a.success).length}</Typography>
      <Typography variant="h6" sx={{ mt: 2 }}>Ход партии</Typography>
      {game.log.map(entry => (
        <Box key={entry.id} sx={{ my: 1.5, pl: 2, borderLeft: '3px solid', borderColor: 'primary.light' }}>
          <Typography variant="subtitle2" fontWeight={800}>{entry.round && `Раунд ${entry.round} · `}{entry.text}</Typography>
          {entry.actions?.map(action => <Typography key={action.name} variant="body2">{actionText(action)}</Typography>)}
        </Box>
      ))}
    </Box>
  );
});
