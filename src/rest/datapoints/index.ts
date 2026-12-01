import { AlfredClient } from "..";
import {
  DataPointDefinition,
  DataPointReportRow,
  DataPointResult,
  GetReportOptions,
} from "../../interfaces";
import { pathId } from "../../utils/ids";

/**
 * Data points: the pieces of information Alfred extracts from a document.
 * Read the values of one file or of a whole document type, and the
 * definitions of a document type's data points.
 */
export class DataPoints {
  constructor(private client: AlfredClient) {}

  /**
   * Reads the data point values of one file.
   *
   * Returns one row per data point of the file's document type. A data point
   * that was not found in the document comes back with `value: ""` and a
   * `classification_score` of `0`. Key integrations on `field_key`, not on
   * `metadata_name`.
   *
   * @param fileId - Id of the file.
   * @returns One row per data point, as Alfred sends them.
   * @throws {Error} When `fileId` is blank, `.` or `..`.
   * @throws {NotFoundError} When the file does not exist, has not finished
   *   processing, has no document type, is canceled or failed, or its
   *   document type has no data points to extract. Wait for the file to
   *   finish before asking.
   * @throws {AuthenticationError} When the file belongs to another workspace,
   *   or a user may not use the file's document type.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async getValues(fileId: string): Promise<DataPointResult[]> {
    const response = await this.client._http.get<DataPointResult[]>(
      `api/values/file/${pathId(fileId, "fileId")}`
    );
    return response.data;
  }

  /**
   * Reads the confirmed values of every file of one document type, in one
   * answer with no paging. For a large document type use `getReport()`.
   *
   * @param tagId - Id of the document type.
   * @returns One row per file version. See {@link DataPointReportRow}.
   * @throws {Error} When `tagId` is blank, `.` or `..`.
   * @throws {BadRequestError} When the document type does not exist.
   * @throws {AuthenticationError} When the caller may not see the document type.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async getValuesByTag(tagId: string): Promise<DataPointReportRow[]> {
    const response = await this.client._http.get<DataPointReportRow[]>(
      `api/values/tag/${pathId(tagId, "tagId")}`
    );
    return response.data;
  }

  /**
   * Reads the confirmed values of the files of one document type, one row per
   * file, optionally one page at a time.
   *
   * The answer is a bare array: it carries no total and no page count. A page
   * shorter than `page_size` is the last one. Without options every row comes
   * back.
   *
   * @param tagId - Id of the document type.
   * @param options - Paging: `page` (from 1) and `page_size` (default 10 when only `page` is given).
   * @returns The rows of the page. See {@link DataPointReportRow}.
   * @throws {Error} When `tagId` is blank, `.` or `..`.
   * @throws {AuthenticationError} When the document type does not exist or is
   *   not the caller's.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async getReport(
    tagId: string,
    options: GetReportOptions = {}
  ): Promise<DataPointReportRow[]> {
    const params: Record<string, number> = {};
    if (options.page !== undefined) params.page = options.page;
    if (options.page_size !== undefined) params.pageSize = options.page_size;
    const response = await this.client._http.get<DataPointReportRow[]>(
      `api/report/tag/${pathId(tagId, "tagId")}`,
      { params }
    );
    return response.data;
  }

  /**
   * Reads the definition of every data point of one document type: key,
   * kind of value, personal data flag, formatting and validation rules.
   *
   * @param tagId - Id of the document type.
   * @returns One definition per data point.
   * @throws {Error} When `tagId` is blank, `.` or `..`.
   * @throws {NotFoundError} When the document type does not exist or the
   *   caller may not see it.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async getDefinitions(tagId: string): Promise<DataPointDefinition[]> {
    const response = await this.client._http.get<DataPointDefinition[]>(
      `api/metadata/tag/${pathId(tagId, "tagId")}`
    );
    return response.data;
  }

  /**
   * Reads the definition of one data point. The answer has no `tag_name`.
   *
   * @param dataPointId - Id of the data point (the `metadata_id` of a value).
   * @returns The definition.
   * @throws {Error} When `dataPointId` is blank, `.` or `..`.
   * @throws {NotFoundError} When the data point does not exist or its
   *   document type is not visible to the caller.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async getDefinition(dataPointId: string): Promise<DataPointDefinition> {
    const response = await this.client._http.get<DataPointDefinition>(
      `api/metadata/detail/${pathId(dataPointId, "dataPointId")}`
    );
    return response.data;
  }
}

export default DataPoints;
