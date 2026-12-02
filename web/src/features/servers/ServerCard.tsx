import type { ReactNode } from 'react';
import { plural, t } from '../../shared/i18n';
import { serverBackground, type Server } from '../../shared/model';
import { Icon } from '../../shared/icons';

export const SERVER_GRADIENTS = [
  'linear-gradient(135deg,#ff6fd8,#7a5cff)',
  'linear-gradient(135deg,#ffb36b,#ff5c7a)',
  'linear-gradient(135deg,#3ddc97,#00a8cc)',
  'linear-gradient(135deg,#62b8ff,#6554ae)',
  'linear-gradient(135deg,#ffd269,#de6950)',
  'linear-gradient(135deg,#9ac968,#218c7d)',
];

export type ServerCardData = Pick<Server, 'name' | 'short' | 'gradient' | 'bannerGradient' | 'banner' | 'avatar' | 'about' | 'private'>;
export type ServerInvitePreview = { card: ServerCardData; memberCount: number; member: boolean; serverId?: string; expiresAt?: string };

export function hasInviteErrorCard(message: string) {
  return message === t('Приглашение истекло') || message === t('Приглашение недействительно или истекло') ||
    message === t('Сервер недоступен по прямой ссылке') || message === t('Сервер был удален') ||
    message === t('Приглашение отозвано');
}

export function ServerInviteErrorCard({ message }: { message: string }) {
  const subtitle = message === t('Сервер недоступен по прямой ссылке') ? t('Этот сервер приватный')
    : message === t('Приглашение отозвано') ? t('Запросите новую ссылку для входа')
    : message === t('Сервер был удален') ? null
    : t('Попробуйте отправить ссылку снова');
  return (
    <div className="card server-invite-status server-invite-expired">
      <span className="server-invite-expired-icon" aria-hidden="true"><Icon name="broken-torus" size={30} /></span>
      <div>
        <strong>{message}</strong>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </div>
  );
}

export function ServerCardImages({ server }: { server: ServerCardData }) {
  const background = server.bannerGradient ?? server.gradient;
  return (
    <>
      <div className="banner" style={{ background: server.banner ? `url("${server.banner}") center / cover no-repeat, ${background}` : background }} />
      <span className="avatar server-card-avatar" aria-hidden="true" style={{ background: serverBackground(server) }}>
        {!server.avatar && server.short}
      </span>
    </>
  );
}

export function ServerPrivacyLock({ size = 22 }: { size?: number }) {
  return (
    <span className="server-card-lock" role="img" aria-label={t('Приватный')} title={t('Приватный')}>
      <Icon name="lock" size={size} />
    </span>
  );
}

export function ServerCard({ server, memberCount, onlineCount, typeLabel, showPrivacy, children }: { server: ServerCardData; memberCount: number; onlineCount?: number; typeLabel?: string; showPrivacy?: boolean; children?: ReactNode }) {
  return (
    <div className="card profile-card server-overview-card">
      <ServerCardImages server={server} />
      <h2 className={showPrivacy && server.private ? 'server-card-private-title' : undefined}>
        <span className="server-card-title">
          {showPrivacy && server.private && <ServerPrivacyLock />}
          {server.name}
        </span>
      </h2>
      <div className="handle">
        {onlineCount !== undefined && <>{onlineCount}{t(' в сети · ')}</>}
        {plural(memberCount, 'участник', 'участника', 'участников')}
      </div>
      <div className="server-card-section">
        <b>{t('Описание')}</b>
        <p className="hint">{server.about || t('Не заполнено')}</p>
      </div>
      {typeLabel && <div className="server-card-section"><b>{t('Тип')}:</b> {typeLabel}</div>}
      {children && <div className="server-card-section">{children}</div>}
    </div>
  );
}

export function InviteServerCard({ preview }: { preview: ServerInvitePreview }) {
  return (
    <ServerCard server={preview.card} memberCount={preview.memberCount} showPrivacy>
      <b>{t('Общие друзья')}</b>
      <p className="hint">{t('Список друзей пока недоступен')}</p>
    </ServerCard>
  );
}

export function InviteServerSkeleton() {
  return (
    <div className="card profile-card server-overview-card server-invite-skeleton" aria-busy="true" aria-label={t('Загружаем приглашение…')}>
      <div className="banner skel" />
      <span className="avatar server-card-avatar skel" />
      <span className="skel invite-skel-title" />
      <span className="skel invite-skel-count" />
      {[0, 1].map((section) => (
        <div className="server-card-section" key={section}>
          <span className="skel invite-skel-label" />
          <span className="skel invite-skel-copy" />
        </div>
      ))}
    </div>
  );
}
