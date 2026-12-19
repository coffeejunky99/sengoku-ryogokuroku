declare const brand: unique symbol;

export type Brand<TValue, TBrand extends string> = TValue & {
  readonly [brand]: TBrand;
};

export type ClanId = Brand<string, 'ClanId'>;
export type CastleId = Brand<string, 'CastleId'>;
export type RouteId = Brand<string, 'RouteId'>;
export type GeneralId = Brand<string, 'GeneralId'>;
export type FacilityId = Brand<string, 'FacilityId'>;
export type TaskId = Brand<string, 'TaskId'>;

/** Check the serialized shape only; existence in master data is a separate constraint. */
export function hasStableId(value: unknown, prefix: string): value is string {
  return typeof value === 'string' && value.startsWith(prefix) && /^[a-z0-9_]+$/.test(value.slice(prefix.length));
}
