import { AlfredClient } from "..";
import {
  CreateTagRequest,
  CreateTagResult,
  GetTagOptions,
  GetTagsOptions,
  GetTagsPagedOptions,
  Tag,
  TagListItem,
  TagPage,
  UpdateTagRequest,
  UpdateTagResult,
} from "../../interfaces/tag";
import { pathId } from "../../utils/ids";

/**
 * Document types. The API and this library call a document type a "tag".
 */
export class Tags {
  constructor(private client: AlfredClient) {}

  /**
   * Lists the document types the caller can see. Without `page` and
   * `page_size` the answer is a plain array of every match; with either, it
   * is one page.
   *
   * @param options - Filters and paging.
   * @returns An array of types, or a page of them when `page` or `page_size` was given.
   * @throws {NotFoundError} When Alfred cannot tell who the signed-in person is (it answers 404 with no body).
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async getAll(options: GetTagsPagedOptions): Promise<TagPage>;
  async getAll(options?: GetTagsOptions): Promise<TagListItem[]>;
  async getAll(
    options: GetTagsOptions | GetTagsPagedOptions = {}
  ): Promise<TagListItem[] | TagPage> {
    const params: Record<string, string | number | boolean> = {};
    if (options.page !== undefined) params.page = options.page;
    if (options.page_size !== undefined) params.page_size = options.page_size;
    if (options.query !== undefined) params.query = options.query;
    if (options.include_disabled !== undefined)
      params.include_disabled = options.include_disabled;

    const resp = await this.client._http.get<TagListItem[] | TagPage>(
      "/api/tags",
      { params }
    );
    return resp.data;
  }

  /**
   * Reads one document type with its data points.
   *
   * @param tagId - Id of the document type.
   * @param options - `expand` asks for more detail.
   * @returns The document type.
   * @throws {Error} When `tagId` is blank, `.` or `..`.
   * @throws {BadRequestError} When `expand` holds a value Alfred does not know (the answer lists the allowed ones in `errors`).
   * @throws {AuthenticationError} When the type does not exist or the caller may not see it: Alfred answers 401 for both.
   * @throws {NotFoundError} When the type was removed while the request ran.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async get(tagId: string, options: GetTagOptions = {}): Promise<Tag> {
    const params: Record<string, string> = {};
    const expand = options.expand;
    if (expand !== undefined) {
      params.expand = typeof expand === "string" ? expand : expand.join(",");
    }

    const resp = await this.client._http.get<Tag>(
      `/api/tag/${pathId(tagId, "tagId")}`,
      { params }
    );
    return resp.data;
  }

  /**
   * Creates a document type in the caller's workspace.
   *
   * @param tag - Name and, optionally, description of the new type.
   * @returns The id of the new type, and warnings when there are any.
   * @throws {BadRequestError} When a type with the same name exists, the workspace has no cloud settings, the save failed, or `name` is missing or blank.
   * @throws {AuthenticationError} When the API key has no workspace.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async create(tag: CreateTagRequest): Promise<CreateTagResult> {
    const resp = await this.client._http.post<CreateTagResult>("/api/tag", tag);
    return resp.data;
  }

  /**
   * Changes the description of a document type, or disables or enables it.
   *
   * @param tagId - Id of the document type.
   * @param changes - The fields to change.
   * @returns The id of the type.
   * @throws {Error} When `tagId` is blank, `.` or `..`.
   * @throws {BadRequestError} When the type does not exist, the body is empty, or the change was not saved.
   * @throws {AuthenticationError} When the type belongs to another workspace.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async update(
    tagId: string,
    changes: UpdateTagRequest
  ): Promise<UpdateTagResult> {
    const resp = await this.client._http.patch<UpdateTagResult>(
      `/api/tag/${pathId(tagId, "tagId")}`,
      changes
    );
    return resp.data;
  }
}

export default Tags;
