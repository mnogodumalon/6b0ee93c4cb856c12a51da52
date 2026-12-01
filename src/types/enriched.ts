import type { Abstimmung } from './app';

export type EnrichedAbstimmung = Abstimmung & {
  saengerName: string;
  stueckName: string;
};
