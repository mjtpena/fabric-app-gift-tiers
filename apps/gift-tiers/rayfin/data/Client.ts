import { boolean, decimal, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub', 'programmeId'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class Client {
  @uuid()
  id!: string;

  @uuid()
  programmeId!: string;

  @text({ min: 2, max: 100 })
  name!: string;

  @decimal()
  revenue!: number;

  @int()
  strategic!: number;

  @int()
  tenureYears!: number;

  @text({ min: 2, max: 2 })
  country!: string;

  @text({ max: 64 })
  ownerSub!: string;

  @uuid({ optional: true })
  tierId?: string;

  @decimal()
  allocated!: number;

  @decimal({ optional: true })
  policyCap?: number;

  @boolean()
  doNotGift!: boolean;

  @text({ max: 120, optional: true })
  doNotGiftReason?: string;
}
