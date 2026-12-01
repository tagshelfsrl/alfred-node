import { AlfredClient } from "..";
import {
  BasicSearchOptions,
  SearchResults,
  UniversalSearchOptions,
} from "../../interfaces/search";
import { requireId } from "../../utils/ids";

/**
 * Search: find documents by the text of their data point values.
 */
export class Search {
  constructor(private client: AlfredClient) {}

  /**
   * Searches the documents of the document types the caller may use, or of one of them.
   *
   * @param options - What to search for and how to page the answer. See {@link BasicSearchOptions}.
   * @returns One page of matching documents and the total number of matches.
   * @throws {Error} When `tag_id` is given but blank, `.` or `..`.
   * @throws {BadRequestError} When `tag_id` or `tag_name` is not a document type the caller may use. Alfred
   * answers the same whether it does not exist, belongs to another workspace or is not allowed.
   * @throws {AuthenticationError} When the credentials are missing, wrong or expired.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async basic(options: BasicSearchOptions): Promise<SearchResults> {
    const { query, tag_id, tag_name, page, page_size, fuzzy } = options;
    // The API binds these query parameters by their C# names.
    const response = await this.client._http.get<SearchResults>(
      "/api/search/basic",
      {
        params: {
          query,
          tagId: tag_id === undefined ? undefined : requireId(tag_id, "tag_id"),
          tagName: tag_name,
          page,
          pageSize: page_size,
          fuzzy,
        },
      }
    );
    return response.data;
  }

  /**
   * Searches the documents of every document type of the caller's workspace.
   *
   * @param options - What to search for and how to page the answer. See {@link UniversalSearchOptions}.
   * @returns One page of matching documents and the total number of matches.
   * @throws {AuthenticationError} When the credentials are missing, wrong or expired.
   * @throws {HTTPError} When Alfred answers with an error status.
   */
  async universal(options: UniversalSearchOptions): Promise<SearchResults> {
    const { query, page, page_size, fuzzy } = options;
    const response = await this.client._http.get<SearchResults>(
      "/api/search/universal",
      { params: { query, page, pageSize: page_size, fuzzy } }
    );
    return response.data;
  }
}

export default Search;
