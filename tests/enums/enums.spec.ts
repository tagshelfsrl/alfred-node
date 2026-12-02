import * as sdk from "../../src";
import {
  AccountStatus,
  AlfredClient,
  AlfredEvent,
  AuthenticationType,
  BulkFileOperationName,
  BulkFileOutcome,
  Classification,
  ClassificationFailureCode,
  ClassificationInputKind,
  ClassificationInputMode,
  ClassificationStatus,
  Configuration,
  DatabaseStatus,
  DataPointFieldType,
  DataPointValidationSeverity,
  DataPointValidationSeverityName,
  DataPointValidationStatus,
  Environment,
  EventType,
  FileEventClassificationStatus,
  FileExtractionType,
  FileGroupRole,
  FileInputType,
  FileStatus,
  FileStatusUpdateEvent,
  JobExcludableField,
  JobFull,
  JobFullPriority,
  JobPriority,
  JobStage,
  JobStageUpdateEvent,
  JobSummary,
  JobView,
  RemoteSourceType,
  SessionStatus,
  SortDirection,
  TagDataPointDataType,
  TagDataPointFieldType,
  TagDataPointValueSource,
  TagExpansion,
  WebhookDelivery,
  WebhookRequestType,
  isUrlVerification,
} from "../../src";
import { mockFileEvent, mockJobEvent, mockRequest } from "../mock-utils";

const auth = { apiKey: "AXXXXXXXX" };
const JOB_ID = "0f767925-b464-4ffa-b621-1a0aeacac256";

const setup = () => {
  const client = new AlfredClient(Configuration.v1(Environment.Staging), auth);
  return { client };
};

describe("enums", () => {
  describe("values are the ones Alfred sends and reads", () => {
    it.each([
      [
        "JobStage",
        JobStage,
        [
          "queued",
          "started",
          "downloading",
          "downloaded",
          "uploading",
          "uploaded",
          "in_progress",
          "completed",
          "failed",
          "invalid",
          "canceled",
          "syncing",
          "synced",
          "in_revision",
          "waiting_to_be_sent_to_third_party",
          "sent_to_third_party",
          "pre_completion",
          "draft",
          "expired",
          "canceling",
          "restarting",
        ],
      ],
      ["JobView", JobView, ["summary", "full"]],
      ["JobPriority", JobPriority, ["low", "normal", "high", "urgent"]],
      ["JobFullPriority", JobFullPriority, ["Low", "Normal", "High", "Urgent"]],
      [
        "JobExcludableField",
        JobExcludableField,
        ["files", "metadata", "file_urls", "error_messages"],
      ],
      ["SortDirection", SortDirection, ["ASC", "DESC"]],
      [
        "BulkFileOperationName",
        BulkFileOperationName,
        ["reextract", "reprocess"],
      ],
      ["BulkFileOutcome", BulkFileOutcome, ["done", "skipped", "failed"]],
      [
        "FileStatus",
        FileStatus,
        [
          "uploaded",
          "metadata",
          "pre_processing",
          "pre_processed",
          "decomposing",
          "decomposed",
          "transforming",
          "transformed",
          "classifying",
          "classified",
          "indexing",
          "indexed",
          "extracting",
          "extracted",
          "confirmation_required",
          "confirmation_submitted",
          "confirmed",
          "finished",
          "re_tagged",
          "tag_removed",
          "failed_classification",
          "deleted",
          "duplicate",
          "waiting_to_be_sent_to_third_party",
          "sent_to_third_party",
          "re_queued",
          "failed_extraction",
          "failed_to_send_to_third_party",
          "failed_file_operation",
          "failed_transformation",
          "failed_job",
          "canceled_job",
          "requeued_for_extraction",
          "pending_job_validation",
          "preparing",
          "prepared",
          "password_required",
        ],
      ],
      [
        "FileInputType",
        FileInputType,
        ["single_unit", "primary", "derived", "virtual"],
      ],
      [
        "FileExtractionType",
        FileExtractionType,
        ["none", "text", "multimodal", "reused"],
      ],
      ["FileGroupRole", FileGroupRole, ["standalone", "virtual", "member"]],
      [
        "FileEventClassificationStatus",
        FileEventClassificationStatus,
        ["waiting", "classified", "no_tag", "failed"],
      ],
      ["SessionStatus", SessionStatus, ["open", "closed", "expired"]],
      ["AuthenticationType", AuthenticationType, ["ApiKey", "Bearer", "HMAC"]],
      ["AccountStatus", AccountStatus, ["active", "suspended", "purged"]],
      ["DatabaseStatus", DatabaseStatus, ["online", "degraded", "offline"]],
      [
        "TagDataPointDataType",
        TagDataPointDataType,
        ["decimal", "string", "date_time", "boolean", "integer"],
      ],
      [
        "TagDataPointFieldType",
        TagDataPointFieldType,
        [
          "simple_value",
          "multiple_values",
          "line_items",
          "captured_feature",
          "structured_object",
        ],
      ],
      [
        "TagDataPointValueSource",
        TagDataPointValueSource,
        ["none", "system", "data", "user", "visual"],
      ],
      ["TagExpansion", TagExpansion, ["datapoints", "visual_extraction"]],
      [
        "DataPointValidationStatus",
        DataPointValidationStatus,
        ["passed", "failed", "skipped"],
      ],
      [
        "DataPointValidationSeverityName",
        DataPointValidationSeverityName,
        ["info", "warning", "error"],
      ],
      [
        "DataPointFieldType",
        DataPointFieldType,
        [
          "SimpleValue",
          "MultipleValues",
          "LineItems",
          "CapturedFeature",
          "StructuredObject",
        ],
      ],
      [
        "ClassificationStatus",
        ClassificationStatus,
        ["queued", "completed", "failed"],
      ],
      [
        "ClassificationFailureCode",
        ClassificationFailureCode,
        ["classification_failed", "canceled", "failed"],
      ],
      ["ClassificationInputKind", ClassificationInputKind, ["file"]],
      [
        "ClassificationInputMode",
        ClassificationInputMode,
        ["native_text", "ocr_text"],
      ],
      ["RemoteSourceType", RemoteSourceType, ["aws", "digital_ocean", "azure"]],
      ["WebhookRequestType", WebhookRequestType, ["url_verification"]],
      ["Environment", Environment, ["staging", "production"]],
      ["EventType", EventType, ["job_event", "file_event", "bulk_task_event"]],
    ])("%s", (_name, enumObject, values) => {
      expect(Object.values(enumObject)).toEqual(values);
    });

    it("DataPointValidationSeverity holds the numbers Alfred stores", () => {
      expect(DataPointValidationSeverity.Info).toBe(0);
      expect(DataPointValidationSeverity.Warning).toBe(1);
      expect(DataPointValidationSeverity.Error).toBe(2);
    });

    it("every enum is exported from the package", () => {
      const names = [
        "AccountStatus",
        "AlfredEvent",
        "AuthenticationType",
        "BulkFileOperationName",
        "BulkFileOutcome",
        "ClassificationFailureCode",
        "ClassificationInputKind",
        "ClassificationInputMode",
        "ClassificationStatus",
        "DatabaseStatus",
        "DataPointFieldType",
        "DataPointValidationSeverity",
        "DataPointValidationSeverityName",
        "DataPointValidationStatus",
        "Environment",
        "EventType",
        "FileEventClassificationStatus",
        "FileExtractionType",
        "FileGroupRole",
        "FileInputType",
        "FileStatus",
        "JobExcludableField",
        "JobFullPriority",
        "JobPriority",
        "JobStage",
        "JobView",
        "RemoteSourceType",
        "SessionStatus",
        "SortDirection",
        "TagDataPointDataType",
        "TagDataPointFieldType",
        "TagDataPointValueSource",
        "TagExpansion",
        "WebhookRequestType",
      ];
      const exported = sdk as unknown as Record<string, unknown>;
      for (const name of names) expect(typeof exported[name]).toBe("object");
    });
  });

  describe("public annotations accept wire values", () => {
    it("accepts literal statuses in consumer code", () => {
      const stage: JobStage = "completed";
      const file: FileStatus = "finished";
      const session: SessionStatus = "open";
      expect([stage, file, session]).toEqual([
        JobStage.Completed,
        FileStatus.Finished,
        SessionStatus.Open,
      ]);
    });

    it("keeps previously extensible annotations open to new server values", () => {
      type CheckEach<T extends unknown[]> = {
        [K in keyof T]: "future_server_value" extends T[K] ? true : false;
      };
      type Checks = CheckEach<
        [
          AccountStatus,
          AuthenticationType,
          BulkFileOutcome,
          DatabaseStatus,
          DataPointFieldType,
          DataPointValidationStatus,
          FileEventClassificationStatus,
          sdk.FileEventStatus,
          FileExtractionType,
          FileGroupRole,
          FileInputType,
          FileStatus,
          sdk.JobEventStage,
          sdk.JobFileGroupRole,
          sdk.JobFileStatus,
          JobFullPriority,
          JobPriority,
          JobStage,
          SessionStatus,
          TagDataPointDataType,
          TagDataPointFieldType,
          TagDataPointValueSource,
        ]
      >;
      const allOpen: Checks[number] extends true ? true : false = true;
      expect(allOpen).toBe(true);
    });

    it("keeps fixed annotations and request choices closed", () => {
      const values: [
        Environment,
        JobView,
        JobExcludableField,
        RemoteSourceType,
        TagExpansion,
        ClassificationStatus,
        BulkFileOperationName,
        sdk.JobInputPriority,
      ] = [
        "staging",
        "full",
        "file_urls",
        "azure",
        "datapoints",
        "queued",
        "reprocess",
        "high",
      ];
      type Fixed =
        | (typeof values)[number]
        | sdk.CreateJob["priority"]
        | sdk.FileUploadPayload["priority"];
      const acceptsUnknown: "future_value" extends Fixed ? true : false = false;
      expect(acceptsUnknown).toBe(false);
      expect(values).toEqual([
        Environment.Staging,
        JobView.Full,
        JobExcludableField.FileUrls,
        RemoteSourceType.Azure,
        TagExpansion.DataPoints,
        ClassificationStatus.Queued,
        BulkFileOperationName.Reprocess,
        JobPriority.High,
      ]);
    });
  });

  describe("answers compare with enum members", () => {
    it("a job's stage and priority", async () => {
      const { client } = setup();
      client._http.get = mockRequest(client, {
        data: {
          id: JOB_ID,
          stage: "completed",
          priority: "high",
          total_file_count: 1,
          failed_files_count: 0,
        },
      });

      const job: JobSummary = await client.jobs.get(JOB_ID);

      expect(job.stage === JobStage.Completed).toBe(true);
      expect(job.stage === JobStage.Failed).toBe(false);
      expect(job.priority === JobPriority.High).toBe(true);
      // Plain text still compares, for code written before the enums.
      expect(job.stage === "completed").toBe(true);
    });

    it("a stage Alfred adds later is delivered as sent and matches no member", async () => {
      const { client } = setup();
      client._http.get = mockRequest(client, {
        data: {
          id: JOB_ID,
          stage: "a_stage_from_the_future",
          priority: "normal",
          total_file_count: 1,
          failed_files_count: 0,
        },
      });

      const job = await client.jobs.get(JOB_ID);

      expect(job.stage).toBe("a_stage_from_the_future");
      expect(Object.values(JobStage)).not.toContain(job.stage);
    });

    it("the full view's priority uses its own enum", async () => {
      const { client } = setup();
      client._http.get = mockRequest(client, {
        data: {
          id: JOB_ID,
          company_id: "c",
          stage: "failed",
          priority: "High",
          total_file_count: 1,
          redownload_restart_count: 0,
        },
      });

      const job: JobFull = await client.jobs.get(JOB_ID, {
        view: JobView.Full,
      });

      expect(job.priority === JobFullPriority.High).toBe(true);
      expect(job.stage === JobStage.Failed).toBe(true);
    });

    it("a session's status", async () => {
      const { client } = setup();
      client._http.get = mockRequest(client, {
        data: { id: "s", status: "open" },
      });

      const session = await client.sessions.get("s");

      expect(session.status === SessionStatus.Open).toBe(true);
    });

    it("a classification narrows by status with an enum member or plain text", () => {
      const outcome = (c: Classification): string => {
        switch (c.status) {
          case ClassificationStatus.Completed:
            return c.result.class;
          case ClassificationStatus.Failed:
            return c.error.code;
          default:
            return c.status;
        }
      };
      const base = {
        id: "1",
        file_id: "f",
        created_at: "2026-12-01T00:00:00Z",
        correlation_id: "",
        text_truncated: false,
      };
      const completed: Classification = {
        ...base,
        status: ClassificationStatus.Completed,
        completed_at: "2026-12-01T00:00:01Z",
        result: {
          class: "invoice",
          score: 0.9,
          below_threshold: false,
          predictions: [],
          model: "",
        },
      };
      // What Alfred sends is plain text: the same shape, written as a literal.
      const failed: Classification = {
        ...base,
        status: "failed",
        completed_at: "2026-12-01T00:00:01Z",
        error: { code: "canceled", message: "stopped" },
      };
      const queued: Classification = { ...base, status: "queued" };

      expect(outcome(completed)).toBe("invoice");
      expect(outcome(failed)).toBe(ClassificationFailureCode.Canceled);
      expect(outcome(queued)).toBe(ClassificationStatus.Queued);
      if (failed.status === "failed") {
        expect(failed.error.code === ClassificationFailureCode.Canceled).toBe(
          true
        );
      }
    });

    it("real-time events", () => {
      const stageUpdate = mockJobEvent({
        event_name: "alfred_event_job_stage_update",
        stage: "in_progress",
      }) as unknown as JobStageUpdateEvent;
      const statusUpdate = mockFileEvent({
        event_name: "alfred_event_file_status_update",
        file_status: "finished",
        classification_status: "classified",
      }) as unknown as FileStatusUpdateEvent;

      expect(stageUpdate.event_name === AlfredEvent.JobStageUpdate).toBe(true);
      expect(stageUpdate.stage === JobStage.InProgress).toBe(true);
      expect(statusUpdate.event_name === AlfredEvent.FileStatusUpdate).toBe(
        true
      );
      expect(statusUpdate.file_status === FileStatus.Finished).toBe(true);
      expect(
        statusUpdate.classification_status ===
          FileEventClassificationStatus.Classified
      ).toBe(true);
    });

    it("webhook requests", () => {
      const delivery: WebhookDelivery = {
        event_id: "abc123def456",
        event_type: "job_event",
        event_time: 1764547200.5,
        event: mockJobEvent() as unknown as JobStageUpdateEvent,
      };

      expect(delivery.event_type === EventType.JobEvent).toBe(true);
      expect(
        isUrlVerification({
          type: WebhookRequestType.UrlVerification,
          token: "t",
          challenge: "c",
        })
      ).toBe(true);
    });
  });

  describe("options accept enum members and send their values", () => {
    it("jobs.get: view and exclude", async () => {
      const { client } = setup();
      client._http.get = mockRequest(client, {
        data: {
          id: JOB_ID,
          company_id: "c",
          priority: "Normal",
          total_file_count: 1,
          redownload_restart_count: 0,
        },
      });

      await client.jobs.get(JOB_ID, {
        view: JobView.Full,
        exclude: [JobExcludableField.Files, JobExcludableField.FileUrls],
      });

      expect(client._http.get).toHaveBeenCalledWith(
        `api/job/detail/${JOB_ID}`,
        { params: { view: "full", exclude: "files,fileUrls" } }
      );
    });

    it("jobs.getAll: view and sort direction", async () => {
      const { client } = setup();
      client._http.get = mockRequest(client, {
        data: { items: [], page: 1, page_size: 10, has_more: false },
      });

      await client.jobs.getAll({
        view: JobView.Summary,
        sort_direction: SortDirection.Desc,
      });

      expect(client._http.get).toHaveBeenCalledWith("api/job/all", {
        params: { view: "summary", sortDirection: "DESC" },
      });
    });

    it("jobs.create: priority", async () => {
      const { client } = setup();
      client._http.post = mockRequest(client, {
        data: { job_id: JOB_ID, correlation_id: "" },
      });

      await client.jobs.create({
        session_id: "s",
        priority: JobPriority.Urgent,
      });

      const body = (client._http.post as jest.Mock).mock.calls[0][1];
      expect(body.priority).toBe("urgent");
    });

    it("jobs.bulkFileOperation: op", async () => {
      const { client } = setup();
      client._http.post = mockRequest(client, { data: {} });

      await client.jobs.bulkFileOperation(JOB_ID, {
        op: BulkFileOperationName.Reextract,
      });

      const body = (client._http.post as jest.Mock).mock.calls[0][1];
      expect(body).toEqual({ op: "reextract" });
    });

    it("tags.get: expand", async () => {
      const { client } = setup();
      client._http.get = mockRequest(client, { data: { id: "t" } });

      await client.tags.get("t", {
        expand: [TagExpansion.DataPoints, TagExpansion.VisualExtraction],
      });
      await client.tags.get("t", { expand: TagExpansion.DataPoints });

      const calls = (client._http.get as jest.Mock).mock.calls;
      expect(calls[0][1]).toEqual({
        params: { expand: "datapoints,visual_extraction" },
      });
      expect(calls[1][1]).toEqual({ params: { expand: "datapoints" } });
    });

    it("sources.create: type", async () => {
      const { client } = setup();
      client._http.post = mockRequest(client, { data: { id: "1" } });

      await client.sources.create({
        source_name: "invoices",
        type: RemoteSourceType.DigitalOcean,
        access_key: "a",
        secret_key: "s",
        region: "nyc3",
      });

      const body = (client._http.post as jest.Mock).mock.calls[0][1];
      expect(body.type).toBe("digital_ocean");
    });

    it("Configuration: environment", () => {
      expect(Configuration.v1(Environment.Staging)).toEqual(
        Configuration.v1("staging")
      );
      expect(Configuration.default(Environment.Production)).toEqual(
        Configuration.default("production")
      );
      expect(Configuration.v1(Environment.Production).environment).toBe(
        Environment.Production
      );
    });

    it("a value outside the list does not compile", () => {
      // Never called: the compiler checks these lines when the tests build.
      const notCompiled = async (client: AlfredClient) => {
        // @ts-expect-error "everything" is not a view
        await client.jobs.get(JOB_ID, { view: "everything" });
        // @ts-expect-error sort_direction is ASC or DESC
        await client.jobs.getAll({ sort_direction: "newest" });
        // @ts-expect-error "google" is not a provider the API accepts
        await client.sources.create({ source_name: "x", type: "google" });
        // @ts-expect-error the capitalised priorities belong to the full view's answer
        await client.jobs.create({ session_id: "s", priority: "High" });
      };
      expect(typeof notCompiled).toBe("function");
    });
  });
});
