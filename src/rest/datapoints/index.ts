import { AlfredClient } from "..";
import { DataPointResult } from "../../interfaces";

export class DataPoints {
  constructor(private client: AlfredClient) {}

  /**
   * Fetches datapoint values for a specific file by its ID.
   *
   * @async
   * @param {string} fileId - The unique identifier of the file.
   * @returns {Promise<DataPointResult[]>} - A promise that resolves to an array of DataPointResult objects.
   * @throws {HTTPError} Will throw an error if the HTTP request fails.
   */
  async getValues(fileId: string): Promise<DataPointResult[]> {
    if (typeof fileId !== "string" || fileId.trim() === "")
      throw new Error("fileId is required.");
    // `.` and `..` survive encoding and would be read as path navigation.
    if (fileId === "." || fileId === "..")
      throw new Error("fileId is not a valid id.");
    const response = await this.client._http.get<DataPointResult[]>(
      `api/values/file/${encodeURIComponent(fileId)}`
    );
    return response.data;
  }
}

export default DataPoints;
