import { useRef, useState } from 'react';
import { Confetti } from './Confetti';
import { GiftTicket } from './GiftTicket';
import { Snow } from './Snow';
import { sfx } from '../audio/sfx';
import { getSeasonYear } from '../lib/constants';
import { copyText } from '../lib/ticket';
import type { TicketPayload } from '../types';

type TicketPageProps = {
  ticket: TicketPayload | null;
  onExit: () => void;
};

export function TicketPage({ ticket, onExit }: TicketPageProps) {
  const ticketIdentity = ticket?.n ?? '';
  // Deriving "revealed" from the ticket identity stops a new link from
  // inheriting the revealed state of the previous one in the same tab.
  const [ticketView, setTicketView] = useState<{ identity: string; revealed: boolean }>({
    identity: ticketIdentity,
    revealed: false,
  });
  const revealed = ticketView.identity === ticketIdentity && ticketView.revealed;
  const [burst, setBurst] = useState(0);
  const [muted, setMuted] = useState(sfx.muted);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  };

  const reveal = () => {
    sfx.unlock();
    sfx.jackpot();
    setTicketView({ identity: ticketIdentity, revealed: true });
    setBurst((value) => value + 1);
  };

  const hideTicket = () => {
    setTicketView({ identity: ticketIdentity, revealed: false });
  };

  const toggleMute = () => {
    sfx.unlock();
    setMuted(sfx.toggle());
  };

  const copyLink = async () => {
    sfx.unlock();
    const ok = await copyText(window.location.href);
    showToast(ok ? 'ССЫЛКА СКОПИРОВАНА' : 'НЕ УДАЛОСЬ СКОПИРОВАТЬ');
  };

  return (
    <div className="app ticket-app">
      <Snow />
      <Confetti burst={burst} />

      <main className="ticket-stage">
        <section className="ticket-cabinet">
          <div className="ticket-topline">
            <span className="marquee-kicker">GIFT-O-MATIC 2000</span>
            <button type="button" className="sound-toggle" onClick={toggleMute}>
              {muted ? 'SFX: OFF' : 'SFX: ON'}
            </button>
          </div>
          <p className="ticket-year">NEW YEAR • {getSeasonYear()}</p>
          <h1 className="ticket-page-logo">
            ТАЙНЫЙ <span>САНТА</span>
          </h1>
          <p className="tagline">ОБМЕН ПОДАРКАМИ</p>

          {ticket ? (
            <>
              <p className="ticket-page-lead">
                Тебе выпал секретный билет.
                <br />
                Открой его, когда будешь готов(а).
              </p>

              <div className="ticket-page-card">
                <GiftTicket
                  targetName={ticket.n}
                  revealed={revealed}
                  onReveal={reveal}
                  hint="ОТКРЫТЬ БИЛЕТ"
                />
              </div>

              <div className="ticket-page-actions">
                {revealed ? (
                  <button type="button" className="btn btn--ghost" onClick={hideTicket}>
                    СКРЫТЬ БИЛЕТ
                  </button>
                ) : null}
                <button type="button" className="btn" onClick={copyLink}>
                  ССЫЛКА НА БИЛЕТ
                </button>
                <button type="button" className="btn btn--ghost" onClick={onExit}>
                  К АВТОМАТУ
                </button>
              </div>

              <p className="ticket-page-note">
                В ссылке только имя получателя. Всё считается и хранится в браузере — без сервера.
              </p>
            </>
          ) : (
            <div className="ticket-error">
              <span className="ticket-error-icon" aria-hidden="true">
                ×
              </span>
              <h2>ССЫЛКА ПОВРЕЖДЕНА</h2>
              <p>Похоже, билет потерялся по дороге. Попроси организатора прислать ссылку ещё раз.</p>
              <button type="button" className="btn" onClick={onExit}>
                ОТКРЫТЬ АВТОМАТ
              </button>
            </div>
          )}

          <div className="ticket-page-foot">
            <span>© {getSeasonYear()} SECRET SANTA SLOTS</span>
            <span>ЛОКАЛЬНО • БЕЗ СЕРВЕРА</span>
          </div>
        </section>
      </main>

      {toast ? (
        <div className="toast" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
