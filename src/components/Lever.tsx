type LeverProps = {
  disabled: boolean;
  pulling: boolean;
  onClick: () => void;
  actionLabel: string;
};

export function Lever({ disabled, pulling, onClick, actionLabel }: LeverProps) {
  const caption = pulling ? 'PULL' : 'SPIN';

  return (
    <button
      type="button"
      className={`lever${pulling ? ' is-pulling' : ''}`}
      disabled={disabled}
      onClick={onClick}
      aria-label={`${actionLabel} (${caption})`}
    >
      <span className="lever-column" aria-hidden="true">
        <span className="lever-track" />
        <span className="lever-arm">
          <span className="lever-knob" />
        </span>
        <span className="lever-base" />
      </span>
      <span className="lever-caption" aria-hidden="true">
        {caption}
      </span>
    </button>
  );
}
