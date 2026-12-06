import { useRef, useState, type FormEvent } from 'react';
import { MAX_PLAYERS } from '../lib/constants';
import type { Mode, Participant } from '../types';

type SetupPanelProps = {
  players: Participant[];
  disabled: boolean;
  mode: Mode;
  avoidMutual: boolean;
  onAdd: (name: string) => string | null;
  onRemove: (id: string) => void;
  onDemo: () => void;
  onModeChange: (mode: Mode) => void;
  onAvoidMutualChange: (value: boolean) => void;
};

export function SetupPanel({
  players,
  disabled,
  mode,
  avoidMutual,
  onAdd,
  onRemove,
  onDemo,
  onModeChange,
  onAvoidMutualChange,
}: SetupPanelProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const full = players.length >= MAX_PLAYERS;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled || full) return;
    const problem = onAdd(name);
    if (problem) {
      setError(problem);
      return;
    }
    setName('');
    setError(null);
    inputRef.current?.focus();
  };

  return (
    <div className="setup">
      <div className="setup-grid">
        <section className="roster" aria-label="Список игроков">
          <div className="roster-head">
            <span>СОСТАВ</span>
            <span>
              {players.length}/{MAX_PLAYERS}
            </span>
          </div>

          {players.length > 0 ? (
            <ul className="chips">
              {players.map((player, index) => (
                <li className="chip" key={player.id}>
                  <span className="chip-num">{String(index + 1).padStart(2, '0')}</span>
                  <span className="chip-name">{player.name}</span>
                  <button
                    type="button"
                    className="chip-remove"
                    onClick={() => onRemove(player.id)}
                    disabled={disabled}
                    aria-label={`Убрать ${player.name}`}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty-state">
              <span className="empty-gift" aria-hidden="true">
                ✦
              </span>
              <p className="empty-title">ПОКА НИКОГО</p>
              <p className="empty-copy">Добавь друзей — минимум двоих. Максимум {MAX_PLAYERS}.</p>
            </div>
          )}

          {players.length === 0 ? (
            <button type="button" className="demo-link" onClick={onDemo} disabled={disabled}>
              заполнить демо-состав
            </button>
          ) : null}
        </section>

        <div className="setup-right">
          <form className="add-form" onSubmit={handleSubmit}>
            <label className="field-label" htmlFor="player-name">
              ДОБАВИТЬ ИГРОКА
            </label>
            <div className="add-row">
              <input
                id="player-name"
                ref={inputRef}
                type="text"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  if (error) setError(null);
                }}
                maxLength={20}
                placeholder="Имя"
                autoComplete="off"
                disabled={disabled || full}
              />
            </div>
            <button type="submit" className="btn btn--pink add-button" disabled={disabled || full}>
              ДОБАВИТЬ
            </button>
            {error ? (
              <p className="form-error" role="alert">
                {error}
              </p>
            ) : (
              <p className="hint">Добавь всех участников — автомат всё перемешает.</p>
            )}
          </form>

          <div className="options">
            <span className="field-label">РЕЖИМ</span>
            <div className="segmented" role="group" aria-label="Режим распределения">
              <button
                type="button"
                aria-pressed={mode === 'secret'}
                onClick={() => onModeChange('secret')}
                disabled={disabled}
              >
                СЕКРЕТНО
              </button>
              <button
                type="button"
                aria-pressed={mode === 'open'}
                onClick={() => onModeChange('open')}
                disabled={disabled}
              >
                ОТКРЫТО
              </button>
            </div>
            <p className="hint">
              {mode === 'secret'
                ? 'Каждый получает личный билет и видит только своего человека.'
                : 'Пары раскрываются на экране по одной — как в казино.'}
            </p>

            <label className={`switch${players.length < 3 ? ' is-disabled' : ''}`}>
              <input
                type="checkbox"
                checked={avoidMutual}
                onChange={(event) => onAvoidMutualChange(event.target.checked)}
                disabled={disabled || players.length < 3}
              />
              <span className="switch-box" aria-hidden="true" />
              <span>
                Без взаимных пар <em>(A→B и B→A)</em>
              </span>
            </label>
            <p className="hint">
              {players.length < 3 ? 'Доступно от трёх игроков.' : 'Чтобы подарки не замкнулись на двоих.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
