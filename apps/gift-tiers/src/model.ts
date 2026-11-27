import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export const limits = {
  progName: { min: 3, max: 80 },
  tierName: { min: 2, max: 30 },
  clientName: { min: 2, max: 100 },
  doNotGiftReason: { max: 120 },
  giftItem: { min: 3, max: 80 },
} as const;

export interface Programme {
  id: string;
  progName: string;
  year: number;
  budget: number;
  minPerClient: number;
  maxPerClient: number;
  noRepeatYears: number;
  ownerSub: string;
}

export interface Tier {
  id: string;
  programmeId: string;
  ownerSub: string;
  tierName: string;
  minScore: number;
  weight: number;
}

export interface Client {
  id: string;
  programmeId: string;
  name: string;
  revenue: number;
  strategic: number;
  tenureYears: number;
  country: string;
  ownerSub: string;
  tierId: string | null;
  allocated: number;
  policyCap: number | null;
  doNotGift: boolean;
  doNotGiftReason: string | null;
}

export interface GiftHistory {
  id: string;
  clientId: string;
  ownerSub: string;
  year: number;
  item: string;
  value: number;
}

export interface Pick {
  id: string;
  clientId: string;
  ownerSub: string;
  item: string;
  value: number;
  decidedAt: string;
}

export interface Schema {
  Person: Person;
  AppMarker: AppMarker;
  Programme: Programme;
  Tier: Tier;
  Client: Client;
  GiftHistory: GiftHistory;
  Pick: Pick;
}

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Programme: {
    name: 'Programme',
    fields: {
      id: 'uuid',
      progName: 'text',
      year: 'int',
      budget: 'decimal',
      minPerClient: 'decimal',
      maxPerClient: 'decimal',
      noRepeatYears: 'int',
      ownerSub: 'text',
    },
  },
  Tier: {
    name: 'Tier',
    fields: {
      id: 'uuid',
      programmeId: 'uuid',
      ownerSub: 'text',
      tierName: 'text',
      minScore: 'int',
      weight: 'decimal',
    },
  },
  Client: {
    name: 'Client',
    fields: {
      id: 'uuid',
      programmeId: 'uuid',
      name: 'text',
      revenue: 'decimal',
      strategic: 'int',
      tenureYears: 'int',
      country: 'text',
      ownerSub: 'text',
      tierId: 'uuid',
      allocated: 'decimal',
      policyCap: 'decimal',
      doNotGift: 'bool',
      doNotGiftReason: 'text',
    },
  },
  GiftHistory: {
    name: 'GiftHistory',
    fields: {
      id: 'uuid',
      clientId: 'uuid',
      ownerSub: 'text',
      year: 'int',
      item: 'text',
      value: 'decimal',
    },
  },
  Pick: {
    name: 'Pick',
    fields: {
      id: 'uuid',
      clientId: 'uuid',
      ownerSub: 'text',
      item: 'text',
      value: 'decimal',
      decidedAt: 'date',
    },
  },
};
