import React, { useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { Box, Button, TextField, Typography } from '@mui/material';
import { RetroStore } from '../store/RetroStore';

interface Props {
  store: RetroStore;
  compact?: boolean;
  height?: number;
  showMessages?: boolean;
  placeholder?: string;
}

const ChatTerminal: React.FC<Props> = observer(({
  store,
  compact = false,
  height,
  showMessages = true,
  placeholder = 'Введите сообщение...'
}) => {
  const [draft, setDraft] = useState('');
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const messages = store.chatMessages.slice(-200);
  const nightSilence = store.mafia.active && store.mafia.phase === 'night';

  const handleSend = () => {
    const text = draftRef.current.trim();
    if (!text || (store.mafia.active && store.mafia.phase === 'night')) return;
    draftRef.current = '';
    setDraft('');
    store.socketService?.sendChatMessage(text);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    handleSend();
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: showMessages ? (height ?? (compact ? 220 : '100%')) : 'auto',
        minHeight: showMessages ? (height ?? (compact ? 220 : 0)) : 0,
        bgcolor: '#0f111a',
        color: '#d7e0ea',
        borderRadius: 1,
        border: '1px solid rgba(255,255,255,0.12)',
        overflow: 'hidden',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace'
      }}
    >
      {showMessages && (
      <Box sx={{ px: 1.25, py: 0.75, borderBottom: '1px solid rgba(255,255,255,0.1)', bgcolor: '#151a26' }}>
        <Typography variant="caption" sx={{ fontFamily: 'inherit', color: '#9bd0a6' }}>
          retro-chat@room:{store.room?.id || '---'}
        </Typography>
      </Box>
      )}

      {showMessages && (
      <Box sx={{ flex: 1, overflowY: 'auto', p: 1.25 }}>
        {messages.length === 0 ? (
          <Typography variant="caption" sx={{ color: '#8b93a7', fontFamily: 'inherit' }}>
            {'> Чат пуст. Напишите первое сообщение.'}
          </Typography>
        ) : (
          messages.map((message) => (
            <Box key={message.id} sx={{ mb: 0.75 }}>
              <Typography variant="caption" sx={{ display: 'block', fontFamily: 'inherit', color: '#8b93a7' }}>
                [{new Date(message.timestamp).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}] {message.userName}
              </Typography>
              <Typography variant="body2" sx={{ fontFamily: 'inherit', wordBreak: 'break-word' }}>
                {`> ${message.text}`}
              </Typography>
            </Box>
          ))
        )}
      </Box>
      )}

      <Box
        component="form"
        onSubmit={submit}
        sx={{ p: 1, borderTop: showMessages ? '1px solid rgba(255,255,255,0.1)' : 0, bgcolor: '#151a26', display: 'flex', gap: 1 }}
      >
        <TextField
          size="small"
          fullWidth
          placeholder={nightSilence ? 'Ночью чат спит. Обсуждение на стендапе.' : placeholder}
          value={draft}
          disabled={nightSilence}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            handleSend();
          }}
          inputProps={{ enterKeyHint: 'send' }}
          InputProps={{
            sx: {
              fontFamily: 'inherit',
              color: '#d7e0ea',
              bgcolor: '#0f111a'
            }
          }}
        />
        <Button type="submit" variant="contained" disabled={nightSilence || !draft.trim()}>
          Отпр.
        </Button>
      </Box>
    </Box>
  );
});

export default ChatTerminal;
