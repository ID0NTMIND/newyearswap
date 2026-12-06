type GiftTicketProps = {
  targetName: string;
  revealed: boolean;
  onReveal: () => void;
  hint?: string;
  serial?: number;
};

export function GiftTicket({ targetName, revealed, onReveal, hint, serial }: GiftTicketProps) {
  const serialLabel = serial !== undefined ? `№ ${String(serial).padStart(2, '0')}` : 'NEW YEAR GIFT';

  if (!revealed) {
    return (
      <div className="gift-ticket">
        <div className="ticket-body is-sealed">
          <span className="ticket-perf" aria-hidden="true" />
          <button type="button" className="ticket-cover" onClick={onReveal}>
            <span className="ticket-brand">GIFT-O-MATIC 2000</span>
            <span className="ticket-q" aria-hidden="true">
              ?
            </span>
            <span className="ticket-cta">{hint ?? 'НАЖМИ, ЧТОБЫ ОТКРЫТЬ'}</span>
            <span className="ticket-serial">{serialLabel}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="gift-ticket">
      <div className="ticket-body is-revealed" role="status">
        <span className="ticket-perf" aria-hidden="true" />
        <span className="ticket-brand">СЕКРЕТНЫЙ БИЛЕТ</span>
        <span className="ticket-label">ТЫ ДАРИШЬ</span>
        <strong className="ticket-name">{targetName}</strong>
        <span className="ticket-gift">ПОДАРОК • НОВЫЙ ГОД</span>
        <span className="ticket-sub">ПОРАДУЙ СВОЕГО ЧЕЛОВЕКА</span>
        <span className="ticket-barcode" aria-hidden="true" />
        <span className="ticket-foot">НИКОМУ НЕ ПОКАЗЫВАЙ</span>
        <span className="ticket-serial">{serialLabel}</span>
      </div>
    </div>
  );
}
