import type { Extensible } from "../interfaces/common";
import * as Members from "./members";

export {
  AlfredEvent,
  ClassificationFailureCode,
  ClassificationInputKind,
  ClassificationInputMode,
  DataPointValidationSeverity,
  DataPointValidationSeverityName,
  SortDirection,
  WebhookRequestType,
} from "./members";

export const {
  AccountStatus,
  AuthenticationType,
  BulkFileOperationName,
  BulkFileOutcome,
  ClassificationStatus,
  DatabaseStatus,
  DataPointFieldType,
  DataPointValidationStatus,
  Environment,
  FileEventClassificationStatus,
  FileExtractionType,
  FileGroupRole,
  FileInputType,
  FileStatus,
  JobExcludableField,
  JobFullPriority,
  JobPriority,
  JobStage,
  JobView,
  RemoteSourceType,
  SessionStatus,
  TagDataPointDataType,
  TagDataPointFieldType,
  TagDataPointValueSource,
  TagExpansion,
} = Members;

export type AccountStatus = Extensible<`${Members.AccountStatus}`>;
export type AuthenticationType = Extensible<`${Members.AuthenticationType}`>;
export type BulkFileOperationName = `${Members.BulkFileOperationName}`;
export type BulkFileOutcome = Extensible<`${Members.BulkFileOutcome}`>;
export type ClassificationStatus = `${Members.ClassificationStatus}`;
export type DatabaseStatus = Extensible<`${Members.DatabaseStatus}`>;
export type DataPointFieldType = Extensible<`${Members.DataPointFieldType}`>;
export type DataPointValidationStatus =
  Extensible<`${Members.DataPointValidationStatus}`>;
export type Environment = `${Members.Environment}`;
export type FileEventClassificationStatus =
  Extensible<`${Members.FileEventClassificationStatus}`>;
export type FileExtractionType = Extensible<`${Members.FileExtractionType}`>;
export type FileGroupRole = Extensible<`${Members.FileGroupRole}`>;
export type FileInputType = Extensible<`${Members.FileInputType}`>;
export type FileStatus = Extensible<`${Members.FileStatus}`>;
export type JobExcludableField = `${Members.JobExcludableField}`;
export type JobFullPriority = Extensible<`${Members.JobFullPriority}`>;
export type JobPriority = Extensible<`${Members.JobPriority}`>;
export type JobStage = Extensible<`${Members.JobStage}`>;
export type JobView = `${Members.JobView}`;
export type RemoteSourceType = `${Members.RemoteSourceType}`;
export type SessionStatus = Extensible<`${Members.SessionStatus}`>;
export type TagDataPointDataType =
  Extensible<`${Members.TagDataPointDataType}`>;
export type TagDataPointFieldType =
  Extensible<`${Members.TagDataPointFieldType}`>;
export type TagDataPointValueSource =
  Extensible<`${Members.TagDataPointValueSource}`>;
export type TagExpansion = `${Members.TagExpansion}`;
