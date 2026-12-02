import { AlfredClient } from "../index";
import {
  ChangeFileTypeResult,
  DownloadResult,
  FileDetails,
  FileEventLog,
  FileUploadPayload,
  FileUploadResult,
  FileVersion,
  GetAllFilesOptions,
  GetAllFilesResult,
  ReextractFileOptions,
  ReextractFileResult,
  ReprocessFileOptions,
  ReprocessFileResult,
  ShareFileOptions,
  ShareFileResult,
  UploadFilePayload,
  UploadFileResult,
} from "../../interfaces";
import FormData from "form-data";
import { escapeMultipartFilename, safeMimeType } from "../../utils/multipart";
import { pathId, requireId } from "../../utils/ids";
import { aliasesFor, toWireNames } from "../../utils/wire-names";

/** The names `POST api/file/upload` reads. */
const UPLOAD_NAMES = [
  "url",
  "urls",
  "source",
  "container",
  "file_name",
  "file_names",
  "merge",
  "decompose",
  "page_rotation",
  "metadata",
  "propagate_metadata",
  "parent_file_prefix",
  "channel",
  "correlation_id",
  "password",
  "priority",
];

/** Spellings version 1 accepted for the upload options. */
const UPLOAD_ALIASES = aliasesFor(UPLOAD_NAMES, {
  filename: "file_name",
  filenames: "file_names",
});

const UPLOAD_FILE_ALIASES = aliasesFor(["session_id"]);
const UPLOAD_FILE_CONTENT_ALIASES = aliasesFor(["original_name"]);

/**
 * Reduces a name that came from outside to a bare file name: both kinds of
 * slash separate path segments and only the last one is kept, control
 * characters are removed, and `.`, `..` or nothing at all gives "".
 */
function toBareFileName(name: string): string {
  // eslint-disable-next-line no-control-regex
  const clean = name.replace(/[\x00-\x1f\x7f]/g, "");
  const last = clean.replace(/\\/g, "/").split("/").pop() as string;
  const trimmed = last.trim();
  return trimmed === "." || trimmed === ".." ? "" : trimmed;
}

// One or more RFC 2047 encoded words, `=?charset?B or Q?text?=`, and nothing else.
const ENCODED_WORD = "=\\?([^?\\s]+)\\?([bBqQ])\\?([^?\\s]*)\\?=";
const ENCODED_VALUE = new RegExp(`^${ENCODED_WORD}(?:\\s+${ENCODED_WORD})*$`);

/**
 * .NET writes a file name with characters outside ASCII into `filename=` as
 * encoded words, for example `"=?utf-8?B?cmVzdW3DqS5wZGY=?="`. Decodes such a
 * value. A value that is not made only of encoded words, or whose bytes are
 * not valid in its charset, is returned as it is.
 */
function decodeEncodedWords(value: string): string {
  if (!ENCODED_VALUE.test(value)) return value;
  const bytes: Buffer[] = [];
  let charset = "";
  const word = new RegExp(ENCODED_WORD, "g");
  let match: RegExpExecArray | null;
  while ((match = word.exec(value)) !== null) {
    const [, wordCharset, encoding, text] = match;
    // All the words of one value share a charset; the first one decides.
    charset = charset || wordCharset;
    bytes.push(
      encoding.toUpperCase() === "B"
        ? Buffer.from(text, "base64")
        : Buffer.from(
            text
              .replace(/_/g, " ")
              .replace(/=([0-9A-Fa-f]{2})/g, (_m, hex: string) =>
                String.fromCharCode(parseInt(hex, 16))
              ),
            "latin1"
          )
    );
  }
  try {
    return new TextDecoder(charset, { fatal: true }).decode(
      Buffer.concat(bytes)
    );
  } catch {
    // A charset this runtime does not know, or bytes that are not valid in it.
    return value;
  }
}

/**
 * Reads the file name from a `Content-Disposition` header value. Prefers the
 * RFC 5987 `filename*=` form, then a quoted `filename="..."`, then a bare
 * token. A name written as RFC 2047 encoded words (the form .NET uses for
 * names with non-ASCII characters) is decoded. The result is a bare file name
 * (no folders, no control characters), or an empty string when there is no
 * usable name.
 */
export function parseContentDispositionFilename(
  header: string | undefined | null
): string {
  return toBareFileName(readContentDispositionFilename(header));
}

function readContentDispositionFilename(
  header: string | undefined | null
): string {
  if (!header || typeof header !== "string") return "";

  const star = /(?:^|;)\s*filename\*\s*=\s*([^;]*)/i.exec(header);
  if (star) {
    let value = star[1].trim();
    const ext = /^[^']*'[^']*'(.*)$/.exec(value);
    if (ext) value = ext[1];
    try {
      const decoded = decodeURIComponent(value);
      if (decoded) return decoded;
    } catch {
      // fall through to the plain forms
    }
  }

  const quoted = /(?:^|;)\s*filename\s*=\s*"((?:[^"\\]|\\.)*)"/i.exec(header);
  // Only `\"` and `\\` are escapes: any other backslash is kept, so a Windows
  // path such as `C:\Users\a.pdf` still reads as a path.
  if (quoted) return decodeEncodedWords(quoted[1].replace(/\\(["\\])/g, "$1"));

  const bare = /(?:^|;)\s*filename\s*=\s*([^;"]*)/i.exec(header);
  if (bare) return decodeEncodedWords(bare[1].trim());

  return "";
}

/** The `requestReview` query parameter, when the caller gave `request_review`. */
const reviewParams = (options: {
  request_review?: boolean;
}): Record<string, boolean> =>
  options.request_review === undefined
    ? {}
    : { requestReview: options.request_review };

/** Files: what Alfred stores and processes, and the ways to send it files. */
export class Files {
  constructor(private client: AlfredClient) {}

  /**
   * Reads the details of a file.
   *
   * @param fileId - Id of the file.
   * @returns The file, as Alfred sends it.
   * @throws {Error} When `fileId` is blank, `.` or `..`.
   * @throws {NotFoundError} When the file does not exist or belongs to another workspace.
   * @throws {ConflictError} When the file exists but is in a state that cannot be read (Alfred answers 409 with no explanation).
   */
  async get(fileId: string): Promise<FileDetails> {
    const resp = await this.client._http.get<FileDetails>(
      `api/file/detail/${pathId(fileId, "fileId")}`
    );
    return resp.data;
  }

  /**
   * Reads one page of the workspace's files.
   *
   * With an API key every file of the workspace is listed. For a signed-in
   * person only files whose document type the person may see are listed.
   *
   * @param options - Which page to read.
   * @returns The page, as Alfred sends it. A caller with no workspace gets an empty page, not an error.
   */
  async getAll(options: GetAllFilesOptions = {}): Promise<GetAllFilesResult> {
    // The API binds `currentPage` and `pageSize`.
    const params: Record<string, number> = {};
    if (options.page !== undefined) params.currentPage = options.page;
    if (options.page_size !== undefined) params.pageSize = options.page_size;
    const resp = await this.client._http.get<GetAllFilesResult>(
      "api/file/all",
      { params }
    );
    return resp.data;
  }

  /**
   * Downloads the original file.
   *
   * The whole file is held in memory. The returned name comes from the
   * response and is cleaned to a bare file name, but a caller that writes the
   * file to disk should still choose the folder itself.
   *
   * @param fileId - Id of the file.
   * @returns The content, the file name and the MIME type. This object is built by the SDK from the response.
   * @throws {Error} When `fileId` is blank, `.` or `..`.
   * @throws {NotFoundError} When the file does not exist or belongs to another workspace.
   */
  async download(fileId: string): Promise<DownloadResult> {
    const resp = await this.client._http.get(
      `api/file/download/${pathId(fileId, "fileId")}`,
      {
        responseType: "arraybuffer",
      }
    );

    return {
      buffer: Buffer.from(resp.data),
      original_name: parseContentDispositionFilename(
        resp.headers["content-disposition"]
      ),
      // Newer axios types a header as string, number, list or object.
      mimetype: String(
        resp.headers["content-type"] || "application/octet-stream"
      ),
    };
  }

  /**
   * Uploads one local file into a session. The file is not processed until a
   * job is created from the session (`jobs.create`).
   *
   * @param payload - The file, the session and, optionally, metadata and channel.
   * @returns The id of the stored file.
   * @throws {Error} When `session_id` is missing, or the file's `mimetype` is not a valid MIME type.
   * @throws {BadRequestError} When the session is unknown, belongs to another workspace, has expired or was already submitted; when the file or its name or type is missing; or for any other fault in the request (the message says which).
   * @throws {PermissionError} When a signed-in person has neither the Uploader nor the Admin role (API keys may always upload).
   * @throws {ConflictError} When the workspace has no storage configured.
   * @throws {PayloadTooLargeError} When the file is over 250 MB or over the workspace's largest accepted file; `maxBytes` holds the limit.
   */
  async uploadFile(payload: UploadFilePayload): Promise<UploadFileResult> {
    // Checked first so a malformed type fails before anything is built or sent.
    const wire = toWireNames(
      payload,
      UPLOAD_FILE_ALIASES,
      "files.uploadFile"
    ) as unknown as UploadFilePayload;
    const file = toWireNames(
      wire.file,
      UPLOAD_FILE_CONTENT_ALIASES,
      "files.uploadFile"
    ) as unknown as UploadFilePayload["file"];
    const contentType = safeMimeType(file.mimetype);
    const formData = new FormData();

    formData.append("session_id", requireId(wire.session_id, "session_id"));
    formData.append("file", file.buffer, {
      filename: escapeMultipartFilename(file.original_name),
      contentType,
    });
    if (wire.metadata)
      formData.append("metadata", JSON.stringify(wire.metadata));
    if (wire.channel) formData.append("channel", wire.channel);

    const resp = await this.client._http.post<UploadFileResult>(
      "api/file/uploadfile",
      formData,
      {
        headers: formData.getHeaders(),
      }
    );

    return resp.data;
  }

  /**
   * Asks Alfred to fetch files from URLs or from a connected source and to
   * process them as a new job.
   *
   * @param payload - Where the files are and how to process them.
   * @returns The new job's id, the correlation id and any warnings.
   * @throws {BadRequestError} When the request is refused: no source, more than one kind of source, an unavailable password feature, a metadata count that does not match the files, and so on (the message says which).
   * @throws {ServerError} When Alfred could not create a job.
   */
  async upload(payload: FileUploadPayload): Promise<FileUploadResult> {
    const resp = await this.client._http.post<FileUploadResult>(
      "api/file/upload",
      toWireNames(payload, UPLOAD_ALIASES, "files.upload")
    );

    return resp.data;
  }

  /**
   * Lists the events Alfred recorded for a file, oldest to newest as stored.
   *
   * @param fileId - Id of the file.
   * @returns The events, as Alfred sends them.
   * @throws {Error} When `fileId` is blank, `.` or `..`.
   * @throws {NotFoundError} When the file does not exist or belongs to another workspace. Unlike `get`, a platform administrator gets no access to another workspace's file here.
   */
  async getEvents(fileId: string): Promise<FileEventLog[]> {
    const resp = await this.client._http.get<FileEventLog[]>(
      `api/file/events/${pathId(fileId, "fileId")}`
    );
    return resp.data;
  }

  /**
   * Lists the text versions of a file: the text Alfred read from it.
   *
   * @param fileId - Id of the file.
   * @returns The versions of the file's current processing attempt, as Alfred sends them.
   * @throws {Error} When `fileId` is blank, `.` or `..`.
   * @throws {NotFoundError} When the file does not exist, belongs to another workspace, or has no processing attempt yet.
   */
  async getVersions(fileId: string): Promise<FileVersion[]> {
    const resp = await this.client._http.get<FileVersion[]>(
      `api/file/versions/${pathId(fileId, "fileId")}`
    );
    return resp.data;
  }

  /**
   * Creates a public download link for a finished file. Anyone who has the
   * link can download the file until the link expires.
   *
   * @param fileId - Id of the file.
   * @param options - How long the link works and how it is built. Unless `does_not_expire` is true, `length` (seconds, at least 60) is required.
   * @returns The file id and the link.
   * @throws {Error} When `fileId` is blank, `.` or `..`.
   * @throws {BadRequestError} When the file does not exist or belongs to another workspace, when `length` is missing, not a number or under 60 seconds, or when the body is not valid JSON. Alfred hides the exact reason in a generic message.
   * @throws {ServerError} When the file has not finished processing, or a signed-in person has no access to the file's document type. Alfred answers 500 for both.
   */
  async share(
    fileId: string,
    options: ShareFileOptions = {}
  ): Promise<ShareFileResult> {
    const resp = await this.client._http.post<ShareFileResult>(
      `api/file/share/${pathId(fileId, "fileId")}`,
      options
    );
    return resp.data;
  }

  /**
   * Gives a file another document type and sends it to extraction under the
   * new type.
   *
   * Callers: an API key, or a signed-in person who is an Admin, an Account
   * Admin or a Validator and who holds the `file.reextract` permission on the
   * file and on the new type. A caller without that permission gets a
   * `PermissionError`; this includes an API key when Alfred has not been set
   * up to let keys change types.
   *
   * @param fileId - Id of the file.
   * @param tagId - Id of the new document type.
   * @returns The file id and the new type's id.
   * @throws {Error} When `fileId` or `tagId` is blank, `.` or `..`.
   * @throws {BadRequestError} When the file cannot change type now (the message says why, for example that it is not finished or that its job was canceled).
   * @throws {AuthenticationError} When a signed-in person is not an Admin, Account Admin or Validator.
   * @throws {PermissionError} When the caller may not re-extract this file or use this type (Alfred answers 403 or 404 with a message about the action not being permitted).
   * @throws {NotFoundError} When the file or the document type does not exist in the caller's workspace.
   * @throws {ConflictError} When someone else is reviewing the file (the message names them), or the file is an ad-hoc file, whose type never changes.
   */
  async changeType(
    fileId: string,
    tagId: string
  ): Promise<ChangeFileTypeResult> {
    const resp = await this.client._http.post<ChangeFileTypeResult>(
      `api/file/${pathId(fileId, "fileId")}/tag`,
      { tag_id: requireId(tagId, "tagId") }
    );
    return resp.data;
  }

  /**
   * Runs extraction on a file again, keeping its document type.
   *
   * @param fileId - Id of the file.
   * @param options - `request_review` holds the new result for a person's review.
   * @returns The file id and whether review was requested.
   * @throws {Error} When `fileId` is blank, `.` or `..`.
   * @throws {BadRequestError} When the file does not qualify, for example it is not classified yet or is a page of a grouped document (the message says why).
   * @throws {ConflictError} When the file or its job is busy: a run is live, or the job is being canceled or restarted, or a bulk operation is running on it. Try again later.
   * @throws {PermissionError} When the caller may not re-extract files (Alfred answers 403 or 404 with a message about the action not being permitted).
   */
  async reextract(
    fileId: string,
    options: ReextractFileOptions = {}
  ): Promise<ReextractFileResult> {
    const resp = await this.client._http.post<ReextractFileResult>(
      `api/file/reextract/${pathId(fileId, "fileId")}`,
      undefined,
      { params: reviewParams(options) }
    );
    return resp.data;
  }

  /**
   * Sends a file back through the whole pipeline.
   *
   * Alfred refuses this to API keys. A signed-in person may do it when the
   * person has the `file.reprocess` permission, which Admins and Account
   * Admins have unless their workspace denies it.
   *
   * @param fileId - Id of the file.
   * @param options - `skip_cache` skips the classification cache for this run; `request_review` holds the result for a person's review.
   * @returns The file id and the options Alfred applied.
   * @throws {Error} When `fileId` is blank, `.` or `..`.
   * @throws {PermissionError} When the caller is an API key, or a person without the `file.reprocess` permission (Alfred answers 403 or 404 with a message about the action not being permitted).
   * @throws {BadRequestError} When the file does not qualify, for example its job was canceled, it is in the recycle bin or it is a page of a grouped document (the message says why).
   * @throws {ConflictError} When the file or its job is busy: a run is live, or the job is being canceled or restarted. Try again later.
   */
  async reprocess(
    fileId: string,
    options: ReprocessFileOptions = {}
  ): Promise<ReprocessFileResult> {
    const resp = await this.client._http.post<ReprocessFileResult>(
      `api/file/reprocess/${pathId(fileId, "fileId")}`,
      undefined,
      {
        params: {
          ...(options.skip_cache !== undefined && {
            skipCache: options.skip_cache,
          }),
          ...reviewParams(options),
        },
      }
    );
    return resp.data;
  }
}

export default Files;
