import React, { lazy, Suspense, useState } from 'react';
import { observer } from 'mobx-react-lite';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Drawer,
  IconButton,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery
} from '@mui/material';
import ImageIcon from '@mui/icons-material/Image';
import FavoriteIcon from '@mui/icons-material/Favorite';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import OpenWithIcon from '@mui/icons-material/OpenWith';
import PersonIcon from '@mui/icons-material/Person';
import PeopleIcon from '@mui/icons-material/People';
import MusicNoteIcon from '@mui/icons-material/MusicNote';
import JoinInnerRoundedIcon from '@mui/icons-material/JoinInnerRounded';
import AccountTreeRoundedIcon from '@mui/icons-material/AccountTreeRounded';
import StarRateIcon from '@mui/icons-material/StarRate';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import BrushIcon from '@mui/icons-material/Brush';
import SportsEsportsIcon from '@mui/icons-material/SportsEsports';
import EditIcon from '@mui/icons-material/Edit';
import ChatIcon from '@mui/icons-material/Chat';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import MicIcon from '@mui/icons-material/Mic';
import EmojiEmotionsIcon from '@mui/icons-material/EmojiEmotions';
import PolicyIcon from '@mui/icons-material/Policy';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import ExitToAppIcon from '@mui/icons-material/ExitToApp';
import CloseIcon from '@mui/icons-material/Close';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import AddIcon from '@mui/icons-material/Add';
import AddCardIcon from '@mui/icons-material/AddCard';
import RemoveIcon from '@mui/icons-material/Remove';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import WallpaperIcon from '@mui/icons-material/Wallpaper';
import PetsIcon from '@mui/icons-material/Pets';
import FilterDramaIcon from '@mui/icons-material/FilterDrama';
import AutoModeIcon from '@mui/icons-material/AutoMode';
import CloudIcon from '@mui/icons-material/Cloud';
import WaterDropIcon from '@mui/icons-material/WaterDrop';
import AcUnitIcon from '@mui/icons-material/AcUnit';
import CelebrationIcon from '@mui/icons-material/Celebration';
import QuizIcon from '@mui/icons-material/Quiz';
import TheaterComedyIcon from '@mui/icons-material/TheaterComedy';
import BugReportIcon from '@mui/icons-material/BugReport';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { RetroStore } from '../store/RetroStore';
import { ACCENT_GRADIENT, ACCENT_GRADIENT_HOVER, ACCENT_SHADOW } from './readyButtonStyles';
import {
  CHARADES_WARMUP_MARKER,
  MAFIA_WARMUP_MARKER,
  DislikeIconId,
  LikeIconId,
  MAX_VOTE_LIMIT,
  MAX_WARMUP_QUESTION_LENGTH,
  MAX_WARMUP_QUESTIONS,
  MIN_VOTE_LIMIT,
  RoomFeatures,
  isCharadesWarmup,
  isMafiaWarmup,
  visibleWarmupQuestions
} from '../types';
import {
  DISLIKE_ICON_OPTIONS,
  LIKE_ICON_OPTIONS,
  VoteIcon
} from './VoteIcon';
import { readFloorCatEnabled, setFloorCatEnabled } from './floorCatPreference';
import {
  BoardWeatherPreview,
  readBoardWeatherEnabled,
  readBoardWeatherPreview,
  setBoardWeatherEnabled,
  setBoardWeatherPreview
} from './boardWeatherPreference';
import {
  NewYearThemePreview,
  readNewYearThemePreview,
  setNewYearThemePreview
} from './newYearThemePreference';

const AboutAppDialog = lazy(() => import('./AboutAppDialog'));
const BackgroundImageDialog = lazy(() => import('./BackgroundImageDialog'));

interface Props {
  store: RetroStore;
  open: boolean;
  onClose: () => void;
  themeMode: 'light' | 'dark';
  onToggleTheme: () => void;
  isUserListVisible: boolean;
  onToggleUserList: () => void;
}

interface FeatureToggleProps {
  active: boolean;
  label: string;
  tooltip: string;
  icon: React.ReactNode;
  onClick: () => void;
  showTooltip: boolean;
  disabled?: boolean;
}

const WEATHER_PREVIEW_OPTIONS: Array<{
  id: BoardWeatherPreview;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: 'auto', label: 'Как на улице', icon: <AutoModeIcon fontSize="small" /> },
  { id: 'clouds', label: 'Облака', icon: <CloudIcon fontSize="small" /> },
  { id: 'rain', label: 'Дождь', icon: <WaterDropIcon fontSize="small" /> },
  { id: 'snow', label: 'Снег', icon: <AcUnitIcon fontSize="small" /> }
];

const NEW_YEAR_PREVIEW_OPTIONS: Array<{
  id: NewYearThemePreview;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: 'auto', label: 'По календарю', icon: <AutoModeIcon fontSize="small" /> },
  { id: 'on', label: 'Показать', icon: <CelebrationIcon fontSize="small" /> },
  { id: 'off', label: 'Скрыть', icon: <VisibilityOffIcon fontSize="small" /> }
];

const FeatureToggle: React.FC<FeatureToggleProps> = ({ active, label, tooltip, icon, onClick, showTooltip, disabled = false }) => (
  <Tooltip
    title={tooltip}
    placement="top"
    enterDelay={400}
    disableHoverListener={!showTooltip}
    disableFocusListener={!showTooltip}
    disableTouchListener
  >
    <Button
      onClick={disabled ? undefined : onClick}
      variant="outlined"
      disableRipple={disabled}
      sx={{
        width: '100%',
        flexDirection: 'column',
        gap: 0.75,
        py: 1.5,
        px: 1,
        minHeight: 88,
        borderRadius: 2,
        textTransform: 'none',
        cursor: disabled ? 'default' : 'pointer',
        borderColor: active ? 'transparent' : 'divider',
        bgcolor: active ? '#5b54e8' : 'background.paper',
        backgroundImage: active ? ACCENT_GRADIENT : 'none',
        boxShadow: active ? ACCENT_SHADOW : 'none',
        color: active ? '#fff' : 'text.secondary',
        '&:hover': {
          bgcolor: active ? '#655df0' : (disabled ? 'background.paper' : 'action.hover'),
          backgroundImage: active ? (disabled ? ACCENT_GRADIENT : ACCENT_GRADIENT_HOVER) : 'none',
          borderColor: active ? 'transparent' : (disabled ? 'divider' : 'text.disabled'),
          boxShadow: active ? ACCENT_SHADOW : 'none',
        }
      }}
    >
      <Box sx={{ fontSize: 28, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {icon}
      </Box>
      <Typography variant="caption" sx={{ fontWeight: 600, lineHeight: 1.2, color: 'inherit' }}>
        {label}
      </Typography>
    </Button>
  </Tooltip>
);

const RoomSettingsSidebar: React.FC<Props> = observer(({ store, open, onClose, themeMode, onToggleTheme, isUserListVisible, onToggleUserList }) => {
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleteAllCardsDialogOpen, setIsDeleteAllCardsDialogOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isBackgroundDialogOpen, setIsBackgroundDialogOpen] = useState(false);
  const [catEnabled, setCatEnabled] = useState(readFloorCatEnabled);
  const [weatherEnabled, setWeatherEnabled] = useState(readBoardWeatherEnabled);
  const [weatherPreview, setWeatherPreview] = useState(readBoardWeatherPreview);
  const [newYearPreview, setNewYearPreview] = useState(readNewYearThemePreview);
  const [isQuestionsOpen, setIsQuestionsOpen] = useState(false);
  const [questionDrafts, setQuestionDrafts] = useState<string[]>(['']);
  const showTooltips = useMediaQuery('(hover: hover) and (pointer: fine)');
  const features = store.roomFeatures;
  const canEditFeatures = store.isAdmin;
  const canDeleteRoom = store.canChangePhase();
  const warmupQuestions = store.room?.warmupQuestions ?? [];
  const questionsEnabled = visibleWarmupQuestions(warmupQuestions).length > 0;
  const charadesEnabled = isCharadesWarmup(warmupQuestions);
  const mafiaEnabled = isMafiaWarmup(warmupQuestions);

  const persistWarmupQuestions = (questions: string[]) => {
    if (!canEditFeatures) return;
    store.socketService?.setWarmupQuestions(questions);
  };

  const openQuestionsEditor = () => {
    const current = visibleWarmupQuestions(warmupQuestions);
    setQuestionDrafts(current.length > 0 ? current : ['']);
    setIsQuestionsOpen(true);
  };

  const saveQuestions = () => {
    const next = questionDrafts.map((question) => question.trim()).filter(Boolean);
    if (next.length === 0) return;
    persistWarmupQuestions(next);
    setIsQuestionsOpen(false);
  };

  const toggleQuestions = () => {
    if (!canEditFeatures) return;
    openQuestionsEditor();
  };

  const toggleCharades = () => {
    if (!canEditFeatures) return;
    persistWarmupQuestions(charadesEnabled ? [] : [CHARADES_WARMUP_MARKER]);
  };

  const toggleMafia = () => {
    if (!canEditFeatures) return;
    persistWarmupQuestions(mafiaEnabled ? [] : [MAFIA_WARMUP_MARKER]);
  };

  const updateFeature = <K extends keyof RoomFeatures>(key: K, value: RoomFeatures[K]) => {
    if (!canEditFeatures) return;
    store.requestRoomFeaturesUpdate({ ...features, [key]: value });
  };

  const toggleFeature = (key: keyof Omit<RoomFeatures, 'likesPerUser' | 'dislikesPerUser' | 'likeIcon' | 'dislikeIcon'>) => {
    updateFeature(key, !features[key]);
  };

  const changeVoteLimit = (
    field: 'likesPerUser' | 'dislikesPerUser',
    delta: number,
    disabled = false
  ) => {
    if (!canEditFeatures || disabled) return;
    const next = Math.min(MAX_VOTE_LIMIT, Math.max(MIN_VOTE_LIMIT, features[field] + delta));
    if (next !== features[field]) {
      updateFeature(field, next);
    }
  };

  const renderVoteLimitRow = (
    label: string,
    field: 'likesPerUser' | 'dislikesPerUser',
    disabled = false
  ) => (
    <Box
      sx={{
        mb: 1.5,
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        opacity: disabled ? 0.5 : 1
      }}
    >
      <Typography
        sx={{
          minWidth: 36,
          fontWeight: 700,
          fontSize: '1.25rem',
          lineHeight: 1,
          textAlign: 'center'
        }}
      >
        {features[field]}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
        {label}
      </Typography>
      <IconButton
        size="small"
        aria-label={`Уменьшить: ${label}`}
        disabled={!canEditFeatures || disabled || features[field] <= MIN_VOTE_LIMIT}
        onClick={() => changeVoteLimit(field, -1, disabled)}
      >
        <RemoveIcon fontSize="small" />
      </IconButton>
      <IconButton
        size="small"
        aria-label={`Увеличить: ${label}`}
        disabled={!canEditFeatures || disabled || features[field] >= MAX_VOTE_LIMIT}
        onClick={() => changeVoteLimit(field, 1, disabled)}
      >
        <AddIcon fontSize="small" />
      </IconButton>
    </Box>
  );

  const renderIconPickerRow = <T extends LikeIconId | DislikeIconId,>(
    label: string,
    type: 'like' | 'dislike',
    options: { id: T; label: string }[],
    selected: T,
    onSelect: (id: T) => void,
    disabled = false
  ) => (
    <Box
      sx={{
        mb: 1.5,
        opacity: disabled ? 0.5 : 1
      }}
    >
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
        {label}
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
        {options.map((option) => {
          const isSelected = option.id === selected;
          return (
            <Tooltip
              key={option.id}
              title={option.label}
              placement="top"
              enterDelay={400}
              disableHoverListener={!showTooltips}
              disableFocusListener={!showTooltips}
              disableTouchListener
            >
              <span>
                <IconButton
                  size="small"
                  aria-label={option.label}
                  aria-pressed={isSelected}
                  disabled={!canEditFeatures || disabled}
                  onClick={() => onSelect(option.id)}
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: 1.5,
                    border: '1px solid',
                    borderColor: isSelected ? '#6c63ff' : 'divider',
                    bgcolor: isSelected ? 'rgba(108, 99, 255, 0.16)' : 'background.paper',
                    '&:hover': {
                      bgcolor: disabled ? 'background.paper' : 'action.hover'
                    }
                  }}
                >
                  <VoteIcon type={type} id={option.id} size={24} />
                </IconButton>
              </span>
            </Tooltip>
          );
        })}
      </Box>
    </Box>
  );

  return (
    <>
      <Drawer
        anchor="right"
        open={open}
        onClose={onClose}
        PaperProps={{
          sx: {
            width: { xs: '100%', sm: 340 },
            maxWidth: '100vw'
          }
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              px: 2,
              py: 1.5,
              borderBottom: 1,
              borderColor: 'divider'
            }}
          >
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Настройки
            </Typography>
            <IconButton onClick={onClose} aria-label="Закрыть настройки">
              <CloseIcon />
            </IconButton>
          </Box>

          <Box sx={{ flex: 1, overflowY: 'auto', p: 2 }}>
            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
              Интерфейс
            </Typography>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 1,
                mb: 2
              }}
            >
              <FeatureToggle
                active={themeMode === 'dark'}
                label="Тема"
                tooltip={themeMode === 'dark' ? 'Переключить на светлую тему' : 'Переключить на тёмную тему'}
                icon={themeMode === 'dark' ? <LightModeIcon fontSize="inherit" /> : <DarkModeIcon fontSize="inherit" />}
                onClick={onToggleTheme}
                showTooltip={showTooltips}
              />
              <FeatureToggle
                active={catEnabled}
                label="Котик"
                tooltip={catEnabled ? 'Скрыть котика на нижнем крае экрана' : 'Показать котика на нижнем крае экрана'}
                icon={<PetsIcon fontSize="inherit" />}
                onClick={() => {
                  const next = !catEnabled;
                  setCatEnabled(next);
                  setFloorCatEnabled(next);
                }}
                showTooltip={showTooltips}
              />
              <FeatureToggle
                active={weatherEnabled}
                label="Погода"
                tooltip={weatherEnabled ? 'Скрыть погоду за карточками' : 'Показать погоду за карточками'}
                icon={<FilterDramaIcon fontSize="inherit" />}
                onClick={() => {
                  const next = !weatherEnabled;
                  setWeatherEnabled(next);
                  setBoardWeatherEnabled(next);
                }}
                showTooltip={showTooltips}
              />
              <FeatureToggle
                active={isUserListVisible}
                label="Участники"
                tooltip={isUserListVisible ? 'Скрыть список участников' : 'Показать список участников'}
                icon={<PeopleIcon fontSize="inherit" />}
                onClick={onToggleUserList}
                showTooltip={showTooltips}
              />
              <FeatureToggle
                active={Boolean(features.backgroundImage)}
                label="Фон"
                tooltip={
                  !canEditFeatures
                    ? 'Только администратор может менять фон доски'
                    : features.backgroundImage
                      ? 'Изменить или убрать фоновое изображение. Фон видят все участники'
                      : 'Добавить фоновое изображение доски. Фон видят все участники'
                }
                icon={<WallpaperIcon fontSize="inherit" />}
                onClick={() => setIsBackgroundDialogOpen(true)}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.membersCanAddCards}
                label="А, давайте"
                tooltip={
                  features.membersCanAddCards
                    ? 'Участники могут добавлять карточки в колонку «А, давайте». Нажмите, чтобы разрешить добавление только администратору. Комментарии и реакции остаются доступны всем'
                    : 'Только администратор может добавлять карточки в колонку «А, давайте». Комментарии и реакции доступны всем. Нажмите, чтобы разрешить добавление участникам'
                }
                icon={<AddCardIcon fontSize="inherit" />}
                onClick={() => toggleFeature('membersCanAddCards')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
            </Box>

            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                Новогодняя тема с декабря до середины января
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                {NEW_YEAR_PREVIEW_OPTIONS.map((option) => {
                  const active = newYearPreview === option.id;
                  return (
                    <Button
                      key={option.id}
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        setNewYearPreview(option.id);
                        setNewYearThemePreview(option.id);
                      }}
                      startIcon={option.icon}
                      sx={{
                        textTransform: 'none',
                        borderRadius: 2,
                        px: 1,
                        minWidth: 0,
                        borderColor: active ? 'transparent' : 'divider',
                        bgcolor: active ? '#5b54e8' : 'background.paper',
                        backgroundImage: active ? ACCENT_GRADIENT : 'none',
                        boxShadow: active ? ACCENT_SHADOW : 'none',
                        color: active ? '#fff' : 'text.secondary',
                        '&:hover': {
                          bgcolor: active ? '#655df0' : 'action.hover',
                          backgroundImage: active ? ACCENT_GRADIENT_HOVER : 'none',
                          borderColor: active ? 'transparent' : 'text.disabled',
                          boxShadow: active ? ACCENT_SHADOW : 'none'
                        }
                      }}
                    >
                      {option.label}
                    </Button>
                  );
                })}
              </Box>
            </Box>

            {weatherEnabled && (
              <Box sx={{ mb: 2 }}>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                  Погода на этом устройстве
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                  {WEATHER_PREVIEW_OPTIONS.map((option) => {
                    const active = weatherPreview === option.id;
                    return (
                      <Button
                        key={option.id}
                        size="small"
                        variant="outlined"
                        onClick={() => {
                          setWeatherPreview(option.id);
                          setBoardWeatherPreview(option.id);
                        }}
                        startIcon={option.icon}
                        sx={{
                          textTransform: 'none',
                          borderRadius: 2,
                          px: 1,
                          minWidth: 0,
                          borderColor: active ? 'transparent' : 'divider',
                          bgcolor: active ? '#5b54e8' : 'background.paper',
                          backgroundImage: active ? ACCENT_GRADIENT : 'none',
                          boxShadow: active ? ACCENT_SHADOW : 'none',
                          color: active ? '#fff' : 'text.secondary',
                          '&:hover': {
                            bgcolor: active ? '#655df0' : 'action.hover',
                            backgroundImage: active ? ACCENT_GRADIENT_HOVER : 'none',
                            borderColor: active ? 'transparent' : 'text.disabled',
                            boxShadow: active ? ACCENT_SHADOW : 'none'
                          }
                        }}
                      >
                        {option.label}
                      </Button>
                    );
                  })}
                </Box>
              </Box>
            )}

            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1.5 }}>
              Включенные функции
            </Typography>

            {!canEditFeatures && (
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Только администратор может менять настройки функций.
              </Typography>
            )}

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 1,
                mb: 2
              }}
            >
              <FeatureToggle
                active={features.mediaEnabled}
                label="Медиа"
                tooltip="Разрешить изображения на карточках"
                icon={<ImageIcon fontSize="inherit" />}
                onClick={() => toggleFeature('mediaEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.reactionsEnabled}
                label="Реакции"
                tooltip="Разрешить эмодзи-реакции на карточках"
                icon={<FavoriteIcon fontSize="inherit" />}
                onClick={() => toggleFeature('reactionsEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.commentsEnabled}
                label="Комментарии"
                tooltip="Разрешить комментарии к карточкам"
                icon={<ChatBubbleOutlineIcon fontSize="inherit" />}
                onClick={() => toggleFeature('commentsEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.moveCardsEnabled}
                label="Перемещение"
                tooltip="Разрешить участникам перетаскивать свои карточки между колонками. Администратор может перетаскивать любые карточки всегда"
                icon={<OpenWithIcon fontSize="inherit" />}
                onClick={() => toggleFeature('moveCardsEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.anonymousEnabled}
                label="Аноним"
                tooltip="Скрыть имена авторов на карточках"
                icon={<PersonIcon fontSize="inherit" />}
                onClick={() => toggleFeature('anonymousEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.hideCardTextDuringCreation}
                label="Скрытие"
                tooltip="Скрывать текст чужих карточек на этапе создания (админ видит все). В колонке «А, давайте» чужие карточки тоже скрываются, если участникам разрешено их добавлять"
                icon={<VisibilityOffIcon fontSize="inherit" />}
                onClick={() => toggleFeature('hideCardTextDuringCreation')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.dislikesEnabled}
                label="Дизлайки"
                tooltip="Разрешить дизлайки при голосовании"
                icon={<VoteIcon type="dislike" id={features.dislikeIcon} size={28} />}
                onClick={() => toggleFeature('dislikesEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.musicEnabled}
                label="Музыка"
                tooltip="Включить фоновую музыку и таймер"
                icon={<MusicNoteIcon fontSize="inherit" />}
                onClick={() => toggleFeature('musicEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.groupingEnabled}
                label="Группировка"
                tooltip="Добавить этап группировки: администратор объединяет похожие карточки вместе с командой"
                icon={<JoinInnerRoundedIcon fontSize="inherit" />}
                onClick={() => toggleFeature('groupingEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={questionsEnabled}
                label="Вопросы"
                tooltip="Разминка с вопросами: команда отвечает, затем видит ответы анонимно. Можно включить уже в созданной комнате"
                icon={<QuizIcon fontSize="inherit" />}
                onClick={toggleQuestions}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={charadesEnabled}
                label="Шарады"
                tooltip="Разминка-шарады: случайный игрок рисует слово, остальные угадывают в чате. Можно включить уже в созданной комнате"
                icon={<TheaterComedyIcon fontSize="inherit" />}
                onClick={toggleCharades}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={mafiaEnabled}
                label="Мафия"
                tooltip="Разминка «Инцидент»: ночью саботажники роняют прод, днём команда ищет их на стендапе. Нужно минимум 4 человека"
                icon={<BugReportIcon fontSize="inherit" />}
                onClick={toggleMafia}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.roadmapEnabled}
                label="Дорожная карта"
                tooltip="Добавить этап дорожной карты: разобрать проблемные карточки в анализе, задаче и результате"
                icon={<AccountTreeRoundedIcon fontSize="inherit" />}
                onClick={() => toggleFeature('roadmapEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.retroRatingEnabled}
                label="Оценка ретро"
                tooltip="Добавить этап оценки ретроспективы"
                icon={<StarRateIcon fontSize="inherit" />}
                onClick={() => toggleFeature('retroRatingEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.sprintVipEnabled}
                label="VIP спринта"
                tooltip="Голосование за VIP участника спринта"
                icon={<EmojiEventsIcon fontSize="inherit" />}
                onClick={() => toggleFeature('sprintVipEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.drawingEnabled}
                label="Рисование"
                tooltip="Разрешить рисование на доске"
                icon={<BrushIcon fontSize="inherit" />}
                onClick={() => toggleFeature('drawingEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.arkanoidEnabled}
                label="Arkanoid"
                tooltip="Разрешить игру Arkanoid на этапах создания, группировки и голосования. Если выключено, статистика игры скрывается"
                icon={<SportsEsportsIcon fontSize="inherit" />}
                onClick={() => toggleFeature('arkanoidEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.cardEditingEnabled}
                label="Правка"
                tooltip="Разрешить редактирование и удаление карточек"
                icon={<EditIcon fontSize="inherit" />}
                onClick={() => toggleFeature('cardEditingEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.chatEnabled}
                label="Чат"
                tooltip="Показать чат комнаты"
                icon={<ChatIcon fontSize="inherit" />}
                onClick={() => toggleFeature('chatEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.readyEnabled}
                label="Готовность"
                tooltip="Показывать статус готовности участников"
                icon={<CheckCircleOutlineIcon fontSize="inherit" />}
                onClick={() => toggleFeature('readyEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.facilitatorEnabled}
                label="Ведущий"
                tooltip="Случайно выбрать ведущего на этапе обсуждения"
                icon={<MicIcon fontSize="inherit" />}
                onClick={() => toggleFeature('facilitatorEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.discussionActionsEnabled}
                label="Жесты"
                tooltip="На этапе обсуждения показывать кнопки реакций, поднятой руки и отметки «Я автор»"
                icon={<EmojiEmotionsIcon fontSize="inherit" />}
                onClick={() => toggleFeature('discussionActionsEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
              <FeatureToggle
                active={features.contentModerationEnabled}
                label="Цензура"
                tooltip="Проверять текст карточек, комментариев и чата на нецензурную лексику"
                icon={<PolicyIcon fontSize="inherit" />}
                onClick={() => toggleFeature('contentModerationEnabled')}
                showTooltip={showTooltips}
                disabled={!canEditFeatures}
              />
            </Box>

            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
              Голосование за карточки
            </Typography>
            {renderVoteLimitRow('Макс. кол-во лайков', 'likesPerUser')}
            {renderVoteLimitRow('Макс. кол-во дизлайков', 'dislikesPerUser', !features.dislikesEnabled)}
            {renderIconPickerRow(
              'Иконка лайков',
              'like',
              LIKE_ICON_OPTIONS,
              features.likeIcon,
              (id) => updateFeature('likeIcon', id)
            )}
            {renderIconPickerRow(
              'Иконка дизлайков',
              'dislike',
              DISLIKE_ICON_OPTIONS,
              features.dislikeIcon,
              (id) => updateFeature('dislikeIcon', id),
              !features.dislikesEnabled
            )}

            <Box sx={{ mt: 'auto', display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Button
                fullWidth
                variant="outlined"
                startIcon={<ExitToAppIcon />}
                onClick={() => {
                  onClose();
                  store.socketService?.leaveRoom();
                }}
              >
                Выйти из комнаты
              </Button>
              {store.isAdmin && (
                <Button
                  fullWidth
                  variant="outlined"
                  color="error"
                  startIcon={<DeleteSweepIcon />}
                  disabled={store.cards.length === 0}
                  onClick={() => setIsDeleteAllCardsDialogOpen(true)}
                >
                  Удалить все карточки
                </Button>
              )}
              {canDeleteRoom && (
                <Button
                  fullWidth
                  variant="outlined"
                  color="error"
                  startIcon={<DeleteForeverIcon />}
                  onClick={() => setIsDeleteDialogOpen(true)}
                >
                  Удалить комнату
                </Button>
              )}
              <Button
                fullWidth
                variant="text"
                color="inherit"
                startIcon={<InfoOutlinedIcon />}
                onClick={() => setIsAboutOpen(true)}
                aria-label="О приложении"
                sx={{ mt: 1, color: 'text.secondary' }}
              >
                О приложении
              </Button>
            </Box>
          </Box>
        </Box>
      </Drawer>

      <Dialog open={isQuestionsOpen} onClose={() => setIsQuestionsOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Вопросы для разминки</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 1 }}>
            Команда сначала ответит на эти вопросы, потом увидит ответы анонимно. Шарады при сохранении выключатся.
          </DialogContentText>
          {questionDrafts.map((question, index) => (
            <Box key={index} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
              <TextField
                autoFocus={index === 0}
                fullWidth
                label={`Вопрос ${index + 1}`}
                margin="dense"
                value={question}
                inputProps={{ maxLength: MAX_WARMUP_QUESTION_LENGTH }}
                onChange={(event) => {
                  const next = [...questionDrafts];
                  next[index] = event.target.value;
                  setQuestionDrafts(next);
                }}
              />
              <IconButton
                sx={{ mt: 1.25 }}
                aria-label="Удалить вопрос"
                disabled={questionDrafts.length <= 1 && !question.trim()}
                onClick={() => {
                  const next = questionDrafts.filter((_, itemIndex) => itemIndex !== index);
                  setQuestionDrafts(next.length > 0 ? next : ['']);
                }}
              >
                <DeleteOutlineIcon />
              </IconButton>
            </Box>
          ))}
          <Button
            startIcon={<AddIcon />}
            onClick={() => setQuestionDrafts([...questionDrafts, ''])}
            disabled={questionDrafts.length >= MAX_WARMUP_QUESTIONS}
            sx={{ mt: 0.5 }}
          >
            Добавить вопрос
          </Button>
        </DialogContent>
        <DialogActions>
          {questionsEnabled && (
            <Button
              color="inherit"
              onClick={() => {
                persistWarmupQuestions([]);
                setIsQuestionsOpen(false);
              }}
              sx={{ mr: 'auto' }}
            >
              Выключить
            </Button>
          )}
          <Button onClick={() => setIsQuestionsOpen(false)}>Отмена</Button>
          <Button
            variant="contained"
            onClick={saveQuestions}
            disabled={!questionDrafts.some((question) => question.trim())}
          >
            Сохранить
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={isDeleteAllCardsDialogOpen} onClose={() => setIsDeleteAllCardsDialogOpen(false)}>
        <DialogTitle>Удалить все карточки?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Вы точно хотите удалить все карточки? Это действие нельзя отменить.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIsDeleteAllCardsDialogOpen(false)}>Отмена</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              setIsDeleteAllCardsDialogOpen(false);
              store.socketService?.deleteAllCards();
            }}
          >
            Удалить все
          </Button>
        </DialogActions>
      </Dialog>

      {isAboutOpen && (
        <Suspense fallback={null}>
          <AboutAppDialog open onClose={() => setIsAboutOpen(false)} />
        </Suspense>
      )}
      {isBackgroundDialogOpen && (
        <Suspense fallback={null}>
          <BackgroundImageDialog
            open
            currentValue={features.backgroundImage}
            onClose={() => setIsBackgroundDialogOpen(false)}
            onSave={(value) => store.requestRoomBackgroundUpdate(value)}
          />
        </Suspense>
      )}

      <Dialog open={isDeleteDialogOpen} onClose={() => setIsDeleteDialogOpen(false)}>
        <DialogTitle>Удалить комнату?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Комната будет удалена безвозвратно для всех участников.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIsDeleteDialogOpen(false)}>Отмена</Button>
          <Button
            color="error"
            onClick={() => {
              setIsDeleteDialogOpen(false);
              onClose();
              store.socketService?.deleteRoom();
            }}
          >
            Удалить
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
});

export default RoomSettingsSidebar;
