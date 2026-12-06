import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from './audio/sfx';
import { Confetti } from './components/Confetti';
import { GiftTicket } from './components/GiftTicket';
import { Lever } from './components/Lever';
import { Reels, type ReelValues } from './components/Reels';
import { SetupPanel } from './components/SetupPanel';
import { Snow } from './components/Snow';
import { TicketPage } from './components/TicketPage';
import { buildAssignment, getReceiver, shuffle } from './game/pairing';
import { getSeasonYear, MAX_PLAYERS } from './lib/constants';
import { makeId } from './lib/id';
import { loadState, saveState } from './lib/storage';
import { buildAllTicketLinks, buildPairList, buildTicketUrl, copyText, readTicketHash } from './lib/ticket';
import type { Mode, Participant, Round, TicketPayload } from './types';

const IDLE_REELS: ReelValues = ['?', '♥', '?'];
const SYMBOLS = ['♥', '★', '7', '◆', '$', '✦', '♥'];
const SEASON_YEAR = getSeasonYear();
const DEMO_PLAYERS = ['Аня', 'Боря', 'Вика', 'Гоша', 'Даша', 'Егор'];

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function idleReels(round: Round | null): ReelValues {
  if (!round) return IDLE_REELS;
  if (round.mode === 'secret') return ['OK', '♥', String(round.players.length)];
  if (round.revealed > 0) {
    const giverId = round.order[round.revealed - 1];
    const giver = round.players.find((player) => player.id === giverId);
    const receiver = giver ? getReceiver(round.players, round.assignment, giver.id) : undefined;
    if (giver && receiver) return [giver.name, '♥', receiver.name];
  }
  return IDLE_REELS;
}

type HashState = { kind: 'none' } | { kind: 'ok'; ticket: TicketPayload } | { kind: 'bad' };

export default function App() {
  const [boot] = useState(() => loadState());
  const [players, setPlayers] = useState<Participant[]>(() => boot?.players ?? []);
  const [mode, setMode] = useState<Mode>(() => boot?.mode ?? 'secret');
  const [avoidMutual, setAvoidMutual] = useState(() => boot?.avoidMutual ?? true);
  const [round, setRound] = useState<Round | null>(() => boot?.round ?? null);
  const [reels, setReels] = useState<ReelValues>(() => idleReels(boot?.round ?? null));
  const [spinning, setSpinning] = useState(false);
  const [burst, setBurst] = useState(0);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [ticketRevealed, setTicketRevealed] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [muted, setMuted] = useState(sfx.muted);
  const [hashState, setHashState] = useState<HashState>(() => readTicketHash(window.location.hash));

  const toastTimer = useRef<number | null>(null);
  const spinToken = useRef(0);
  const busyRef = useRef(false);
  const trayRef = useRef<HTMLDivElement | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  };

  const scrollToTray = useCallback(() => {
    if (window.innerWidth > 760) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(() => {
      trayRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    }, 90);
  }, []);

  const animateReels = useCallback(
    async (final: ReelValues, duration: number, token: number): Promise<boolean> => {
      const namePool = players.map((player) => player.name);
      const start = performance.now();
      const stops = [0.6, 0.79, 1];
      const stopped = [false, false, false];
      let tickIndex = -1;

      setSpinning(true);

      for (;;) {
        if (spinToken.current !== token) return false;

        const elapsed = performance.now() - start;
        const progress = Math.min(elapsed / duration, 1);
        const frame: ReelValues = [final[0], final[1], final[2]];
        let anySpinning = false;

        for (let index = 0; index < 3; index += 1) {
          if (progress < stops[index]) {
            frame[index] = index === 1 ? pick(SYMBOLS) : pick<string>(namePool.length ? namePool : IDLE_REELS);
            anySpinning = true;
          } else if (!stopped[index]) {
            stopped[index] = true;
            sfx.stop();
          }
        }

        setReels(frame);

        const tickNow = Math.floor(elapsed / 75);
        if (anySpinning && tickNow !== tickIndex) {
          tickIndex = tickNow;
          sfx.tick();
        }

        if (progress >= 1) break;
        await sleep(65);
      }

      if (spinToken.current !== token) return false;
      setReels(final);
      setSpinning(false);
      return true;
    },
    [players],
  );

  const spinSecret = useCallback(async () => {
    if (busyRef.current || players.length < 2) return;
    busyRef.current = true;

    const token = spinToken.current + 1;
    spinToken.current = token;
    sfx.unlock();
    sfx.lever();

    const snapshot = players;
    const assignment = buildAssignment(snapshot, { avoidMutual });
    const order = shuffle(snapshot.map((player) => player.id));
    const finalReels: ReelValues = ['OK', '♥', String(snapshot.length)];

    try {
      const finished = await animateReels(finalReels, 1750, token);
      if (!finished) return;

      const nextRound: Round = {
        players: snapshot,
        assignment,
        order,
        revealed: snapshot.length,
        mode: 'secret',
        createdAt: new Date().toISOString(),
      };
      setRound(nextRound);
      setBurst((value) => value + 1);
      sfx.jackpot();
      scrollToTray();
    } finally {
      busyRef.current = false;
    }
  }, [players, avoidMutual, animateReels, scrollToTray]);

  const spinOpen = useCallback(
    async (baseRound: Round | null) => {
      if (busyRef.current) return;
      const snapshot = baseRound?.players ?? players;
      if (snapshot.length < 2) return;

      let currentRound = baseRound;
      if (!currentRound) {
        currentRound = {
          players: snapshot,
          assignment: buildAssignment(snapshot, { avoidMutual }),
          order: shuffle(snapshot.map((player) => player.id)),
          revealed: 0,
          mode: 'open',
          createdAt: new Date().toISOString(),
        };
      }

      const giverId = currentRound.order[currentRound.revealed];
      const giver = currentRound.players.find((player) => player.id === giverId);
      const receiver = giver ? getReceiver(currentRound.players, currentRound.assignment, giver.id) : undefined;
      if (!giver || !receiver) return;

      busyRef.current = true;
      const token = spinToken.current + 1;
      spinToken.current = token;
      sfx.unlock();
      sfx.lever();

      try {
        const finished = await animateReels([giver.name, '♥', receiver.name], 1350, token);
        if (!finished) return;

        const nextRound: Round = { ...currentRound, revealed: currentRound.revealed + 1 };
        setRound(nextRound);

        if (nextRound.revealed >= nextRound.players.length) {
          setBurst((value) => value + 1);
          sfx.jackpot();
        } else {
          sfx.coin();
        }
        scrollToTray();
      } finally {
        busyRef.current = false;
      }
    },
    [players, avoidMutual, animateReels, scrollToTray],
  );

  const handlePull = () => {
    sfx.unlock();
    if (spinning || busyRef.current) return;

    if (!round) {
      if (players.length < 2) {
        sfx.error();
        return;
      }
      if (mode === 'secret') {
        void spinSecret();
      } else {
        void spinOpen(null);
      }
      return;
    }

    if (round.mode === 'open' && round.revealed < round.players.length) {
      void spinOpen(round);
    }
  };

  const addPlayer = (rawName: string): string | null => {
    const name = rawName.trim().replace(/\s+/g, ' ');
    if (!name) return 'ВВЕДИ ИМЯ';
    if (name.length > 20) return 'ИМЯ ДЛИННЕЕ 20 СИМВОЛОВ';
    if (players.length >= MAX_PLAYERS) return `МАКСИМУМ ${MAX_PLAYERS} ИГРОКОВ`;
    if (players.some((player) => player.name.toLocaleLowerCase('ru') === name.toLocaleLowerCase('ru'))) {
      return 'ТАКОЕ ИМЯ УЖЕ ЕСТЬ';
    }
    setPlayers((previous) => [...previous, { id: makeId(), name }]);
    sfx.unlock();
    sfx.ui();
    return null;
  };

  const removePlayer = (id: string) => {
    setPlayers((previous) => previous.filter((player) => player.id !== id));
    sfx.unlock();
    sfx.ui();
  };

  const fillDemo = () => {
    setPlayers(DEMO_PLAYERS.map((name) => ({ id: makeId(), name })));
    sfx.unlock();
    sfx.ui();
  };

  const changeMode = (nextMode: Mode) => {
    setMode(nextMode);
    sfx.unlock();
    sfx.ui();
  };

  const changeAvoidMutual = (value: boolean) => {
    setAvoidMutual(value);
    sfx.unlock();
    sfx.ui();
  };

  const resetRound = () => {
    spinToken.current += 1;
    busyRef.current = false;
    setRound(null);
    setSpinning(false);
    setReels(IDLE_REELS);
    setTicketId(null);
    setTicketRevealed(false);
    setConfirmReset(false);
    sfx.unlock();
    sfx.ui();
  };

  const requestReset = () => {
    if (spinning) return;
    if (!confirmReset) {
      setConfirmReset(true);
      sfx.unlock();
      sfx.ui();
      return;
    }
    resetRound();
  };

  const copyWithToast = async (text: string, message: string) => {
    sfx.unlock();
    const ok = await copyText(text);
    showToast(ok ? message : 'НЕ УДАЛОСЬ СКОПИРОВАТЬ');
  };

  const copyAllLinks = () => {
    if (!round) return;
    void copyWithToast(buildAllTicketLinks(round), 'ССЫЛКИ ДЛЯ ВСЕХ СКОПИРОВАНЫ');
  };

  const copyPairs = () => {
    if (!round) return;
    void copyWithToast(buildPairList(round, round.revealed), 'СПИСОК ПАР СКОПИРОВАН');
  };

  const openTicket = (player: Participant) => {
    setTicketId(player.id);
    setTicketRevealed(false);
    sfx.unlock();
    sfx.ui();
  };

  const closeTicket = () => {
    setTicketId(null);
    setTicketRevealed(false);
  };

  const revealTicket = () => {
    setTicketRevealed(true);
    sfx.unlock();
    sfx.coin();
  };

  const openPlayer = ticketId && round ? round.players.find((player) => player.id === ticketId) ?? null : null;
  const openTarget = openPlayer && round ? getReceiver(round.players, round.assignment, openPlayer.id) ?? null : null;
  const openSerial = openPlayer && round ? round.players.findIndex((player) => player.id === openPlayer.id) + 1 : undefined;

  const copyTicketLink = () => {
    if (!openTarget) return;
    void copyWithToast(buildTicketUrl(openTarget), 'ССЫЛКА НА БИЛЕТ СКОПИРОВАНА');
  };

  const toggleMute = () => {
    sfx.unlock();
    setMuted(sfx.toggle());
  };

  const exitTicketPage = () => {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    // A ticket link can be opened in a second tab. Pick up the freshest
    // organizer state instead of showing a stale copy of this tab.
    const stored = loadState();
    if (stored) {
      setPlayers(stored.players);
      setMode(stored.mode);
      setAvoidMutual(stored.avoidMutual);
      setRound(stored.round);
      setReels(idleReels(stored.round));
    }
    setHashState({ kind: 'none' });
  };

  useEffect(() => {
    const onHashChange = () => setHashState(readTicketHash(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    // Never let a tab that is only showing somebody's ticket overwrite the
    // organizer's local state.
    if (hashState.kind !== 'none') return;
    saveState({ players, mode, avoidMutual, round });
  }, [players, mode, avoidMutual, round, hashState.kind]);

  useEffect(() => {
    if (hashState.kind === 'none') {
      document.title = 'Тайный Санта • GIFT-O-MATIC 2000';
    } else if (hashState.kind === 'ok') {
      document.title = 'Твой билет • Тайный Санта';
    } else {
      document.title = 'Билет не найден • Тайный Санта';
    }
  }, [hashState.kind]);

  useEffect(() => {
    if (!confirmReset) return;
    const timer = window.setTimeout(() => setConfirmReset(false), 3500);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  useEffect(() => {
    if (!ticketId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setTicketId(null);
        setTicketRevealed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [ticketId]);

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const lastPair = useMemo(() => {
    if (!round || round.mode !== 'open' || round.revealed === 0) return null;
    const giverId = round.order[round.revealed - 1];
    const giver = round.players.find((player) => player.id === giverId);
    const receiver = giver ? getReceiver(round.players, round.assignment, giver.id) : undefined;
    return giver && receiver ? { giver, receiver } : null;
  }, [round]);

  const revealedRows = useMemo(() => {
    if (!round || round.mode !== 'open') return [];
    return round.order.slice(0, round.revealed).flatMap((giverId, index) => {
      const giver = round.players.find((player) => player.id === giverId);
      const receiver = giver ? getReceiver(round.players, round.assignment, giver.id) : undefined;
      return giver && receiver ? [{ key: giver.id, number: index + 1, giver, receiver }] : [];
    });
  }, [round]);

  if (hashState.kind !== 'none') {
    const ticketKey = hashState.kind === 'ok' ? hashState.ticket.n : 'broken-ticket';
    return (
      <TicketPage
        key={ticketKey}
        ticket={hashState.kind === 'ok' ? hashState.ticket : null}
        onExit={exitTicketPage}
      />
    );
  }

  const leverDisabled =
    spinning ||
    (!round && players.length < 2) ||
    (round?.mode === 'secret') ||
    (round?.mode === 'open' && round.revealed >= round.players.length) ||
    false;

  let status = 'ОПУСТИ РЫЧАГ — И ЖДИ ЧУДА';
  if (spinning) {
    status = 'БАРАБАНЫ КРУТЯТСЯ...';
  } else if (!round) {
    status = players.length < 2 ? 'ДОБАВЬ МИНИМУМ ДВОИХ ИГРОКОВ' : 'ОПУСТИ РЫЧАГ — И ЖДИ ЧУДА';
  } else if (round.mode === 'secret') {
    status = `БИЛЕТОВ ВЫДАНО: ${round.players.length} • ВЫБЕРИ СВОЙ`;
  } else if (round.revealed >= round.players.length) {
    status = 'ДЖЕКПОТ! ВСЕ ПАРЫ РАСКРЫТЫ';
  } else if (lastPair) {
    status = `ПАРА ${round.revealed} ИЗ ${round.players.length}: ${lastPair.giver.name} → ${lastPair.receiver.name}`;
  } else {
    status = 'ОПУСТИ РЫЧАГ — ПЕРВАЯ ПАРА';
  }

  const trayTitle = !round ? 'ЗАГРУЗКА ИГРОКОВ' : round.mode === 'secret' ? 'ВЫДАЧА БИЛЕТОВ' : 'ТАБЛО ПАР';
  const trayMeta = !round
    ? `${players.length} / ${MAX_PLAYERS}`
    : round.mode === 'secret'
      ? `${round.players.length} БИЛЕТОВ`
      : `${round.revealed} / ${round.players.length}`;

  const pullLabel = spinning
    ? 'КРУТИМ...'
    : !round
      ? 'КРУТИТЬ'
      : round.mode === 'open' && round.revealed < round.players.length
        ? 'СЛЕДУЮЩАЯ ПАРА'
        : 'ГОТОВО';

  const leverActionLabel = spinning
    ? 'Барабаны крутятся'
    : !round
      ? 'Крутить барабаны'
      : round.mode === 'secret'
        ? 'Билеты выданы'
        : round.revealed < round.players.length
          ? 'Раскрыть следующую пару'
          : 'Все пары раскрыты';

  return (
    <div className="app">
      <Snow />
      <Confetti burst={burst} />

      <main className="stage">
        <div className="cabinet">
          <header className="marquee">
            <div className="bulbs" aria-hidden="true">
              {Array.from({ length: 18 }, (_, index) => (
                <span key={index} style={{ animationDelay: `${(index % 6) * 0.11}s` }} />
              ))}
            </div>

            <div className="marquee-topline">
              <span className="marquee-kicker">GIFT-O-MATIC 2000</span>
              <span className="marquee-year">NEW YEAR • {SEASON_YEAR}</span>
              <button type="button" className="sound-toggle" onClick={toggleMute}>
                {muted ? 'SFX: OFF' : 'SFX: ON'}
              </button>
            </div>

            <h1 className="logo">
              ТАЙНЫЙ <span className="logo-accent">САНТА</span>
            </h1>
            <p className="tagline">РАСПРЕДЕЛИ ПОДАРКИ • СОХРАНИ СЕКРЕТ</p>
          </header>

          <div className="machine">
            <div className="machine-main">
              <div className="screen-frame">
                <div className="crt">
                  <Reels values={reels} spinning={spinning} />
                  <div className="status" aria-live="polite">
                    <span className={`status-led${spinning ? ' is-busy' : ''}`} aria-hidden="true" />
                    <span className="status-text">{status}</span>
                  </div>
                </div>
              </div>

              <div className="tray" ref={trayRef}>
                <div className="tray-head">
                  <span className="tray-title">{trayTitle}</span>
                  <span className="tray-meta">{trayMeta}</span>
                </div>

                {!round ? (
                  <SetupPanel
                    players={players}
                    disabled={spinning}
                    mode={mode}
                    avoidMutual={avoidMutual}
                    onAdd={addPlayer}
                    onRemove={removePlayer}
                    onDemo={fillDemo}
                    onModeChange={changeMode}
                    onAvoidMutualChange={changeAvoidMutual}
                  />
                ) : round.mode === 'secret' ? (
                  <div className="tickets">
                    <div className="tickets-head">
                      <div>
                        <h2>БИЛЕТЫ ВЫДАНЫ</h2>
                        <p>Нажми на своё имя. Экран лучше не показывать соседям.</p>
                      </div>
                      <button type="button" className="btn btn--small" onClick={copyAllLinks}>
                        ССЫЛКИ ДЛЯ ВСЕХ
                      </button>
                    </div>

                    <ul className="ticket-grid">
                      {round.players.map((player, index) => (
                        <li key={player.id}>
                          <button type="button" className="sealed-ticket" onClick={() => openTicket(player)}>
                            <span className="sealed-serial">№ {String(index + 1).padStart(2, '0')}</span>
                            <span className="sealed-name">{player.name}</span>
                            <span className="sealed-stamp">SEALED</span>
                            <span className="sealed-q" aria-hidden="true">
                              ?
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>

                    <div className="tray-actions">
                      <button
                        type="button"
                        className="btn btn--small btn--ghost"
                        onClick={requestReset}
                        disabled={spinning}
                      >
                        {confirmReset ? 'ТОЧНО СБРОСИТЬ?' : 'НОВЫЙ РАУНД'}
                      </button>
                      <span className="tray-note">Ссылка на каждый билет — внутри билета.</span>
                    </div>
                  </div>
                ) : (
                  <div className="ledger">
                    <ol className="pair-list" aria-label="Раскрытые пары">
                      {revealedRows.map((row) => (
                        <li className="pair-row" key={row.key}>
                          <span className="pair-num">{String(row.number).padStart(2, '0')}</span>
                          <span className="pair-name">{row.giver.name}</span>
                          <span className="pair-arrow" aria-hidden="true">
                            →
                          </span>
                          <span className="pair-name pair-receiver">{row.receiver.name}</span>
                        </li>
                      ))}
                      {revealedRows.length === 0 ? (
                        <li className="pair-empty">ЖМИ РЫЧАГ — ПЕРВАЯ ПАРА УЖЕ В БАРАБАНЕ.</li>
                      ) : null}
                    </ol>

                    {round.revealed >= round.players.length ? (
                      <p className="jackpot-note">ДЖЕКПОТ! ВСЕ ПАРЫ РАСКРЫТЫ. ПОРА ВЫБИРАТЬ ПОДАРКИ.</p>
                    ) : null}

                    <div className="tray-actions">
                      <button
                        type="button"
                        className="btn btn--small"
                        onClick={copyPairs}
                        disabled={revealedRows.length === 0}
                      >
                        СКОПИРОВАТЬ СПИСОК
                      </button>
                      <button
                        type="button"
                        className="btn btn--small btn--ghost"
                        onClick={requestReset}
                        disabled={spinning}
                      >
                        {confirmReset ? 'ТОЧНО СБРОСИТЬ?' : 'НОВЫЙ РАУНД'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="lever-col">
              <Lever disabled={leverDisabled} pulling={spinning} onClick={handlePull} actionLabel={leverActionLabel} />
              <button type="button" className="btn btn--pink mobile-pull" disabled={leverDisabled} onClick={handlePull}>
                {pullLabel}
              </button>
            </div>
          </div>

          <footer className="cabinet-foot">
            <span>© {SEASON_YEAR} SECRET SANTA SLOTS</span>
            <span>LO-FI • HI-JOY</span>
          </footer>
        </div>

        <p className="disclaimer">
          Пиксельный автомат для друзей. Пары считаются локально, билеты живут в ссылке.
          <br />
          Сделано для новогоднего обмена подарками.
        </p>
      </main>

      {openPlayer && openTarget ? (
        <div
          className="modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeTicket();
          }}
        >
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ticket-modal-title">
            <button type="button" className="modal-close" onClick={closeTicket} aria-label="Закрыть билет" autoFocus>
              ×
            </button>
            <p className="modal-kicker" id="ticket-modal-title">
              БИЛЕТ • {openPlayer.name}
            </p>
            <GiftTicket
              targetName={openTarget.name}
              revealed={ticketRevealed}
              onReveal={revealTicket}
              serial={openSerial}
            />
            <div className="modal-actions">
              <button type="button" className="btn" onClick={copyTicketLink}>
                ССЫЛКА НА БИЛЕТ
              </button>
              <button type="button" className="btn btn--ghost" onClick={closeTicket}>
                ЗАКРЫТЬ
              </button>
            </div>
            <p className="modal-note">Ссылка откроет личный билет на другом телефоне. В ней только имя получателя.</p>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className="toast" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
