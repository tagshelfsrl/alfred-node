/**
 * Request options use the names the Alfred API reads (`session_id`). Version
 * 1 of this library spelled them in camelCase (`sessionId`). The helpers here
 * keep those spellings working, with a warning, without ever renaming
 * anything else the caller sends.
 */

const warned = new Set<string>();

/** The camelCase spelling version 1 used for an API name. */
const toCamelCase = (name: string): string =>
  name.replace(/_([a-z0-9])/g, (_match, char: string) => char.toUpperCase());

/**
 * Builds the table of deprecated spellings for a list of API names: for
 * `["session_id", "channel"]` it returns `{ sessionId: "session_id" }`.
 * Names that read the same in camelCase need no entry.
 * @param names - The names the API reads.
 * @param extra - Other deprecated spellings and the API name of each.
 */
export function aliasesFor(
  names: readonly string[],
  extra: Readonly<Record<string, string>> = {}
): Readonly<Record<string, string>> {
  const aliases: Record<string, string> = Object.create(null);
  for (const name of names) {
    const camel = toCamelCase(name);
    if (camel !== name) aliases[camel] = name;
  }
  for (const [alias, name] of Object.entries(extra)) aliases[alias] = name;
  return aliases;
}

/**
 * Returns a copy of `options` in which every deprecated spelling listed in
 * `aliases` is replaced by its API name.
 *
 * - Only the listed names are renamed, and only at the top level. Values are
 *   handed over untouched, so the keys of data the caller owns (such as
 *   `metadata`) are never rewritten.
 * - A name the table does not list is forwarded as it is.
 * - When an option is given in both spellings, the API name's value is used.
 * - `undefined` values are left out.
 *
 * The first use of each deprecated spelling emits a `DeprecationWarning`
 * naming the method and the spelling to use instead.
 * @param options - The options as the caller wrote them.
 * @param aliases - Deprecated spellings and their API names, from {@link aliasesFor}.
 * @param method - The SDK method, named in the warning (for example `jobs.create`).
 */
export function toWireNames(
  options: object,
  aliases: Readonly<Record<string, string>>,
  method: string
): Record<string, unknown> {
  const wire: Record<string, unknown> = {};
  const fromAliases: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(options)) {
    if (value === undefined) continue;
    const name = aliases[key];
    if (name === undefined) {
      wire[key] = value;
      continue;
    }
    fromAliases[name] = value;
    warnOnce(method, key, name);
  }

  // The API's own spelling wins over a deprecated one.
  for (const [name, value] of Object.entries(fromAliases)) {
    if (!(name in wire)) wire[name] = value;
  }
  return wire;
}

function warnOnce(method: string, alias: string, name: string): void {
  const id = `${method}:${alias}`;
  if (warned.has(id)) return;
  warned.add(id);
  process.emitWarning(
    `${method}: the option "${alias}" is deprecated and will stop working in version 3. Use "${name}".`,
    { type: "DeprecationWarning", code: "ALFRED_DEP_CAMEL_CASE" }
  );
}

/** Forgets which warnings were already emitted. For tests. */
export function resetDeprecationWarnings(): void {
  warned.clear();
}
