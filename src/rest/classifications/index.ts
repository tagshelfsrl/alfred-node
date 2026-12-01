import FormData from "form-data";
import { escapeMultipartFilename, safeMimeType } from "../../utils/multipart";
import { pathId } from "../../utils/ids";
import { aliasesFor, toWireNames } from "../../utils/wire-names";
import { AlfredClient } from "../index";
import {
  Classification,
  CreateClassification,
  CreateClassificationFromFile,
  QueuedClassification,
} from "../../interfaces";

const OPTION_ALIASES = aliasesFor(["file_name", "correlation_id"]);
const FILE_ALIASES = aliasesFor(["original_name"]);

/**
 * Standalone classification: decide which of your own classes a text or a
 * file belongs to, with no document types set up beforehand.
 */
export class Classifications {
  constructor(private client: AlfredClient) {}

  /**
   * Starts the classification of a text against criteria you send.
   *
   * Every call creates and bills one request. There is no idempotency: a
   * retried create is a second, billed request. If a call timed out but you
   * received an id, use `get` instead.
   *
   * @param request - The criteria (`tags`), the `text` and optional `file_name` and `correlation_id`.
   * @returns The queued request. Poll it with `get`.
   * @throws {BadRequestError} When the criteria or the text are not valid (400, reasons under `errors`).
   * @throws {PermissionError} When standalone classification is not enabled for the workspace, or the caller belongs to no workspace (403).
   * @throws {PayloadTooLargeError} When a limit is passed: more than 50 criteria, a description over 1,000 characters, a text over 200,000 characters or a body over 2 MB (413).
   * @throws {ServerError} When the classifier is off, processing is on hold or the request could not be sent (503), or Alfred could not store it (500).
   */
  async create(request: CreateClassification): Promise<QueuedClassification> {
    const body = toWireNames(request, OPTION_ALIASES, "classifications.create");

    const resp = await this.client._http.post<QueuedClassification>(
      "api/classify",
      body
    );
    return resp.data;
  }

  /**
   * Starts the classification of a file against criteria you send.
   *
   * Every call creates and bills one request; a retried create is a second,
   * billed request. The criteria travel as JSON in the multipart field `tags`.
   *
   * @param request - The `file` (`buffer`, `original_name`, optional `mimetype`), the criteria (`tags`) and an optional `correlation_id`.
   * @returns The queued request. Poll it with `get`.
   * @throws {Error} When `file.buffer` or `file.original_name` is missing, or `file.mimetype` is not a well-formed MIME type. Nothing is sent.
   * @throws {BadRequestError} When the file name has no supported extension, the file is empty or the criteria are not valid (400).
   * @throws {PermissionError} When standalone classification is not enabled for the workspace (403).
   * @throws {PayloadTooLargeError} When the file is over 20 MB, the whole body over 22 MB, or another limit is passed (413).
   * @throws {ServerError} When the classifier is off, processing is on hold or the request could not be sent (503), or Alfred could not store it (500).
   */
  async createFromFile(
    request: CreateClassificationFromFile
  ): Promise<QueuedClassification> {
    if (!request.file || !request.file.buffer)
      throw new Error("file.buffer is required.");

    // Version 1 spelled the file's name `originalName`.
    const file = toWireNames(
      request.file,
      FILE_ALIASES,
      "classifications.createFromFile"
    );
    const name = file.original_name;
    if (typeof name !== "string" || name === "")
      throw new Error(
        "file.original_name is required: the API reads the file type from its extension."
      );

    // Validate before building the request: a malformed type throws here
    const contentType = safeMimeType(file.mimetype as string | undefined);

    // Only the fields the API reads in a multipart body are sent.
    const legacy = request as unknown as Record<string, unknown>;
    const fields = toWireNames(
      {
        tags: request.tags,
        correlation_id: request.correlation_id,
        correlationId: legacy.correlationId,
      },
      OPTION_ALIASES,
      "classifications.createFromFile"
    );

    const formData = new FormData();
    formData.append("file", request.file.buffer, {
      filename: escapeMultipartFilename(name),
      contentType,
    });
    formData.append("tags", JSON.stringify(fields.tags));
    if (fields.correlation_id)
      formData.append("correlation_id", String(fields.correlation_id));

    const resp = await this.client._http.post<QueuedClassification>(
      "api/classify",
      formData,
      {
        headers: formData.getHeaders(),
      }
    );
    return resp.data;
  }

  /**
   * Reads a classification request and, once it finished, its result or error.
   *
   * Poll every 1 to 2 seconds until `status` is `completed` or `failed`.
   *
   * @param classificationId - The `id` that `create` or `createFromFile` returned.
   * @returns The request, in the shape of its `status`.
   * @throws {Error} When `classificationId` is blank, `.` or `..`. Nothing is sent.
   * @throws {NotFoundError} When the id is not a classification request of the workspace (404).
   * @throws {PermissionError} When standalone classification is not enabled for the workspace (403).
   * @throws {ServerError} When Alfred could not read the request (500).
   */
  async get(classificationId: string): Promise<Classification> {
    const resp = await this.client._http.get<Classification>(
      `api/classify/${pathId(classificationId, "classificationId")}`
    );
    return resp.data;
  }
}

export default Classifications;
