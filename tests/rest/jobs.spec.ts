import Jobs from "../../src/rest/jobs";
import { mockRequest } from "../mock-utils";
import { AlfredClient, Configuration } from "../../src";
import { resetDeprecationWarnings } from "../../src/utils/wire-names";
import type {
  BulkFileOperationAccepted,
  BulkFileOperationDone,
  CreateJob,
  GetJobOptions,
  JobFull,
  JobSummary,
  ListJobsOptions,
  RestartJobOptions,
} from "../../src";

const config = Configuration.v1("staging");
const auth = { apiKey: "AXXXXXXXX" };
const JOB_ID = "3fa85f64-5717-4562-b3fc-2c963f66afa6";

const summaryData = () => ({
  id: JOB_ID,
  correlation_id: "",
  stage: "completed",
  channel: "api",
  priority: "normal",
  user_name: "user@example.com",
  file_sources_count: 1,
  file_count: 1,
  finished_files: 1,
  has_failed_files: false,
  failed_files_count: 0,
  has_confirmation_required_files: false,
  confirmation_required_files_count: 0,
  retries: 0,
  exceeded_retries: false,
  merge: false,
  decompose: false,
  propagate_metadata: false,
  creation_date: "2026-11-26T16:34:41.94Z",
  update_date: "2026-11-26T16:35:41.94Z",
});

const fullData = () => ({
  id: JOB_ID,
  cancellation_reason: "",
  last_canceled_by: "",
  company_id: "c1",
  user_name: "user@example.com",
  channel: "api",
  correlation_id: "order-42",
  source: "",
  container: "",
  remote_file_name: "",
  merge: false,
  decompose: false,
  propagate_metadata: false,
  parent_file_prefix: "",
  metadata: '{\r\n  "source": "x"\r\n}',
  file_count: 1,
  total_file_count: 1,
  file_sources_count: 1,
  metadata_objects_count: 1,
  finished_files: 1,
  files: [
    {
      id: "f1",
      creation_date: "2026-11-26T16:34:41.94Z",
      update_date: "2026-11-26T16:34:41.94Z",
      file_name: "a.pdf",
      content_type: "application/pdf",
      tag_name: "INVOICE",
      is_parent: false,
      is_children: false,
      group_role: "standalone",
      is_processing_unit: true,
      is_result_ready: true,
      status: "finished",
      is_reextracting: false,
    },
  ],
  retries: 0,
  cancel_count: 0,
  restart_count: 0,
  cached_restart_count: 0,
  redownload_restart_count: 0,
  restarted_by: "",
  exceeded_retries: false,
  file_urls: [],
  error_messages: [],
  stage: "completed",
  priority: "Normal",
  has_failed_files: false,
  has_broken_input_sources: false,
  creation_date: "2026-11-26T16:34:41.94Z",
  update_date: "2026-11-26T16:35:41.94Z",
});

describe("rest: jobs", () => {
  const setup = () => {
    const client = new AlfredClient(config, auth);
    return { client, jobs: new Jobs(client) };
  };

  let warn: jest.SpyInstance;
  beforeEach(() => {
    resetDeprecationWarnings();
    warn = jest.spyOn(process, "emitWarning").mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  const weirdIds = ["a/b", "a?b=1", "a#b", "a b"];

  describe("get", () => {
    it("returns the summary as received and sends no view by default", async () => {
      const { client, jobs } = setup();
      const answer = summaryData();
      client._http.get = mockRequest(client, { data: answer });

      const resp = await jobs.get(JOB_ID);

      expect(resp).toBe(answer);
      expect(resp.file_sources_count).toBe(1);
      expect(resp.has_confirmation_required_files).toBe(false);
      expect(resp.start_date).toBeUndefined();
      expect(client._http.get).toHaveBeenCalledWith(
        `api/job/detail/${JOB_ID}`,
        { params: {} }
      );
    });

    it("types a summary request as a summary, with or without view", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: summaryData() });

      // The annotations are the check: they compile only while these calls
      // are typed as a summary and not as "summary or full".
      const explicit: JobSummary = await jobs.get(JOB_ID, { view: "summary" });
      const noView: JobSummary = await jobs.get(JOB_ID, {});

      expect(explicit.failed_files_count).toBe(0);
      expect(noView.failed_files_count).toBe(0);
      expect(client._http.get).toHaveBeenNthCalledWith(
        1,
        `api/job/detail/${JOB_ID}`,
        { params: { view: "summary" } }
      );
      expect(client._http.get).toHaveBeenNthCalledWith(
        2,
        `api/job/detail/${JOB_ID}`,
        { params: {} }
      );
    });

    it("types a request whose view is only known at run time as either shape", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: fullData() });
      const options: GetJobOptions = { view: "full" };

      const resp = await jobs.get(JOB_ID, options);

      // @ts-expect-error the full record has no failed_files_count, so reading it must need a check first
      expect(resp.failed_files_count).toBeUndefined();
      expect("files" in resp).toBe(true);
    });

    it("types a full request as the full record", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: fullData() });

      const resp: JobFull = await jobs.get(JOB_ID, { view: "full" });

      expect(resp.company_id).toBe("c1");
    });

    it("sends view=full and returns the full record as received", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: fullData() });

      const resp = await jobs.get(JOB_ID, { view: "full" });

      expect(resp.correlation_id).toBe("order-42");
      // The metadata stays the JSON text the API sends.
      expect(resp.metadata).toBe('{\r\n  "source": "x"\r\n}');
      expect(resp.priority).toBe("Normal");
      expect(resp.files?.[0].is_processing_unit).toBe(true);
      expect(resp.files?.[0].group_role).toBe("standalone");
      expect(resp.files?.[0].tag_name).toBe("INVOICE");
      expect(client._http.get).toHaveBeenCalledWith(
        `api/job/detail/${JOB_ID}`,
        { params: { view: "full" } }
      );
    });

    it("reads files that have no tag name yet as an empty string", async () => {
      const { client, jobs } = setup();
      const { files, ...job } = fullData();
      client._http.get = mockRequest(client, {
        data: {
          ...job,
          stage: "in_progress",
          files: [
            {
              ...files[0],
              tag_name: "",
              status: "classifying",
              is_result_ready: false,
            },
          ],
        },
      });

      const detail = await jobs.get(JOB_ID, { view: "full" });

      expect(detail.files?.[0].status).toBe("classifying");
      expect(detail.files?.[0].tag_name).toBe("");
    });

    it("does not return a full detail as a summary when the server ignores view", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: fullData() });

      await expect(jobs.get(JOB_ID)).rejects.toThrow(/view: JobView\.Full/);
      await expect(jobs.get(JOB_ID, { view: "summary" })).rejects.toThrow(
        /view: JobView\.Full/
      );
    });

    it.each([
      [0, "Low"],
      [1, "Normal"],
      [2, "High"],
      [3, "Urgent"],
      ["Expedited", "Expedited"],
    ])(
      "returns priority %s as the string %s on a full record",
      async (priority, name) => {
        const { client, jobs } = setup();
        client._http.get = mockRequest(client, {
          data: { ...fullData(), priority },
        });
        const detail = await jobs.get(JOB_ID, { view: "full" });
        expect(detail.priority).toBe(name);
      }
    );

    it("does not invent a name for an unknown numeric priority", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, {
        data: { ...fullData(), priority: 4 },
      });
      await expect(jobs.get(JOB_ID, { view: "full" })).rejects.toThrow(
        /priority/
      );
    });

    it("rejects the original detail schema rather than inventing missing fields", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, {
        data: {
          id: JOB_ID,
          company_id: "c1",
          has_job_request_info: true,
          priority: 2,
          metadata: {},
        },
      });
      await expect(jobs.get(JOB_ID, { view: "full" })).rejects.toThrow(
        /1\.127\.0/
      );
    });

    it("does not expose a summary as full", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: summaryData() });
      await expect(jobs.get(JOB_ID, { view: "full" })).rejects.toThrow(
        "This server did not return a full job record."
      );
    });

    it("rejects a detail without restart counters", async () => {
      const { client, jobs } = setup();
      const { redownload_restart_count, ...older } = fullData();
      client._http.get = mockRequest(client, { data: older });
      await expect(jobs.get(JOB_ID, { view: "full" })).rejects.toThrow(
        /supported full job record/
      );
    });

    it("rejects a detail without a total file count", async () => {
      const { client, jobs } = setup();
      const { total_file_count, ...older } = fullData();
      client._http.get = mockRequest(client, { data: older });
      await expect(jobs.get(JOB_ID, { view: "full" })).rejects.toThrow(
        /supported full job record/
      );
    });

    it.each([{ failed_files_count: undefined }, { priority: 2 }])(
      "rejects a summary an older server shaped differently",
      async (fields) => {
        const { client, jobs } = setup();
        client._http.get = mockRequest(client, {
          data: { ...summaryData(), ...fields },
        });
        await expect(jobs.get(JOB_ID)).rejects.toThrow(
          "This server did not return a supported job summary."
        );
      }
    );

    it("joins exclude given as an array", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: fullData() });

      await jobs.get(JOB_ID, { view: "full", exclude: ["files", "metadata"] });

      expect(client._http.get).toHaveBeenCalledWith(
        `api/job/detail/${JOB_ID}`,
        { params: { view: "full", exclude: "files,metadata" } }
      );
    });

    it("sends the names of the answer's fields as the tokens the API reads", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: fullData() });

      await jobs.get(JOB_ID, {
        view: "full",
        exclude: ["file_urls", "error_messages"],
      });

      expect(client._http.get).toHaveBeenCalledWith(
        `api/job/detail/${JOB_ID}`,
        { params: { view: "full", exclude: "fileUrls,errorMessages" } }
      );
    });

    it("translates in any case and passes other tokens through", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: fullData() });

      await jobs.get(JOB_ID, {
        view: "full",
        exclude: " File_URLS , ,fileUrls,errorMessages,Unknown,",
      });

      expect(client._http.get).toHaveBeenCalledWith(
        `api/job/detail/${JOB_ID}`,
        {
          params: {
            view: "full",
            exclude: "fileUrls,fileUrls,errorMessages,Unknown",
          },
        }
      );
    });

    it("sends no exclude for an empty list or string", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: fullData() });

      await jobs.get(JOB_ID, { view: "full", exclude: [] });
      await jobs.get(JOB_ID, { view: "full", exclude: "" });

      expect(client._http.get).toHaveBeenNthCalledWith(
        1,
        `api/job/detail/${JOB_ID}`,
        { params: { view: "full" } }
      );
      expect(client._http.get).toHaveBeenNthCalledWith(
        2,
        `api/job/detail/${JOB_ID}`,
        { params: { view: "full" } }
      );
    });

    it("reads a full record whose collections were excluded", async () => {
      const { client, jobs } = setup();
      const { files, file_urls, error_messages, ...data } = fullData();
      client._http.get = mockRequest(client, {
        data: { ...data, metadata: "" },
      });

      const detail = await jobs.get(JOB_ID, {
        view: "full",
        exclude: ["files", "metadata", "file_urls", "error_messages"],
      });

      expect(detail.metadata).toBe("");
      expect(detail.files).toBeUndefined();
      expect(detail.file_urls).toBeUndefined();
    });

    it.each(weirdIds)("URL-encodes the id %p", async (id) => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: summaryData() });

      await jobs.get(id);

      expect((client._http.get as jest.Mock).mock.calls[0][0]).toBe(
        `api/job/detail/${encodeURIComponent(id)}`
      );
    });
  });

  describe("getAll", () => {
    const envelope = (items: unknown[] = [summaryData()]) => ({
      items,
      page: 2,
      page_size: 25,
      total: 60,
      has_more: true,
    });

    it("returns the page envelope as received and sends both spellings of paging", async () => {
      const { client, jobs } = setup();
      const answer = envelope();
      client._http.get = mockRequest(client, { data: answer });

      const page = await jobs.getAll({ page: 2, page_size: 25 });

      expect(page).toBe(answer);
      expect(page.has_more).toBe(true);
      expect(client._http.get).toHaveBeenCalledWith("api/job/all", {
        params: { page: 2, currentPage: 2, page_size: 25, pageSize: 25 },
      });
    });

    it("sends no parameters when called without options", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: envelope([]) });

      await jobs.getAll();

      expect(client._http.get).toHaveBeenCalledWith("api/job/all", {
        params: {},
      });
    });

    it("sends only the page, or only the page size, when only one is given", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: envelope() });

      await jobs.getAll({ page: 3 });
      await jobs.getAll({ page_size: 50 });

      expect(client._http.get).toHaveBeenNthCalledWith(1, "api/job/all", {
        params: { page: 3, currentPage: 3 },
      });
      expect(client._http.get).toHaveBeenNthCalledWith(2, "api/job/all", {
        params: { page_size: 50, pageSize: 50 },
      });
    });

    it("sends each filter under the name the API binds", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: envelope() });
      const cases: [ListJobsOptions, Record<string, unknown>][] = [
        [{ sort_direction: "ASC" }, { sortDirection: "ASC" }],
        [{ start_date: "2026-11-01" }, { startDate: "2026-11-01" }],
        [{ end_date: "2026-11-30" }, { endDate: "2026-11-30" }],
        [{ correlation_id: "erp:1" }, { correlation_id: "erp:1" }],
        [{ channel: "api" }, { channel: "api" }],
        [{ view: "summary" }, { view: "summary" }],
      ];

      for (const [options] of cases) await jobs.getAll(options);

      cases.forEach(([, params], n) =>
        expect(client._http.get).toHaveBeenNthCalledWith(n + 1, "api/job/all", {
          params,
        })
      );
    });

    it("combines every option", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: envelope() });

      await jobs.getAll({
        page: 1,
        page_size: 10,
        sort_direction: "DESC",
        start_date: "2026-11-01",
        end_date: "2026-11-30",
        correlation_id: "erp:1",
        channel: "api",
        view: "full",
      });

      expect(client._http.get).toHaveBeenCalledWith("api/job/all", {
        params: {
          page: 1,
          currentPage: 1,
          page_size: 10,
          pageSize: 10,
          sortDirection: "DESC",
          startDate: "2026-11-01",
          endDate: "2026-11-30",
          correlation_id: "erp:1",
          channel: "api",
          view: "full",
        },
      });
    });

    it("formats a Date as its UTC calendar date", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: envelope() });

      await jobs.getAll({
        start_date: new Date("2026-11-01T23:30:00Z"),
        end_date: new Date("2026-11-30T00:10:00Z"),
      });

      expect(client._http.get).toHaveBeenCalledWith("api/job/all", {
        params: { startDate: "2026-11-01", endDate: "2026-11-30" },
      });
    });

    it("still accepts the version 1 camelCase options, with one warning each", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, { data: envelope() });
      const v1 = {
        page: 2,
        pageSize: 25,
        sortDirection: "ASC",
        startDate: "2026-11-01",
        endDate: "2026-11-30",
        correlationId: "erp:1",
        channel: "api",
      } as unknown as ListJobsOptions;

      await jobs.getAll(v1);
      await jobs.getAll(v1);

      expect(client._http.get).toHaveBeenCalledWith("api/job/all", {
        params: {
          page: 2,
          currentPage: 2,
          page_size: 25,
          pageSize: 25,
          sortDirection: "ASC",
          startDate: "2026-11-01",
          endDate: "2026-11-30",
          correlation_id: "erp:1",
          channel: "api",
        },
      });
      const messages = warn.mock.calls.map((call) => call[0]);
      expect(messages).toHaveLength(5);
      expect(messages).toContain(
        'jobs.getAll: the option "pageSize" is deprecated and will stop working in version 3. Use "page_size".'
      );
    });

    it("converts the old { result, total, is_empty } shape", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, {
        data: { result: [summaryData()], total: 25, is_empty: false },
      });

      const resp = await jobs.getAll({ page: 2, page_size: 10 });

      expect(resp).toEqual({
        items: [expect.objectContaining({ id: JOB_ID })],
        page: 2,
        page_size: 10,
        total: 25,
        has_more: true,
      });
    });

    it("does not return legacy list items as full jobs", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, {
        data: { result: [summaryData()], total: 1, is_empty: false },
      });

      await expect(jobs.getAll({ view: "full" })).rejects.toThrow(/getAll\(\)/);
      expect(client._http.get).toHaveBeenCalledTimes(1);
    });

    it.each([{ failed_files_count: undefined }, { priority: 2 }])(
      "does not expose an incompatible legacy summary as a typed list item",
      async (fields) => {
        const { client, jobs } = setup();
        client._http.get = mockRequest(client, {
          data: { result: [{ ...summaryData(), ...fields }], total: 1 },
        });
        await expect(jobs.getAll()).rejects.toThrow(/supported job summary/);
      }
    );

    it("returns full items as received when the server supports full list views", async () => {
      const { client, jobs } = setup();
      const { files, file_urls, error_messages, ...listItem } = fullData();
      client._http.get = mockRequest(client, {
        data: {
          items: [listItem],
          page: 1,
          page_size: 10,
          total: 1,
          has_more: false,
        },
      });

      const page = await jobs.getAll({ view: "full" });

      expect(page.items[0].company_id).toBe("c1");
      expect(page.items[0].files).toBeUndefined();
      expect(page.items[0].last_canceled_by).toBe("");
      expect(page.items[0].metadata).toBe(listItem.metadata);
    });

    it("uses defaults 1 and 10 when converting the old shape", async () => {
      const { client, jobs } = setup();
      client._http.get = mockRequest(client, {
        data: { result: [], total: 0, is_empty: true },
      });

      const resp = await jobs.getAll();

      expect(resp).toEqual({
        items: [],
        page: 1,
        page_size: 10,
        total: 0,
        has_more: false,
      });
    });

    it.each([1, 2])(
      "counts earlier pages when a short legacy page %i has no total",
      async (page) => {
        const { client, jobs } = setup();
        client._http.get = mockRequest(client, {
          data: { result: [summaryData(), summaryData()] },
        });

        const resp = await jobs.getAll({ page, page_size: 10 });

        expect(resp.items).toHaveLength(2);
        expect(resp.total).toBe((page - 1) * 10 + 2);
        expect(resp.has_more).toBe(false);
      }
    );

    it.each([
      [1, 10],
      [3, 0],
    ])(
      "rejects an indeterminate legacy total on page %i with %i items",
      async (page, count) => {
        const { client, jobs } = setup();
        client._http.get = mockRequest(client, {
          data: { result: Array.from({ length: count }, summaryData) },
        });
        await expect(jobs.getAll({ page, page_size: 10 })).rejects.toThrow(
          /total/
        );
      }
    );
  });

  describe("cancel, restart and checkSources", () => {
    it("cancels a job", async () => {
      const { client, jobs } = setup();
      client._http.post = mockRequest(client, { data: { canceled: true } });

      const resp = await jobs.cancel(JOB_ID);

      expect(resp).toEqual({ canceled: true });
      expect(client._http.post).toHaveBeenCalledWith(
        "api/job/cancel",
        undefined,
        { params: { jobId: JOB_ID } }
      );
    });

    it("restarts a job without redownloading by default", async () => {
      const { client, jobs } = setup();
      client._http.post = mockRequest(client, { data: { restarted: true } });

      const resp = await jobs.restart(JOB_ID);

      expect(resp).toEqual({ restarted: true });
      expect(client._http.post).toHaveBeenCalledWith(
        "api/job/restart",
        undefined,
        { params: { jobId: JOB_ID, redownloadRemoteFiles: false } }
      );
    });

    it("restarts a job redownloading remote files", async () => {
      const { client, jobs } = setup();
      client._http.post = mockRequest(client, { data: { restarted: true } });

      await jobs.restart(JOB_ID, { redownload_remote_files: true });

      expect(client._http.post).toHaveBeenCalledWith(
        "api/job/restart",
        undefined,
        { params: { jobId: JOB_ID, redownloadRemoteFiles: true } }
      );
    });

    it("still accepts the version 1 redownloadRemoteFiles, with a warning", async () => {
      const { client, jobs } = setup();
      client._http.post = mockRequest(client, { data: { restarted: true } });

      await jobs.restart(JOB_ID, {
        redownloadRemoteFiles: true,
      } as unknown as RestartJobOptions);

      expect(client._http.post).toHaveBeenCalledWith(
        "api/job/restart",
        undefined,
        { params: { jobId: JOB_ID, redownloadRemoteFiles: true } }
      );
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain(
        'jobs.restart: the option "redownloadRemoteFiles" is deprecated'
      );
    });

    it("checks the sources of a job", async () => {
      const { client, jobs } = setup();
      client._http.post = mockRequest(client, {
        data: { available: false, unavailable_urls: ["https://x/a.pdf"] },
      });

      const resp = await jobs.checkSources(JOB_ID);

      expect(resp.unavailable_urls).toEqual(["https://x/a.pdf"]);
      expect(client._http.post).toHaveBeenCalledWith(
        "api/job/check-sources",
        undefined,
        { params: { jobId: JOB_ID } }
      );
    });
  });

  describe("bulkFileOperation", () => {
    it("re-extracts files and returns the per-file results (200)", async () => {
      const { client, jobs } = setup();
      const answer = {
        results: [
          { id: "f1", outcome: "done", reason: "" },
          {
            id: "f2",
            outcome: "skipped",
            reason: "File does not belong to this job.",
          },
        ],
      };
      client._http.post = mockRequest(client, { data: answer });

      const resp = await jobs.bulkFileOperation(JOB_ID, {
        op: "reextract",
        file_ids: ["f1", "f2"],
        request_review: true,
      });

      expect(resp).toBe(answer);
      expect("operation_id" in resp).toBe(false);
      const done = resp as BulkFileOperationDone;
      expect(done.results[1].outcome).toBe("skipped");
      expect(client._http.post).toHaveBeenCalledWith(
        "api/job/bulk-file-operation",
        { op: "reextract", file_ids: ["f1", "f2"], request_review: true },
        { params: { jobId: JOB_ID } }
      );
    });

    it("returns the background shape (202) as received", async () => {
      const { client, jobs } = setup();
      client._http.post = mockRequest(client, {
        data: { operation_id: "op1", accepted: 2, results: [] },
      });

      const resp = await jobs.bulkFileOperation(JOB_ID, {
        op: "reprocess",
        file_ids: ["f1", "f2"],
      });

      expect("operation_id" in resp).toBe(true);
      const accepted = resp as BulkFileOperationAccepted;
      expect(accepted.accepted).toBe(2);
      expect(client._http.post).toHaveBeenCalledWith(
        "api/job/bulk-file-operation",
        { op: "reprocess", file_ids: ["f1", "f2"] },
        { params: { jobId: JOB_ID } }
      );
    });

    it("sends only the operation when no files are named", async () => {
      const { client, jobs } = setup();
      client._http.post = mockRequest(client, { data: { results: [] } });

      await jobs.bulkFileOperation(JOB_ID, { op: "reextract" });

      expect(client._http.post).toHaveBeenCalledWith(
        "api/job/bulk-file-operation",
        { op: "reextract" },
        { params: { jobId: JOB_ID } }
      );
    });
  });

  describe("ids", () => {
    const calls = (jobs: Jobs, id: string) => [
      () => jobs.get(id),
      () => jobs.cancel(id),
      () => jobs.restart(id),
      () => jobs.checkSources(id),
      () => jobs.bulkFileOperation(id, { op: "reextract" }),
    ];

    it.each(["", "   "])("throws without a request for %p", async (id) => {
      const { client, jobs } = setup();
      client._http.get = jest.fn();
      client._http.post = jest.fn();

      for (const call of calls(jobs, id))
        await expect(call()).rejects.toThrow("jobId is required.");
      await expect(jobs.get(undefined as any)).rejects.toThrow(
        "jobId is required."
      );
      expect(client._http.get).not.toHaveBeenCalled();
      expect(client._http.post).not.toHaveBeenCalled();
    });

    it.each([".", ".."])(
      "throws without a request for %p, which a URL would read as path navigation",
      async (id) => {
        const { client, jobs } = setup();
        client._http.get = jest.fn();
        client._http.post = jest.fn();

        for (const call of calls(jobs, id))
          await expect(call()).rejects.toThrow("jobId is not a valid id.");
        expect(client._http.get).not.toHaveBeenCalled();
        expect(client._http.post).not.toHaveBeenCalled();
      }
    );

    it.each(weirdIds)(
      "hands %p to the HTTP client as a query value, which encodes it",
      async (id) => {
        const { client, jobs } = setup();
        client._http.post = mockRequest(client, { data: {} });

        await jobs.cancel(id);
        await jobs.restart(id);
        await jobs.checkSources(id);
        await jobs.bulkFileOperation(id, { op: "reextract" });

        for (const call of (client._http.post as jest.Mock).mock.calls) {
          expect(call[0]).not.toContain(id);
          expect(call[call.length - 1].params.jobId).toBe(id);
        }
      }
    );
  });

  describe("create", () => {
    const priorities = ["low", "normal", "high", "urgent"] as const;

    it.each(priorities)("sends the supported priority %s", async (priority) => {
      const { client, jobs } = setup();
      client._http.post = mockRequest(client, { data: { job_id: JOB_ID } });

      await jobs.create({ session_id: "s1", priority });
      expect(client._http.post).toHaveBeenCalledWith("api/job/create", {
        session_id: "s1",
        priority,
      });
    });

    it("restricts creation priorities to the four the API reads", () => {
      type Input = NonNullable<CreateJob["priority"]>;
      const onlyKnownInputs: Input extends (typeof priorities)[number]
        ? true
        : false = true;
      expect(onlyKnownInputs).toBe(true);
    });

    it("creates a job and returns the answer as received", async () => {
      const { client, jobs } = setup();
      const answer = { job_id: JOB_ID, correlation_id: "" };
      client._http.post = mockRequest(client, { data: answer });

      const resp = await jobs.create({ session_id: "s1" });

      expect(resp).toBe(answer);
      expect(client._http.post).toHaveBeenCalledWith("api/job/create", {
        session_id: "s1",
      });
    });

    it("sends every option under its API name", async () => {
      const { client, jobs } = setup();
      client._http.post = mockRequest(client, {
        data: { job_id: "j1", correlation_id: "order-42" },
      });
      const body: CreateJob = {
        session_id: "s1",
        propagate_metadata: true,
        merge: false,
        decompose: true,
        metadata: { a: 1 },
        channel: "erp",
        parent_file_prefix: "inbox",
        page_rotation: 90,
        correlation_id: "order-42",
        password: "secret",
        priority: "high",
      };

      const resp = await jobs.create(body);

      expect(resp.correlation_id).toBe("order-42");
      expect(client._http.post).toHaveBeenCalledWith("api/job/create", body);
      expect(warn).not.toHaveBeenCalled();
    });

    it("sends the keys of a caller's metadata exactly as given", async () => {
      const { client, jobs } = setup();
      client._http.post = mockRequest(client, { data: { job_id: JOB_ID } });
      const metadata = [
        {
          orderId: "42",
          vendor: { VendorCode: "A" },
          "po-no": 1,
          invoice_id: 2,
        },
      ];

      await jobs.create({ session_id: "s1", metadata });

      const sent = (client._http.post as jest.Mock).mock.calls[0][1];
      expect(sent.metadata).toBe(metadata);
      expect(Object.keys(sent.metadata[0])).toEqual([
        "orderId",
        "vendor",
        "po-no",
        "invoice_id",
      ]);
    });

    it("leaves metadata out when there is none", async () => {
      const { client, jobs } = setup();
      client._http.post = mockRequest(client, { data: { job_id: JOB_ID } });

      await jobs.create({ session_id: "s1", metadata: undefined });

      expect(
        (client._http.post as jest.Mock).mock.calls[0][1]
      ).not.toHaveProperty("metadata");
    });

    it("still accepts every version 1 camelCase spelling, with a warning each", async () => {
      const { client, jobs } = setup();
      client._http.post = mockRequest(client, { data: { job_id: JOB_ID } });
      const metadata = { orderId: "42" };
      const v1 = {
        sessionId: "s1",
        propagateMetadata: true,
        parentFilePrefix: "inbox",
        pageRotation: 90,
        correlationId: "order-42",
        container: "c",
        fileName: "a.pdf",
        fileNames: ["a.pdf", "b.pdf"],
        merge: true,
        metadata,
      } as unknown as CreateJob;

      await jobs.create(v1);

      expect(client._http.post).toHaveBeenCalledWith("api/job/create", {
        session_id: "s1",
        propagate_metadata: true,
        parent_file_prefix: "inbox",
        page_rotation: 90,
        correlation_id: "order-42",
        container: "c",
        file_name: "a.pdf",
        file_names: ["a.pdf", "b.pdf"],
        merge: true,
        metadata,
      });
      const names = warn.mock.calls.map((call) => call[0]);
      for (const alias of [
        "sessionId",
        "propagateMetadata",
        "parentFilePrefix",
        "pageRotation",
        "correlationId",
        "fileName",
        "fileNames",
      ])
        expect(names.some((m: string) => m.includes(`"${alias}"`))).toBe(true);
      expect(warn).toHaveBeenCalledTimes(7);
    });

    it("prefers the API name when both spellings are given", async () => {
      const { client, jobs } = setup();
      client._http.post = mockRequest(client, { data: { job_id: JOB_ID } });

      await jobs.create({
        session_id: "new",
        sessionId: "old",
      } as unknown as CreateJob);

      expect(client._http.post).toHaveBeenCalledWith("api/job/create", {
        session_id: "new",
      });
    });
  });
});
