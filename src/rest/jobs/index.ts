import { AlfredClient } from "..";
import { JobExcludableField, JobFullPriority, JobView } from "../../enums/job";
import {
  BulkFileOperation,
  BulkFileOperationResult,
  CancelJobResult,
  Choice,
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
import { requireId, pathId } from "../../utils/ids";
import { aliasesFor, toWireNames } from "../../utils/wire-names";

/**
 * Version 1 spelled these options in camelCase. `container`, `file_name` and
 * `file_names` are no longer in the type (the API reads them only for remote
 * sources, which a session job cannot have) but are still forwarded, as
 * version 1 forwarded them.
 */
const createAliases = aliasesFor([
  "session_id",
  "propagate_metadata",
  "parent_file_prefix",
  "page_rotation",
  "correlation_id",
  "container",
  "file_name",
  "file_names",
]);

const listAliases = aliasesFor([
  "page_size",
  "sort_direction",
  "start_date",
  "end_date",
  "correlation_id",
]);

const restartAliases = aliasesFor(["redownload_remote_files"]);

/**
 * The API reads the `exclude` tokens `files`, `metadata`, `fileUrls` and
 * `errorMessages`, in any case. The answer calls two of them `file_urls` and
 * `error_messages`; those are translated, everything else is sent as given.
 */
const excludeTokens: Readonly<Record<string, string>> = {
  [JobExcludableField.FileUrls]: "fileUrls",
  [JobExcludableField.ErrorMessages]: "errorMessages",
};

const formatDate = (value: string | Date): string =>
  value instanceof Date ? value.toISOString().slice(0, 10) : value;

/** The full view as an older server may send it: priority as a number. */
type FullDetailResponse = Omit<JobFull, "priority"> & {
  priority: string | number;
};

const fullPriorityNames = [
  JobFullPriority.Low,
  JobFullPriority.Normal,
  JobFullPriority.High,
  JobFullPriority.Urgent,
] as const;

const fullDetail = (data: FullDetailResponse): JobFull => {
  if (
    typeof data.total_file_count !== "number" ||
    typeof data.redownload_restart_count !== "number"
  ) {
    throw new Error(
      "This server did not return a supported full job record (Alfred 1.127.0 or later)."
    );
  }
  const priority =
    typeof data.priority === "number"
      ? fullPriorityNames[data.priority]
      : data.priority;
  if (typeof priority !== "string") {
    throw new Error("This server returned an unrecognized job priority.");
  }
  return { ...data, priority } as JobFull;
};

const requireJobSummary = (job: JobSummary): void => {
  if (
    typeof job.failed_files_count !== "number" ||
    typeof job.priority !== "string"
  ) {
    throw new Error("This server did not return a supported job summary.");
  }
};

/** The page of Alfred before 1.130.0. */
interface LegacyJobPage {
  result: JobSummary[];
  total?: number;
}

/** Jobs: what Alfred does with the files of a session, from creation to the last file. */
export class Jobs {
  constructor(private client: AlfredClient) {}

  /**
   * Turns the files of a session into a job.
   *
   * Version 1 option names in camelCase (`sessionId`) are still accepted, with
   * a deprecation warning. `metadata` is sent exactly as given.
   *
   * @param createJob - The job to create. `session_id` is required.
   * @returns The id of the new job and the correlation id sent with it.
   * @throws {BadRequestError} When Alfred refuses the request: no session id, a session that does not exist, belongs to another workspace, was already used or expired, `merge` together with `decompose`, metadata that does not fit the files, a `correlation_id` that is not a string or is longer than 512 characters, or a refused `password`.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async create(createJob: CreateJob): Promise<CreateJobResult> {
    const body = toWireNames(createJob, createAliases, "jobs.create");
    const response = await this.client._http.post<CreateJobResult>(
      `api/job/create`,
      body
    );
    return response.data;
  }

  /**
   * Reads a job: its summary, or with `view: JobView.Full` its complete record.
   *
   * @param jobId - Id of the job.
   * @param options - `view` and, for the full view, `exclude`.
   * @returns The summary by default or with `view: JobView.Summary`; the full record with `view: JobView.Full`.
   * @throws {Error} When `jobId` is blank, `.` or `..`, or when the server answers with a record of the other view or of an unsupported older version.
   * @throws {PermissionError} When `view: JobView.Full` is asked by a caller without the Account Admin role (an API key has it).
   * @throws {NotFoundError} When the job does not exist or belongs to another workspace.
   * @throws {BadRequestError} When `view` is not `summary` or `full`.
   */
  async get(
    jobId: string,
    options?: GetJobOptions & { view?: Choice<JobView.Summary> }
  ): Promise<JobSummary>;
  async get(
    jobId: string,
    options: GetJobOptions & { view: Choice<JobView.Full> }
  ): Promise<JobFull>;
  async get(
    jobId: string,
    options?: GetJobOptions
  ): Promise<JobSummary | JobFull>;
  async get(
    jobId: string,
    options: GetJobOptions = {}
  ): Promise<JobSummary | JobFull> {
    const path = pathId(jobId, "jobId");
    const params: Record<string, string> = {};
    if (options.view) params.view = options.view;
    const exclude = Array.isArray(options.exclude)
      ? options.exclude
      : (options.exclude || "").split(",");
    const excluded = exclude
      .map((f) => f.trim())
      .filter((f) => f !== "")
      .map((f) => excludeTokens[f.toLowerCase()] ?? f);
    // Sent with either view: the API ignores it for a summary.
    if (excluded.length > 0) params.exclude = excluded.join(",");

    const { data } = await this.client._http.get<
      JobSummary | FullDetailResponse
    >(`api/job/detail/${path}`, { params });
    // Only the full view has `company_id`.
    if ("company_id" in data) {
      if (options.view === JobView.Full) return fullDetail(data);
      throw new Error(
        "This server did not return a job summary. Use jobs.get(id, { view: JobView.Full })."
      );
    }
    if (options.view === JobView.Full) {
      throw new Error("This server did not return a full job record.");
    }
    requireJobSummary(data);
    return data;
  }

  /**
   * Lists jobs, one page at a time.
   *
   * Version 1 option names in camelCase (`pageSize`) are still accepted, with
   * a deprecation warning.
   *
   * @param options - Paging, sorting and filters.
   * @returns The page envelope; `has_more` tells whether to ask for the next page.
   * @throws {BadRequestError} When the paging, sort or date rules are broken (page below 1, page size outside 10 to 100, an end date without a start date, a date in the future, a start after the end), when `correlation_id` is longer than 512 characters, or when `view` is unknown.
   * @throws {PermissionError} When `view: JobView.Full` is asked by a caller without the Account Admin role (an API key has it).
   * @throws {Error} When `view: JobView.Full` is asked of a server older than Alfred 1.130.0, or an older server sends a list the SDK cannot read.
   */
  async getAll(
    options?: ListJobsOptions & { view?: Choice<JobView.Summary> }
  ): Promise<JobPage<JobSummary>>;
  async getAll(
    options: ListJobsOptions & { view: Choice<JobView.Full> }
  ): Promise<JobPage<JobFull>>;
  async getAll(
    options?: ListJobsOptions
  ): Promise<JobPage<JobSummary | JobFull>>;
  async getAll(
    options: ListJobsOptions = {}
  ): Promise<JobPage<JobSummary | JobFull>> {
    const wire = toWireNames(
      options,
      listAliases,
      "jobs.getAll"
    ) as ListJobsOptions;
    const params: Record<string, string | number> = {};
    // The API binds `page` and `page_size` (they win) and, from before
    // Alfred 1.130.0, `currentPage` and `pageSize`. Both spellings are sent so
    // that an older server pages correctly too.
    if (wire.page !== undefined) {
      params.page = wire.page;
      params.currentPage = wire.page;
    }
    if (wire.page_size !== undefined) {
      params.page_size = wire.page_size;
      params.pageSize = wire.page_size;
    }
    // The API binds these under their camelCase C# names.
    if (wire.sort_direction) params.sortDirection = wire.sort_direction;
    if (wire.start_date) params.startDate = formatDate(wire.start_date);
    if (wire.end_date) params.endDate = formatDate(wire.end_date);
    if (wire.correlation_id) params.correlation_id = wire.correlation_id;
    if (wire.channel) params.channel = wire.channel;
    if (wire.view) params.view = wire.view;

    const { data } = await this.client._http.get<
      JobPage<JobSummary | JobFull> | LegacyJobPage
    >("api/job/all", { params });
    if ("items" in data) return data;

    // Before Alfred 1.130.0 a page was `{ result, total, is_empty }`.
    if (wire.view === JobView.Full) {
      throw new Error(
        "This server only lists job summaries. Use jobs.getAll(), then jobs.get(id, { view: JobView.Full }) for individual jobs."
      );
    }
    const page = wire.page ?? 1;
    const pageSize = wire.page_size ?? 10;
    const items = data.result;
    items.forEach(requireJobSummary);
    if (
      data.total == null &&
      (items.length >= pageSize || (page > 1 && items.length === 0))
    ) {
      throw new Error("The server returned a job page without a usable total.");
    }
    const total = data.total ?? (page - 1) * pageSize + items.length;
    return {
      items,
      page,
      page_size: pageSize,
      total,
      has_more: page * pageSize < total,
    };
  }

  /**
   * Cancels a job.
   *
   * @param jobId - Id of the job to cancel.
   * @returns `canceled: false` when Alfred did not cancel the job.
   * @throws {Error} When `jobId` is blank, `.` or `..`.
   * @throws {PermissionError} When the caller may not cancel the job.
   * @throws {NotFoundError} When the job is not available to the caller.
   */
  async cancel(jobId: string): Promise<CancelJobResult> {
    const response = await this.client._http.post<CancelJobResult>(
      `api/job/cancel`,
      undefined,
      { params: { jobId: requireId(jobId, "jobId") } }
    );
    return response.data;
  }

  /**
   * Restarts a job.
   *
   * Version 1's `redownloadRemoteFiles` is still accepted, with a deprecation
   * warning.
   *
   * @param jobId - Id of the job to restart.
   * @param options - `redownload_remote_files` (default false).
   * @returns `restarted: false` when the job cannot be rerun.
   * @throws {Error} When `jobId` is blank, `.` or `..`.
   * @throws {ConflictError} When a download of the remote files finds the sources gone (`reason` is `sources-missing`; the missing URLs are in `error.data.missing_sources`).
   * @throws {BadRequestError} When the job cannot run on its pipeline (`reason` is `csv-requires-ingestor`, `office-requires-ingestor`, `image-requires-ingestor`, `csv-merge-not-allowed` or `password-requires-ingestor`).
   * @throws {PermissionError} When the caller may not restart the job.
   * @throws {NotFoundError} When the job is not available to the caller.
   */
  async restart(
    jobId: string,
    options: RestartJobOptions = {}
  ): Promise<RestartJobResult> {
    const wire = toWireNames(
      options,
      restartAliases,
      "jobs.restart"
    ) as RestartJobOptions;
    const response = await this.client._http.post<RestartJobResult>(
      `api/job/restart`,
      undefined,
      {
        params: {
          jobId: requireId(jobId, "jobId"),
          // The API binds this under its camelCase C# name.
          redownloadRemoteFiles: wire.redownload_remote_files === true,
        },
      }
    );
    return response.data;
  }

  /**
   * Checks whether the remote sources of a job can still be downloaded.
   *
   * @param jobId - Id of the job to check.
   * @returns Whether all sources answer and the URLs that do not.
   * @throws {Error} When `jobId` is blank, `.` or `..`.
   * @throws {NotFoundError} When the job does not exist or belongs to another workspace.
   */
  async checkSources(jobId: string): Promise<CheckJobSourcesResult> {
    const response = await this.client._http.post<CheckJobSourcesResult>(
      `api/job/check-sources`,
      undefined,
      { params: { jobId: requireId(jobId, "jobId") } }
    );
    return response.data;
  }

  /**
   * Runs extraction again (`reextract`) or the whole pipeline again
   * (`reprocess`) on chosen files of a job.
   *
   * Answers 200 with one result per file when the work is queued within the
   * request, and 202 when the workspace runs bulk operations in the
   * background (the answer then has `operation_id`).
   *
   * @param jobId - Id of the job the files belong to.
   * @param operation - The operation, the file ids and whether to hold the results for review.
   * @returns The per-file results (`results`), plus `operation_id` and `accepted` in the background case. An empty `file_ids` does nothing and answers an empty `results`.
   * @throws {Error} When `jobId` is blank, `.` or `..`.
   * @throws {BadRequestError} When `op` is neither `reextract` nor `reprocess`.
   * @throws {ConflictError} When another operation is running on the job; nothing was started (`error.data.operation_id` names it).
   * @throws {PermissionError} When the caller may not run the operation. Alfred checks the permission `file.reextract` for `reextract` and `file.reprocess` for `reprocess`; the permission rules of an API key admit the first and not the second.
   * @throws {NotFoundError} When the job is not available to the caller.
   */
  async bulkFileOperation(
    jobId: string,
    operation: BulkFileOperation
  ): Promise<BulkFileOperationResult> {
    const response = await this.client._http.post<BulkFileOperationResult>(
      `api/job/bulk-file-operation`,
      operation,
      { params: { jobId: requireId(jobId, "jobId") } }
    );
    return response.data;
  }
}

export default Jobs;
