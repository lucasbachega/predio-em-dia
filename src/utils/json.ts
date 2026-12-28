export type JsonValue = string | number | boolean | null | readonly JsonValue[] | JsonObject;

// Campos `undefined` são aceitos na entrada e descartados ao gravar (o JSON não os representa).
export interface JsonObject {
  readonly [key: string]: JsonValue | undefined;
}

export function compactJson(object: JsonObject): JsonObject {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined));
}
