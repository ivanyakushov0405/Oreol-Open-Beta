import { AppSkeleton } from '../shared/ui/Skeleton';
import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Login } from '../features/auth/Login';
import { UserMenuHost } from '../features/members/userMenu';
import { ServerNicknamesContext } from '../features/members/Nick';
import { ServerNicknameDialog } from '../features/members/ServerNickname';
import { MessageAlerts } from '../features/notifications/notifications';
import { ProfileHost } from '../features/profile/profile';
import { AcceptServerInvite, CreateServerDialog } from '../features/servers/ServerInvites';
import { OPEN_SERVER_INVITE } from '../features/servers/inviteLink';
import { Desktop } from '../layout/desktop/Desktop';
import { Mobile } from '../layout/mobile/Mobile';
import { api, clearUsers, hasSession, putUsers, SESSION_EXPIRED, setSession, type Me } from '../shared/api';
import { localizeServer, SERVER_DELETED, SERVER_LEFT, SERVER_UPDATED, type Server } from '../shared/model';
import { ConnBanner } from '../shared/ui/Toast';
import { installSlidePick } from '../shared/slidePick';
import { Backdrop } from './Backdrop';
import { parseRoute, paths } from './router';
import { animateSurfaces, LS_NAME, LS_SERVER, LS_THEME, lsGet, lsSet, useAppState, useIsMobile, useSystemTheme, type InitialMembers, type Theme, type ThemePref } from './useAppState';
import { lang, onLang, t } from '../shared/i18n';

function Shell(props: {
  me: Me;
  servers: Server[];
  initialMembers?: InitialMembers;
  setMe: (u: Me) => void;
  logout: () => void;
  theme: Theme;
  themePref: ThemePref;
  setTheme: (t: ThemePref) => void;
  onCreateServer: () => void;
}) {
  const app = useAppState(props.me, props.servers, props.setMe, props.logout, props.theme, props.themePref, props.setTheme, props.initialMembers);
  const mobile = useIsMobile();
  // A language switch re-renders everything below in place, so every label is read again.
  const [, setShownLang] = useState(lang);
  useEffect(() => onLang(() => flushSync(() => setShownLang(lang))), []);
  return (
    <>
      <ServerNicknamesContext.Provider value={app.serverNicknames}>
        {mobile ? <Mobile app={app} onCreateServer={props.onCreateServer} /> : <Desktop app={app} onCreateServer={props.onCreateServer} />}
        <UserMenuHost app={app} />
      </ServerNicknamesContext.Provider>
      <ProfileHost app={app} />
      <ServerNicknameDialog app={app} />
      <MessageAlerts app={app} />
      {app.connBanner && <ConnBanner text={app.connBanner} tone={app.connBanner.startsWith(t('Нет')) ? 'error' : 'warn'} />}
      {app.toast}
    </>
  );
}

function ErrorScreen({ text, retry, onLogout }: { text: string; retry: () => void; onLogout?: () => void }) {
  return (
    <>
      <div className="empty-state error-screen" role="alert">
        <b>{t('Не удалось загрузить Ореол')}</b>
        <span>{text}</span>
        <div className="row">
          <button className="btn btn-primary" onClick={retry}>
            {t('Повторить')}
          </button>
          {onLogout && (
            <button className="btn btn-secondary" onClick={onLogout}>
              {t('Выйти')}
            </button>
          )}
        </div>
      </div>
    </>
  );
}

/** One backdrop for the whole app: remounting it per screen restarted the glows and made them flicker. */
export default function App() {
  const mobile = useIsMobile();
  return (
    <>
      <Backdrop mobile={mobile} />
      <AppScreens />
    </>
  );
}

function AppScreens() {
  const mobile = useIsMobile();
  const [invite, setInvite] = useState(() => /^\/invite\/([^/]+)\/?$/.exec(location.pathname)?.[1]);
  const [linkedServer, setLinkedServer] = useState(() => /^\/servers\/([a-f0-9]{24})(?:\/|$)/.exec(location.pathname)?.[1]);
  const [creating, setCreating] = useState(false);
  const [openedInvite, setOpenedInvite] = useState<string>();
  useEffect(() => {
    const open = (e: Event) => setOpenedInvite((e as CustomEvent<string>).detail);
    window.addEventListener(OPEN_SERVER_INVITE, open);
    return () => window.removeEventListener(OPEN_SERVER_INVITE, open);
  }, []);
  const [me, setMe] = useState<Me | null>(null);
  // Hold the login screen while the stored session is being checked, so it does not flash.
  const [checking, setChecking] = useState(() => hasSession());
  const [bootError, setBootError] = useState<string | null>(null);
  const [bootTry, setBootTry] = useState(0);
  // Disable animations for the first moments after load so the UI appears in its final state.
  useEffect(() => {
    const id = window.setTimeout(() => document.documentElement.classList.remove('boot'), 700);
    return () => window.clearTimeout(id);
  }, []);
  useEffect(installSlidePick, []);
  // A file dropped outside a chat must not make the browser open it in place of the app.
  useEffect(() => {
    const stop = (e: DragEvent) => e.dataTransfer?.types.includes('Files') && e.preventDefault();
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => {
      window.removeEventListener('dragover', stop);
      window.removeEventListener('drop', stop);
    };
  }, []);
  useEffect(() => {
    lsSet(LS_NAME, null);
    if (!hasSession()) return;
    api<{ user: Me }>('/api/auth/me')
      .then((r) => {
        setSession(true);
        setMe(r.user);
      })
      .catch((e) => {
        if (e?.status === 401) setSession(false);
        else setBootError(e?.message || t('Не удалось связаться с сервером'));
      })
      .finally(() => setChecking(false));
  }, [bootTry]);
  // The server rejected the session (signed out elsewhere, account deleted): back to the login screen.
  useEffect(() => {
    const expired = () => {
      setSession(false);
      clearUsers();
      setMe(null);
    };
    window.addEventListener(SESSION_EXPIRED, expired);
    return () => window.removeEventListener(SESSION_EXPIRED, expired);
  }, []);
  const [servers, setServers] = useState<Server[] | null>(null);
  const [shellVersion, setShellVersion] = useState(0);
  const [serversError, setServersError] = useState<string | null>(null);
  const [initialMembers, setInitialMembers] = useState<InitialMembers>();
  const [serversTry, setServersTry] = useState(0);
  const meId = me?.id;
  useEffect(() => {
    setServers(null);
    setServersError(null);
    setInitialMembers(undefined);
    if (!meId) return;
    let active = true;
    const route = parseRoute(location.pathname);
    const preferred = route.name === 'server' ? route.sid : lsGet(LS_SERVER) ?? '';
    api<{ servers: Server[]; initialMembers?: InitialMembers }>(`/api/servers?members_for=${encodeURIComponent(preferred)}`)
      .then((r) => {
        if (!active) return;
        if (r.initialMembers) putUsers(r.initialMembers.members);
        setInitialMembers(r.initialMembers);
        setServers(r.servers.map(localizeServer));
      })
      .catch((e) => { if (active) setServersError(e?.message || t('Не удалось загрузить серверы')); });
    return () => { active = false; };
  }, [meId, serversTry]);
  useEffect(() => {
    const updated = (e: Event) => {
      const srv = localizeServer((e as CustomEvent<Server>).detail);
      setServers((list) => list && list.map((s) => (s.id === srv.id ? srv : s)));
    };
    window.addEventListener(SERVER_UPDATED, updated);
    const deleted = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (location.pathname.split('/')[2] === id && location.pathname.startsWith('/servers/')) {
        history.replaceState(null, '', '/');
        setShellVersion((version) => version + 1);
      }
      setServers((list) => list && list.filter((s) => s.id !== id));
    };
    window.addEventListener(SERVER_DELETED, deleted);
    window.addEventListener(SERVER_LEFT, deleted);
    return () => {
      window.removeEventListener(SERVER_UPDATED, updated);
      window.removeEventListener(SERVER_DELETED, deleted);
      window.removeEventListener(SERVER_LEFT, deleted);
    };
  }, []);
  const sysTheme = useSystemTheme();
  const [themePref, setThemePref] = useState<ThemePref>(() => {
    const v = lsGet(LS_THEME);
    return v === 'light' || v === 'dark' ? v : 'system';
  });
  // While the session is being checked, use the user's theme already, otherwise the system theme flashes on reload.
  const theme: Theme = (me || checking) && themePref !== 'system' ? themePref : sysTheme;

  useEffect(() => {
    const d = document.documentElement.dataset;
    if (d.theme && d.theme !== theme) animateSurfaces();
    d.theme = theme;
  }, [theme]);

  // The login screen always has glass and the live backdrop; after login useAppState applies the user's settings.
  useEffect(() => {
    if (me || checking) return;
    const d = document.documentElement.dataset;
    d.glass = 'on';
    d.backdrop = 'on';
    d.glows = 'off';
  }, [me, checking]);

  const setTheme = useCallback((t: ThemePref) => {
    setThemePref(t);
    lsSet(LS_THEME, t === 'system' ? null : t);
  }, []);

  const login = (user: Me) => {
    setSession(true);
    setMe(user);
  };
  const logout = () => {
    void api('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setSession(false);
    clearUsers();
    setMe(null);
  };

  if (checking) return <AppSkeleton mobile={mobile} />;
  if (bootError && !me) {
    return (
      <ErrorScreen
        text={bootError}
        retry={() => {
          setBootError(null);
          setChecking(true);
          setBootTry((n) => n + 1);
        }}
      />
    );
  }
  if (!me) return <Login onLogin={login} />;
  if (serversError) return <ErrorScreen text={serversError} retry={() => setServersTry((n) => n + 1)} onLogout={logout} />;
  if (!servers) return <AppSkeleton mobile={mobile} />;
  const direct = linkedServer && !servers.some((s) => s.id === linkedServer);
  const joinPath = openedInvite ?? (invite ? `/api/invites/${encodeURIComponent(invite)}` : direct ? `/api/servers/${linkedServer}/join` : null);
  const openServer = (server: Server) => {
    const path = paths.server(server.id);
    const shellMounted = servers.length > 0;
    if (shellMounted) history.pushState({ prev: location.pathname }, '', path);
    else history.replaceState(null, '', path);
    flushSync(() => {
      setServers((list) => {
        const next = localizeServer(server);
        return list?.some((s) => s.id === server.id)
          ? list.map((s) => s.id === server.id ? next : s)
          : [...(list ?? []), next];
      });
      setInvite(undefined);
      setOpenedInvite(undefined);
      setLinkedServer(undefined);
      setCreating(false);
    });
    if (shellMounted) window.dispatchEvent(new PopStateEvent('popstate'));
  };
  return (
    <>
      {servers.length ? (
        <Shell key={`${me.id}-${shellVersion}`} me={me} servers={servers} initialMembers={shellVersion === 0 ? initialMembers : undefined} setMe={setMe} logout={logout} theme={theme} themePref={themePref} setTheme={setTheme} onCreateServer={() => setCreating(true)} />
      ) : (
        <div className="empty-state" style={{ position: 'fixed', inset: 0, justifyContent: 'center' }}>
          <b>{t('Вы пока не состоите ни в одном сервере')}</b>
          <div className="row">
            <button className="btn btn-primary" onClick={() => setCreating(true)}>{t('Создать сервер')}</button>
            <button className="btn btn-secondary" onClick={logout}>{t('Выйти')}</button>
          </div>
        </div>
      )}
      {creating && <CreateServerDialog onCreated={openServer} onClose={() => setCreating(false)} />}
      {joinPath && <AcceptServerInvite key={joinPath} path={joinPath} direct={joinPath.startsWith('/api/servers/')} onJoined={openServer} onClose={() => {
        if (!servers.length) history.replaceState(null, '', '/');
        setInvite(undefined);
        setOpenedInvite(undefined);
        setLinkedServer(undefined);
      }} />}
    </>
  );
}
