import { decimal, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub', 'programmeId'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class Tier {
  @uuid()
  id!: string;

  @uuid()
  programmeId!: string;

  @text({ max: 64 })
  ownerSub!: string;

  @text({ min: 2, max: 30 })
  tierName!: string;

  @int()
  minScore!: number;

  @decimal()
  weight!: number;
}
