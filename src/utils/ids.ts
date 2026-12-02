/**
 * Checks an id that is about to be placed in a request path and returns it
 * encoded as one path segment.
 *
 * Ids often come from outside (an end user, a webhook, a queue). Encoding
 * keeps characters such as `/`, `?` and `#` from changing which endpoint is
 * called. `.` and `..` survive encoding and a URL reads them as "this folder"
 * and "the folder above", so they are refused, as is a blank value.
 * @param value - The id as the caller gave it.
 * @param name - The parameter's name, used in the error message (for example `fileId`).
 * @returns The id, encoded for use as a single path segment.
 * @throws {Error} When the id is not a string, is blank, or is `.` or `..`.
 */
export function pathId(value: string, name: string): string {
  if (typeof value !== "string" || value.trim() === "")
    throw new Error(`${name} is required.`);
  if (value === "." || value === "..")
    throw new Error(`${name} is not a valid id.`);
  return encodeURIComponent(value);
}

/**
 * Checks an id that travels in the query string or the body, where the HTTP
 * client encodes it. Returns the id unchanged.
 * @param value - The id as the caller gave it.
 * @param name - The parameter's name, used in the error message.
 * @throws {Error} When the id is not a string, is blank, or is `.` or `..`.
 */
export function requireId(value: string, name: string): string {
  pathId(value, name);
  return value;
}
