/**
 * Wire-format types.
 *
 * The API is the boundary: whatever Laravel returns is not trusted to match a
 * domain type until it has been mapped. `unknown` at the edge plus these two
 * aliases keeps that boundary visible instead of hiding it behind `any`.
 */

/** A JSON object on the wire (camelCase in the UI, snake_case on the request). */
export type ApiPayload = Record<string, unknown>;

/** A row returned by the API after the snake_case → camelCase pass. */
export type ApiRecord = Record<string, unknown>;

/** Query string parameters for list endpoints. */
export type ApiQueryParams = Record<string, string | number | boolean | undefined>;

/**
 * Pulls the useful body out of an API response. Laravel sometimes wraps the
 * payload in `{ data: ... }`, sometimes not; both shapes are handled here so
 * the callers never guess.
 */
export const readEnvelope = (response: unknown): unknown => {
  const body = (response as { data?: unknown } | null | undefined)?.data;
  if (body && typeof body === 'object' && 'data' in (body as Record<string, unknown>)) {
    return (body as Record<string, unknown>).data;
  }
  return body ?? response;
};
