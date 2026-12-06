export type Mode = 'secret' | 'open';

export type Participant = {
  id: string;
  name: string;
};

/** giver id -> receiver id */
export type Assignment = Record<string, string>;

export type Round = {
  players: Participant[];
  assignment: Assignment;
  /** order in which pairs are revealed (open mode); also the shuffled roster */
  order: string[];
  /** how many pairs have already been revealed (open mode) */
  revealed: number;
  mode: Mode;
  createdAt: string;
};

/** Everything encoded into a personal ticket link. */
export type TicketPayload = {
  v: 1;
  n: string;
};

export type PersistedState = {
  players: Participant[];
  mode: Mode;
  avoidMutual: boolean;
  round: Round | null;
};
