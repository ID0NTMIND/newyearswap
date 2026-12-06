type ReelProps = {
  label: string;
  value: string;
  spinning: boolean;
  symbol?: boolean;
};

function Reel({ label, value, spinning, symbol = false }: ReelProps) {
  return (
    <div className={`reel${symbol ? ' is-symbol' : ''}${spinning ? ' is-spinning' : ''}`}>
      <span className="reel-label">{label}</span>
      <div className="reel-window">
        <span className={`reel-value${value.length > 9 ? ' is-long' : ''}`} title={value}>
          {value}
        </span>
        <span className="reel-glare" aria-hidden="true" />
      </div>
    </div>
  );
}

export type ReelValues = [string, string, string];

export function Reels({ values, spinning }: { values: ReelValues; spinning: boolean }) {
  return (
    <div className="reels" aria-hidden="true">
      <Reel label="ДАРИТ" value={values[0]} spinning={spinning} />
      <Reel label="СИМВОЛ" value={values[1]} spinning={spinning} symbol />
      <Reel label="ПОЛУЧАЕТ" value={values[2]} spinning={spinning} />
    </div>
  );
}
