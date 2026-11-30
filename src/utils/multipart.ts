/**
 * Keeps caller-supplied values from changing the structure of a
 * multipart/form-data request.
 */

// Control characters (including line breaks) and the double quote.
// eslint-disable-next-line no-control-regex
const UNSAFE_IN_FILENAME = /[\x00-\x1f\x7f"]/g;

// A token as HTTP defines it (RFC 7230): letters, digits and a few symbols.
const TOKEN = "[!#$%&'*+.^_`|~0-9A-Za-z-]+";
// A quoted parameter value: any characters except control characters, with
// `"` and `\` allowed only when escaped by a backslash.
const QUOTED = '"(?:[^"\\\\\\x00-\\x1f\\x7f]|\\\\[^\\x00-\\x1f\\x7f])*"';
// `type/subtype` with optional parameters, for example
// `text/plain; charset=utf-8` or `application/ld+json; profile="https://example.com/p"`.
const MIME_TYPE = new RegExp(
  `^${TOKEN}/${TOKEN}(?:[ \\t]*;[ \\t]*${TOKEN}=(?:${TOKEN}|${QUOTED}))*$`
);

/**
 * Escapes a file name for the `filename="..."` parameter of a part, the way
 * browsers do: a line feed, a carriage return and a double quote become
 * `%0A`, `%0D` and `%22` (and any other control character its `%XX` form),
 * so a name cannot close the quoted value or start a new header line.
 * @param name - The file name as given by the caller.
 * @returns The name, safe to place inside the quoted parameter.
 */
export const escapeMultipartFilename = (name: string): string =>
  name.replace(
    UNSAFE_IN_FILENAME,
    (char) =>
      "%" + char.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")
  );

/**
 * Checks a MIME type before it is written as the `Content-Type` of a part.
 * A value with line breaks or other unexpected characters could add headers
 * to the part, or cut its headers short and prepend bytes to the file.
 * @param mimetype - The MIME type given by the caller, if any.
 * @returns The MIME type, or `undefined` when none was given.
 * @throws {Error} When the value is not a well-formed MIME type.
 */
export const safeMimeType = (mimetype?: string | null): string | undefined => {
  if (mimetype === undefined || mimetype === null || mimetype === "")
    return undefined;
  if (typeof mimetype !== "string" || !MIME_TYPE.test(mimetype))
    throw new Error(
      "The file's mimetype is not a valid MIME type (expected a form such as application/pdf)."
    );
  return mimetype;
};
