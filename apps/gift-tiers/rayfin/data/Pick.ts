import { date, decimal, entity, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub', 'clientId'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class Pick {
  @uuid()
  id!: string;

  @uuid()
  clientId!: string;

  @text({ max: 64 })
  ownerSub!: string;

  @text({ min: 3, max: 80 })
  item!: string;

  @decimal()
  value!: number;

  @date()
  decidedAt!: Date;
}
