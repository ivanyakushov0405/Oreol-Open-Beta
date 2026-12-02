import { useEffect, useState } from 'react';
import { api, ApiError } from '../../shared/api';
import { Icon } from '../../shared/icons';
import { plural, t } from '../../shared/i18n';
import { SERVER_UPDATED, type Channel, type Server } from '../../shared/model';
import { Dialog } from '../../shared/ui/Dialog';
import { HoldButton } from '../../shared/ui/HoldButton';
import { Select } from '../../shared/ui/Select';

export const MAX_CHANNEL_NAME = 32;
type Kind = Channel['kind'];

/**
 * Same shape the server stores. Text: lowercase, dashes for spaces, only letters, digits, dash and underscore.
 * Voice: case and single spaces kept.
 */
export const channelName = (v: string, kind: Kind) =>
  kind === 'voice'
    ? v.replace(/[^\p{L}\p{N}_ .'-]/gu, '').replace(/\s{2,}/g, ' ').replace(/^[\s_.'-]+/, '')
    : v
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^\p{L}\p{N}_-]/gu, '')
        .replace(/-{2,}/g, '-')
        .replace(/^[-_]+/, '');
/** What is sent: trailing separators the user was still typing are dropped. */
const finalName = (v: string) => v.replace(/[\s_.'-]+$/, '');

const channelsPath = (server: Server, c?: Channel) =>
  `/api/servers/${encodeURIComponent(server.id)}/channels${c ? '/' + encodeURIComponent(c.id) : ''}`;
const applyServer = (srv: Server) => window.dispatchEvent(new CustomEvent<Server>(SERVER_UPDATED, { detail: srv }));
const failText = (err: unknown, fallback: string) => (err instanceof ApiError ? err.fields.name || err.message : fallback);

function NameField({ kind, value, error, hint, onChange }: { kind: Kind; value: string; error: string; hint: string; onChange: (v: string) => void }) {
  return (
    <label className="acc-input">
      <span className="field-label">{t('Название канала')}</span>
      <span className="ch-name-input">
        <Icon name={kind === 'voice' ? 'voice' : 'chats'} size={18} />
        <input
          className="input"
          autoFocus
          value={value}
          maxLength={MAX_CHANNEL_NAME}
          placeholder={kind === 'voice' ? t('Новый голосовой') : t('новый-канал')}
          enterKeyHint="done"
          onChange={(e) => onChange(channelName(e.target.value, kind))}
        />
      </span>
      {error ? <span className="field-hint error">{error}</span> : <span className="field-hint">{hint}</span>}
    </label>
  );
}

const NO_CATEGORY = '';
/** The category a new channel of this kind goes to unless one is picked: the base one of its kind. */
const defaultCategory = (server: Server, kind: Kind) => server.categories.find((g) => g.base === kind)?.id ?? null;

export function CreateChannelDialog({
  server,
  kind: initialKind = 'text',
  category: initialCategory,
  onClose,
  onCreated,
}: {
  server: Server;
  kind?: Kind;
  /** Picked by where the dialog opened (a category's "+"); otherwise the base category of the kind. */
  category?: number | null;
  onClose: () => void;
  onCreated?: (c: Channel) => void;
}) {
  const [kind, setKind] = useState<Kind>(initialKind);
  const [category, setCategory] = useState<number | null>(initialCategory !== undefined ? initialCategory : defaultCategory(server, initialKind));
  // Switching the kind moves an untouched choice to that kind's base category.
  const [categoryPicked, setCategoryPicked] = useState(initialCategory !== undefined);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = finalName(name);
    if (!clean || busy) return;
    setBusy(true);
    setError('');
    try {
      const r = await api<{ server: Server; channel: Channel }>(channelsPath(server), { method: 'POST', body: { name: clean, kind, category } });
      applyServer(r.server);
      onClose();
      onCreated?.(r.channel);
    } catch (err) {
      setError(failText(err, t('Не удалось создать канал')));
      setBusy(false);
    }
  };
  const switchKind = (k: Kind) => {
    setKind(k);
    if (!categoryPicked) setCategory(defaultCategory(server, k));
    setName((v) => channelName(v, k));
    setError('');
  };
  return (
    <Dialog title={t('Создать канал')} onClose={onClose}>
      <form className="dialog-form create-channel-form" onSubmit={submit}>
        <div className="acc-input">
          <span className="field-label" id="ch-kind-label">
            {t('Тип канала')}
          </span>
          <div className="seg ch-kind" role="radiogroup" aria-labelledby="ch-kind-label">
            <SlidingSelection value={kind} />
            {(['text', 'voice'] as const).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={kind === k} className={kind === k ? 'on' : ''} onClick={() => switchKind(k)}>
                <Icon name={k === 'voice' ? 'voice' : 'chats'} size={18} />
                {k === 'voice' ? t('Голосовой') : t('Текстовый')}
              </button>
            ))}
          </div>
          <span className="field-hint ch-kind-hint">
            <span aria-hidden={kind !== 'text'}>{t('Сообщения, фото, видео, файлы и ссылки')}</span>
            <span aria-hidden={kind !== 'voice'}>{t('Звонки с камерой и демонстрацией экрана, у канала есть свой чат')}</span>
          </span>
        </div>
        {server.categories.length > 0 && (
          <div className="acc-input">
            <span className="field-label">{t('Категория')}</span>
            <Select
              value={category == null ? NO_CATEGORY : String(category)}
              options={[{ id: NO_CATEGORY, label: t('Без категории') }, ...server.categories.map((g) => ({ id: String(g.id), label: g.name }))]}
              onChange={(id) => {
                setCategory(id === NO_CATEGORY ? null : Number(id));
                setCategoryPicked(true);
              }}
            />
          </div>
        )}
        <NameField
          kind={kind}
          value={name}
          error={error}
          hint={kind === 'voice' ? t('Можно с заглавными буквами и пробелами') : t('Строчные буквы, пробелы станут дефисами')}
          onChange={(v) => {
            setName(v);
            setError('');
          }}
        />
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t('Отмена')}
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !finalName(name)}>
            {busy ? t('Создаём…') : t('Создать')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function RenameChannelDialog({ server, channel, onClose }: { server: Server; channel: Channel; onClose: () => void }) {
  const [name, setName] = useState(channel.name);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const clean = finalName(name);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clean || busy) return;
    if (clean === channel.name) return onClose();
    setBusy(true);
    setError('');
    try {
      const r = await api<{ server: Server }>(channelsPath(server, channel), { method: 'PATCH', body: { name: clean } });
      applyServer(r.server);
      onClose();
    } catch (err) {
      setError(failText(err, t('Не удалось переименовать канал')));
      setBusy(false);
    }
  };
  return (
    <Dialog title={t('Переименовать канал')} onClose={onClose}>
      <form className="dialog-form" onSubmit={submit}>
        <NameField
          kind={channel.kind}
          value={name}
          error={error}
          hint={t('Адрес канала не изменится')}
          onChange={(v) => {
            setName(v);
            setError('');
          }}
        />
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t('Отмена')}
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !clean}>
            {busy ? t('Сохраняем…') : t('Сохранить')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function DeleteChannelDialog({ server, channel, onClose }: { server: Server; channel: Channel; onClose: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    api<{ messages: number }>(channelsPath(server, channel)).then(
      (r) => alive && setCount(r.messages),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [server, channel]);
  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await api<{ server: Server }>(channelsPath(server, channel), { method: 'DELETE' });
      applyServer(r.server);
      onClose();
    } catch (err) {
      setError(failText(err, t('Не удалось удалить канал')));
      setBusy(false);
    }
  };
  return (
    <Dialog title={t('Удалить канал «{0}»?', { 0: channel.name })} onClose={onClose}>
      <div className="dialog-form">
        <p className="ch-del-count">
          {count == null ? ' ' : count ? t('В канале {0}', { 0: plural(count, 'сообщение', 'сообщения', 'сообщений') }) : t('В канале нет сообщений')}
        </p>
        <p className="hint" style={{ margin: 0 }}>
          {channel.kind === 'voice'
            ? t('Канал и его чат удалятся у всех участников, звонок в нём завершится. Отменить это нельзя.')
            : t('Канал и все его сообщения удалятся у всех участников. Отменить это нельзя.')}
        </p>
        {error && <p className="field-hint error">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t('Отмена')}
          </button>
          <HoldButton onDone={remove} disabled={busy}>
            <Icon name="trash" size={20} />
            {t('Удалить канал')}
          </HoldButton>
        </div>
      </div>
    </Dialog>
  );
}
import { SlidingSelection } from '../../shared/ui/SlidingSelection';
