import { AppMarker } from './AppMarker.js';
import { Client } from './Client.js';
import { GiftHistory } from './GiftHistory.js';
import { Person } from './Person.js';
import { Pick } from './Pick.js';
import { Programme } from './Programme.js';
import { Tier } from './Tier.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Programme: Programme;
  Tier: Tier;
  Client: Client;
  GiftHistory: GiftHistory;
  Pick: Pick;
};

export const schema = [Person, AppMarker, Programme, Tier, Client, GiftHistory, Pick];
