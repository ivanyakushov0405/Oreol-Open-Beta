import { useState } from 'react';
import type { AppState } from '../../app/useAppState';
import { Icon } from '../../shared/icons';
import type { Channel, Server } from '../../shared/model';
import { justArrived, roomUnread, UnreadBadge } from '../chat/unread';
import { VoiceUserRow } from '../voice/VoiceUserRow';
import { usePeerAnim } from '../voice/peerAnim';
import { t } from '../../shared/i18n';
import { useMuted } from '../notifications/mute';
import { CreateChannelDialog } from './CreateChannel';

function MutedMark({ room }: { room: string }) {
  if (!useMuted(room)) return null;
  return (
    <span className="ch-muted" title={t('Уведомления выключены')} aria-label={t('Уведомления выключены')}>
      <Icon name="bell-off" size={12} />
    </span>
  );
}

type Badge = (c: Channel) => React.ReactNode;
type OnUser = (name: string, row: HTMLElement) => void;

function VoiceChannelRow({ app, c, active, badge, onOpen, onUser }: { app: AppState; c: Channel; active: boolean; badge: Badge; onOpen: (c: Channel) => void; onUser?: OnUser }) {
  const users = app.usersIn(c.room);
  const mine = app.voice.state !== 'idle' && app.voice.channel === c.room;
  // Animate only when someone else joins or leaves; on our own join/leave the list switches source and must not jump.
  const rows = usePeerAnim(users, (p) => p.identity, `${c.room}:${app.voiceSourceOf(c.room)}`, 1500);
  return (
    <div>
      <button className={'channel' + (active ? ' on' : '') + (users.length ? ' live' : '') + (mine ? ' mine' : '')}
        data-voice-unjoined={!(mine && app.voice.state === 'connected') || undefined} onClick={() => onOpen(c)}>
        <Icon name="voice" size={18} />
        <span className="name">{c.name}</span>
        <MutedMark room={c.room} />
        {badge(c)}
      </button>
      {rows.length > 0 && (
        <div className="voice-users">
          {rows.map((r) => (
            <VoiceUserRow key={r.key} p={r.item} anim={r.anim} onOpen={onUser} />
          ))}
        </div>
      )}
    </div>
  );
}

const LS_COLLAPSED = 'oreol.collapsed';
type Collapsed = Record<string, number[]>;
const readCollapsed = (): Collapsed => {
  try {
    return JSON.parse(localStorage.getItem(LS_COLLAPSED) || '{}') as Collapsed;
  } catch {
    return {};
  }
};

/** Categories folded in the panel, per server, kept across reloads. */
function useCollapsed(serverId: string) {
  const [all, setAll] = useState(readCollapsed);
  const list = all[serverId] ?? [];
  const toggle = (id: number) =>
    setAll((prev) => {
      const cur = prev[serverId] ?? [];
      const next = { ...prev, [serverId]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] };
      if (!next[serverId].length) delete next[serverId];
      try {
        localStorage.setItem(LS_COLLAPSED, JSON.stringify(next));
      } catch {
        // Storage off: folding still works until reload.
      }
      return next;
    });
  return { isCollapsed: (id: number) => list.includes(id), toggle };
}

function SectionHead({ title, collapsed, onToggle, onAdd }: { title: string; collapsed: boolean; onToggle: () => void; onAdd?: () => void }) {
  return (
    <div className="section-title overline ch-head">
      <button type="button" className={'ch-fold' + (collapsed ? ' folded' : '')} aria-expanded={!collapsed} onClick={onToggle}>
        <Icon name="chevron-down" size={14} />
        <span>{title}</span>
      </button>
      {onAdd && <button type="button" className="icon-btn ch-add" title={t('Создать канал')} aria-label={t('Создать канал')} onClick={onAdd}>
        <Icon name="plus" size={16} />
      </button>}
    </div>
  );
}

/** Channels in the server's order: the ones outside categories first, then each category under its title. */
export function channelGroups(server: Server) {
  const cats = server.categories ?? [];
  const inCat = (c: Channel) => c.category != null && cats.some((g) => g.id === c.category);
  return {
    loose: server.channels.filter((c) => !inCat(c)),
    groups: cats.map((g) => ({ cat: g, channels: server.channels.filter((c) => c.category === g.id) })),
  };
}

export function ChannelList({
  app,
  active,
  onOpen,
  onUser,
}: {
  app: AppState;
  active: string | null;
  onOpen: (c: Channel) => void;
  /** A person in a voice channel was clicked; without it their profile opens. */
  onUser?: OnUser;
}) {
  const [creating, setCreating] = useState<{ kind: Channel['kind']; category: number | null } | null>(null);
  const canManageChannels = app.server.ownerId === app.me.id;
  const badge = (c: Channel) => {
    const chat = c.room === app.general.room ? app.general : c.room === app.lobby.room ? app.lobby : null;
    const { n, at } = roomUnread(app, chat, c.room);
    if (!n) return null;
    return (
      <span className="ch-badges">
        {at > 0 && (
          <span key={'@' + at} className={'badge unread-badge mention-badge' + (justArrived([c.room]) ? '' : ' still')} title={t('Упоминаний: {0}', { 0: at })}>
            @
          </span>
        )}
        <UnreadBadge n={n} rooms={[c.room]} />
      </span>
    );
  };
  const row = (c: Channel) =>
    c.kind === 'voice' ? (
      <VoiceChannelRow key={c.id} app={app} c={c} active={active === c.id} badge={badge} onOpen={onOpen} onUser={onUser} />
    ) : (
      <button key={c.id} className={'channel' + (active === c.id ? ' on' : '')} onClick={() => onOpen(c)}>
        <Icon name="chats" size={18} />
        <span className="name">{c.name}</span>
        <MutedMark room={c.room} />
        {badge(c)}
      </button>
    );
  const { loose, groups } = channelGroups(app.server);
  const fold = useCollapsed(app.server.id);
  // A folded category still shows the chat that is open, voice channels with people and the one we are in.
  const keep = (c: Channel) =>
    c.id === active || (c.kind === 'voice' && (app.usersIn(c.room).length > 0 || (app.voice.state !== 'idle' && app.voice.channel === c.room)));
  return (
    <>
      {loose.map(row)}
      {groups.map(({ cat, channels }) => {
        const folded = fold.isCollapsed(cat.id);
        return (
          <div key={cat.id} className={'ch-group' + (folded ? ' folded' : '')}>
            <SectionHead
              title={cat.name}
              collapsed={folded}
              onToggle={() => fold.toggle(cat.id)}
              onAdd={canManageChannels ? () => setCreating({ kind: cat.base === 'voice' ? 'voice' : 'text', category: cat.id }) : undefined}
            />
            <div className="ch-group-inner">
              {channels.map((c) => {
                const hidden = folded && !keep(c);
                return (
                  // Folded channels stay out of the Tab order.
                  <div key={c.id} className={'ch-item' + (hidden ? ' hidden' : '')} {...(hidden ? { inert: '' } : {})}>
                    <div>{row(c)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      {canManageChannels && creating && (
        <CreateChannelDialog server={app.server} kind={creating.kind} category={creating.category} onClose={() => setCreating(null)}
          onCreated={(channel) => { if (channel.kind === 'text') onOpen(channel); }} />
      )}
    </>
  );
}
