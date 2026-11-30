import { AlfredClient } from "..";
import {
  CancelJobResult,
  CheckJobSourcesResult,
  CreateJob,
  CreateJobResult,
  GetJobOptions,
  JobFull,
  JobPage,
  JobSummary,
  ListJobsOptions,
  RestartJobOptions,
  RestartJobResult,
} from "../../interfaces";
import { toSnakeCase } from "../../utils/convert-case";

const requireJobId = (jobId: string): string => {
  if (typeof jobId !== "string" || jobId.trim() === "") {
    throw new Error("jobId is required.");
  }
  // Encoding leaves `.` and `..` as they are, and a URL treats them as
  // "this folder" and "the folder above", which would change the endpoint.
  if (jobId === "." || jobId === "..") {
    throw new Error("jobId is not a valid id.");
  }
  return jobId;
};

const formatDate = (value: string | Date): string =>
  value instanceof Date ? value.toISOString().slice(0, 10) : value;

type FullDetailResponse = Omit<JobFull, "priority"> & {
  priority: string | number;
};

const fullPriorityNames = ["Low", "Normal", "High", "Urgent"] as const;

const fullDetail = (data: FullDetailResponse): JobFull => {
  const priority =
    typeof data.priority === "number"
      ? fullPriorityNames[data.priority]
      : data.priority;
  if (typeof priority !== "string") {
    throw new Error("This server returned an unrecognized job priority.");
  }
  return { ...data, priority };
};

const requireSupportedJobRecord = (job: { correlationId?: unknown }): void => {
  if (typeof job.correlationId !== "string") {
    throw new Error("Reading job records requires Alfred 1.127.0 or later.");
  }
};

const requireJobSummary = (job: JobSummary): void => {
  requireSupportedJobRecord(job);
  if (
    typeof job.failedFilesCount !== "number" ||
    typeof job.priority !== "string"
  ) {
    throw new Error("This server did not return a supported job summary.");
  }
};

export class Jobs {
  constructor(private client: AlfredClient) {}

  /**
   * Creates a new job.
   *
   * @async
   * @param {CreateJob} createJob - The job creation request object.
   * @returns {Promise<CreateJobResult>} - A promise that resolves to a CreateJobResult object.
   * @throws {HTTPError} Will throw an error if the HTTP request fails.
   */

  async create(createJob: CreateJob): Promise<CreateJobResult> {
    const { metadata, ...fields } = createJob;
    const body = toSnakeCase(fields);
    if (metadata !== undefined) body.metadata = metadata;
    const response = await this.client._http.post<CreateJobResult>(
      `api/job/create`,
      body
    );
    return response.data;
  }

  /**
   * Fetches a job by its ID. Returns the summary unless `view: "full"` is passed.
   *
   * @async
   * @param {string} jobId - The unique identifier of the job.
   * @param {GetJobOptions} [options] - `view` and, for the full view, `exclude`.
   * @returns {Promise<JobSummary | JobFull>} - The summary by default or with `view: "summary"`, the full record with `view: "full"`.
   * @throws {Error} If `jobId` is blank.
   * @throws {HTTPError} Will throw an error if the HTTP request fails.
   */
  async get(
    jobId: string,
    options?: GetJobOptions & { view?: "summary" }
  ): Promise<JobSummary>;
  async get(
    jobId: string,
    options: GetJobOptions & { view: "full" }
  ): Promise<JobFull>;
  async get(
    jobId: string,
    options?: GetJobOptions
  ): Promise<JobSummary | JobFull>;
  async get(
    jobId: string,
    options: GetJobOptions = {}
  ): Promise<JobSummary | JobFull> {
    requireJobId(jobId);
    const params: Record<string, string> = {};
    if (options.view) params.view = options.view;
    const exclude = Array.isArray(options.exclude)
      ? options.exclude
      : (options.exclude || "").split(",");
    const excluded = exclude.map((f) => f.trim()).filter((f) => f !== "");
    if (excluded.length > 0) params.exclude = excluded.join(",");

    const { data } = await this.client._http.get<
      JobSummary | FullDetailResponse
    >(`api/job/detail/${encodeURIComponent(jobId)}`, { params });
    if ("companyId" in data) {
      requireSupportedJobRecord(data);
      if (options.view === "full") return fullDetail(data);
      throw new Error(
        'This server did not return a job summary. Use jobs.get(id, { view: "full" }).'
      );
    }
    if (options.view === "full") {
      throw new Error("This server did not return a full job record.");
    }
    requireJobSummary(data);
    return data;
  }

  /**
   * Lists jobs, one page at a time.
   *
   * @async
   * @param {ListJobsOptions} [options] - Paging, sorting and filters.
   * @returns {Promise<JobPage<JobSummary | JobFull>>} - The page envelope; `hasMore` tells whether to ask for the next page.
   * @throws {HTTPError} Will throw an error if the HTTP request fails.
   */
  async getAll(
    options?: ListJobsOptions & { view?: "summary" }
  ): Promise<JobPage<JobSummary>>;
  async getAll(
    options: ListJobsOptions & { view: "full" }
  ): Promise<JobPage<JobFull>>;
  async getAll(
    options?: ListJobsOptions
  ): Promise<JobPage<JobSummary | JobFull>>;
  async getAll(
    options: ListJobsOptions = {}
  ): Promise<JobPage<JobSummary | JobFull>> {
    const params: Record<string, string | number> = {};
    if (options.page !== undefined) {
      params.page = options.page;
      params.currentPage = options.page;
    }
    if (options.pageSize !== undefined) {
      params.page_size = options.pageSize;
      params.pageSize = options.pageSize;
    }
    if (options.sortDirection) params.sortDirection = options.sortDirection;
    if (options.startDate) params.startDate = formatDate(options.startDate);
    if (options.endDate) params.endDate = formatDate(options.endDate);
    if (options.correlationId) params.correlation_id = options.correlationId;
    if (options.channel) params.channel = options.channel;
    if (options.view) params.view = options.view;

    const { data } = await this.client._http.get<
      JobPage<JobSummary | JobFull> | { result: JobSummary[]; total?: number }
    >("api/job/all", { params });
    if ("items" in data) return data;

    if (options.view === "full") {
      throw new Error(
        'This server only lists job summaries. Use jobs.getAll(), then jobs.get(id, { view: "full" }) for individual jobs.'
      );
    }
    const page = options.page ?? 1;
    const pageSize = options.pageSize ?? 10;
    const items = data.result;
    items.forEach(requireJobSummary);
    if (
      data.total == null &&
      (items.length >= pageSize || (page > 1 && items.length === 0))
    ) {
      throw new Error("The server returned a job page without a usable total.");
    }
    const total = data.total ?? (page - 1) * pageSize + items.length;
    return { items, page, pageSize, total, hasMore: page * pageSize < total };
  }

  /**
   * Cancels a job.
   *
   * @param {string} jobId - The job to cancel.
   * @returns {Promise<CancelJobResult>}
   * @throws {Error} If `jobId` is blank.
   * @throws {HTTPError} Will throw an error if the HTTP request fails.
   */
  async cancel(jobId: string): Promise<CancelJobResult> {
    requireJobId(jobId);
    const response = await this.client._http.post<CancelJobResult>(
      `api/job/cancel`,
      undefined,
      { params: { jobId } }
    );
    return response.data;
  }

  /**
   * Restarts a job. A refusal (for example missing sources) is thrown as an HTTPError.
   *
   * @param {string} jobId - The job to restart.
   * @param {RestartJobOptions} [options] - `redownloadRemoteFiles` (default false).
   * @returns {Promise<RestartJobResult>}
   * @throws {Error} If `jobId` is blank.
   * @throws {HTTPError} Will throw an error if the HTTP request fails or Alfred refuses.
   */
  async restart(
    jobId: string,
    options: RestartJobOptions = {}
  ): Promise<RestartJobResult> {
    requireJobId(jobId);
    const response = await this.client._http.post<RestartJobResult>(
      `api/job/restart`,
      undefined,
      {
        params: {
          jobId,
          redownloadRemoteFiles: options.redownloadRemoteFiles === true,
        },
      }
    );
    return response.data;
  }

  /**
   * Checks whether the remote sources of a job can still be downloaded.
   *
   * @param {string} jobId - The job to check.
   * @returns {Promise<CheckJobSourcesResult>}
   * @throws {Error} If `jobId` is blank.
   * @throws {HTTPError} Will throw an error if the HTTP request fails (404 for an unknown job).
   */
  async checkSources(jobId: string): Promise<CheckJobSourcesResult> {
    requireJobId(jobId);
    const response = await this.client._http.post<CheckJobSourcesResult>(
      `api/job/check-sources`,
      undefined,
      { params: { jobId } }
    );
    return response.data;
  }
}

export default Jobs;
