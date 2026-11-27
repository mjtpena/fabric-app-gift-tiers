import { decimal, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class Programme {
  @uuid()
  id!: string;

  @text({ min: 3, max: 80 })
  progName!: string;

  @int()
  year!: number;

  @decimal()
  budget!: number;

  @decimal()
  minPerClient!: number;

  @decimal()
  maxPerClient!: number;

  @int()
  noRepeatYears!: number;

  @text({ max: 64 })
  ownerSub!: string;
}
