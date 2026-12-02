import { closeHttpResponse } from "../Utility/HttpUtil.js";
import { StatusCodes } from "../Http/StatusCode.js";
import { HttpResponse } from "../Primitives/Http.js";
import { JsonSerializer } from "../Mapping/Json/Serializer.js";
import { EOL } from "../Utility/OsUtil.js";
import { LimitType } from "./LimitType.js";

export function throwError(errName: RavenErrorType): never;
export function throwError(errName: RavenErrorType, message: string): never;
export function throwError(errName: RavenErrorType, message: string, errCause?: Error): never;
export function throwError(
    errName: RavenErrorType, message: string, errCause?: Error, info?: { [key: string]: any }): never;
export function throwError(
    errName: RavenErrorType | string = "RavenException",
    message?: string,
    errCause?: Error,
    info?: { [key: string]: any }): never {
    throw getError(errName, message, errCause, info);
}

function buildMessageWithInner(error: any) {
    if (!error) {
        return null;
    }
    if (!error.cause) {
        return error.message;
    }

    const inner = buildMessageWithInner(error.cause);
    return inner ? error.message + ": " + inner : error.message;
}


export function getError(errName: RavenErrorType, message: string): Error;
export function getError(
    errName: string,
    message: string,
    errCause?: Error,
    info?: { [key: string]: any }): Error;
export function getError(
    errName: string,
    message: string,
    errCause?: Error): Error;
export function getError(
    errName: RavenErrorType | string = "RavenException",
    message: string = "",
    errCause?: Error,
    info?: { [key: string]: any }): Error {
    const innerMessage = buildMessageWithInner(errCause);
    const error = new Error(message + (innerMessage ? ": " + innerMessage : ""), { cause: errCause });
    error.name = errName;

    if (info) {
        for (const value of Object.entries(info)) {
            error[value[0]] = value[1];
        }
    }

    return error;
}

export type RavenErrorType = "RavenException"
    | "RavenTimeoutException"
    | "NotSupportedException"
    | "IndexCompactionInProgressException"
    | "InvalidQueryException"
    | "InvalidOperationException"
    | "InvalidArgumentException"
    | "ErrorResponseException"
    | "DocumentDoesNotExistsException"
    | "NonUniqueObjectException"
    | "ConcurrencyException"
    | "ClusterTransactionConcurrencyException"
    | "InvalidNetworkTopologyException"
    | "ArgumentNullException"
    | "ArgumentOutOfRangeException"
    | "DatabaseDoesNotExistException"
    | "ClientVersionMismatchException"
    | "AuthorizationException"
    | "IndexDoesNotExistException"
    | "DatabaseLoadTimeoutException"
    | "AuthenticationException"
    | "BadRequestException"
    | "BulkInsertAbortedException"
    | "BulkInsertProtocolViolationException"
    | "IndexCompilationException"
    | "TransformerCompilationException"
    | "DocumentConflictException"
    | "DocumentDoesNotExistException"
    | "DocumentCollectionMismatchException"
    | "DocumentParseException"
    | "IndexInvalidException"
    | "IndexOrTransformerAlreadyExistException"
    | "JavaScriptException"
    | "JavaScriptParseException"
    | "SubscriptionClosedException"
    | "DocumentUnderActiveMigrationException"
    | "CompareExchangeKeyTooBigException"
    | "SubscriptionDoesNotBelongToNodeException"
    | "SubscriptionChangeVectorUpdateConcurrencyException"
    | "SubscriptionDoesNotExistException"
    | "SubscriptionConnectionDownException"
    | "SubscriptionInvalidStateException"
    | "SubscriptionMessageTypeException"
    | "SubscriptionException"
    | "SubscriberErrorException"
    | "SubscriptionInUseException"
    | "ShardedPatchBehaviorViolationException"
    | "ShardedBatchBehaviorViolationException"
    | "ShardMismatchException"
    | "SubscriptionCreationException"
    | "NotSupportedInShardingException"
    | "TransformerDoesNotExistException"
    | "VersioningDisabledException"
    | "TopologyNodeDownException"
    | "AllTopologyNodesDownException"
    | "BadResponseException"
    | "ChangeProcessingException"
    | "CommandExecutionException"
    | "NoLeaderException"
    | "CompilationException"
    | "ConflictException"
    | "DatabaseConcurrentLoadTimeoutException"
    | "DatabaseDisabledException"
    | "AnalyzerDoesNotExistException"
    | "AnalyzerCompilationException"
    | "DatabaseLoadFailureException"
    | "DatabaseNotFoundException"
    | "NotSupportedOsException"
    | "SecurityException"
    | "ServerLoadFailureException"
    | "UnsuccessfulRequestException"
    | "CriticalIndexingException"
    | "IndexAnalyzerException"
    | "IndexCorruptionException"
    | "IndexOpenException"
    | "IndexWriteException"
    | "IndexWriterCreationException"
    | "StorageException"
    | "StreamDisposedException"
    | "LowMemoryException"
    | "IncorrectDllException"
    | "DiskFullException"
    | "InvalidJournalFlushRequestException"
    | "QuotaException"
    | "VoronUnrecoverableErrorException"
    | "NonDurableFileSystemException"
    | "TimeoutException"
    | "AggregateException"
    | "OperationCanceledException"
    | "MappingError"
    | "UrlScrappingError"
    | "TestDriverTearDownError"
    | "FileNotFoundException"
    | "NotImplementedException"
    | "NodeIsPassiveException"
    | "ConfigurationException"
    | "CertificateNameMismatchException"
    | "BulkInsertStreamError"
    | "DatabaseSchemaErrorException"
    | "AttachmentDoesNotExistException"
    | "InvalidAttachmentRangeException"
    | "CounterOverflowException"
    | "SorterCompilationException"
    | "RequestedNodeUnavailableException"
    | "DatabaseIdleException"
    | "DatabaseRestoringException"
    | "PendingRollingIndexException"
    | "ReplicationHubNotFoundException"
    | "SubscriptionNameException"
    | "SorterDoesNotExistException"
    | "LicenseActivationException"
    | "NotSupportedInCoraxException"
    | "NotImplementedInCoraxException"
    | "CompareExchangeInvalidKeyException"
    | "BulkInsertInvalidOperationException"
    | "BulkInsertClientException"
    | "AiException"
    | "RefusedToAnswerException"
    | "UnsuccessfulAiRequestException"
    | "TooManyRequestsException"
    | "RateLimitException"
    | "InsufficientQuotaException"
    | "TooManyTokensException"
    | "MissingAiAgentParameterException"
    | "QueryToolFailedException"
    | "UnsupportedAiQueryParameterException"
    | "AiAgentParameterCollisionException"
    | "LicenseLimitException"
    | "PortInUseException"
    | "BackupAlreadyRunningException"
    | "DatabaseNotRelevantException"
    | "SchemaValidationException"
    | "InsufficientTransportLayerProtectionException"
    | "ExecutionForShardException"
    | "IndexAlreadyExistException"
    | "IndexCreationException"
    | "IndexDeletionException"
    | "RevisionsDisabledException"
    | "LegacyReplicationViolationException";

export type ViolationOnType = "Document" | "CompareExchange";

export interface ConcurrencyViolation {
    type: ViolationOnType;
    id: string;
    expected: number;
    actual: number;
}

export interface ExceptionSchema {
    url: string;
    type: string;
    message: string;
    error: string;
    id?: string;
    expectedChangeVector?: string;
    actualChangeVector?: string;
    concurrencyViolations?: ConcurrencyViolation[];
}

export interface ExceptionDispatcherArgs {
    message: string;
    url: string;
    error?: string;
    type?: string;
}

export class ExceptionDispatcher {

    private static _jsonSerializer: JsonSerializer = JsonSerializer.getDefaultForCommandPayload();

    public static get(schema: ExceptionDispatcherArgs, code: number, inner?: Error): Error {
        const message = schema.message;
        const typeAsString = schema.type;
        if (code === StatusCodes.Conflict) {
            if (typeAsString.includes("DocumentConflictException")) {
                return getError("DocumentConflictException", message, inner);
            }

            return getError("ConcurrencyException", schema.error, inner);
        }

        const error =
            schema.error + EOL
            + "The server at " + schema.url + " responded with status code: " + code;

        const determinedType = this._getType(typeAsString) as RavenErrorType;
        return getError(determinedType || "RavenException", error, inner);
    }

    public static throwException(response: HttpResponse, body: string): void | never {
        if (!response) {
            throw getError("InvalidArgumentException", "Response cannot be null");
        }

        let errorToThrow: Error;
        try {
            const json: string = body;
            const schema: ExceptionSchema = ExceptionDispatcher._jsonSerializer.deserialize(json);

            if (response.status === StatusCodes.Conflict) {
                errorToThrow = this._getConflictError(schema, json);
            } else {
                const determinedType = this._getType(schema.type) as RavenErrorType;
                errorToThrow = getError(determinedType || "RavenException", schema.error);
            }

            ExceptionDispatcher._fillException(errorToThrow, schema);
        } catch (errThrowing) {
            errorToThrow = getError("RavenException", errThrowing.message, errThrowing);
        } finally {
            closeHttpResponse(response);
        }

        throw errorToThrow;
    }

    private static _fillException(exception: Error, json: any) {
        if (exception.name === "RavenTimeoutException") {
            (exception as any).failImmediately = !!json.failImmediately;
        }

        if (exception.name === "LicenseLimitException" && json.limitType) {
            (exception as Error & { limitType?: LimitType }).limitType = json.limitType;
        }
    }

    private static _getConflictError(schema: ExceptionSchema, json: string) {
        if (schema.type.includes("DocumentConflictException")) {
            return getError("DocumentConflictException", schema.message, null, { json });
        }

        const conflictInfo = {
            id: schema.id,
            expectedChangeVector: schema.expectedChangeVector,
            actualChangeVector: schema.actualChangeVector
        };

        if (schema.type.includes("ClusterTransactionConcurrencyException")) {
            return getError("ClusterTransactionConcurrencyException", schema.message, null, {
                json,
                ...conflictInfo,
                concurrencyViolations: schema.concurrencyViolations
            });
        }

        return getError("ConcurrencyException", schema.message, null, conflictInfo);
    }

    private static _getType(typeAsString: string): string {
        if ("System.TimeoutException" === typeAsString) {
            return "TimeoutException";
        }
        const prefix = "Raven.Client.Exceptions.";
        if (typeAsString && typeAsString.startsWith(prefix)) {
            const exceptionName = typeAsString.substring(prefix.length);
            if (exceptionName.includes(".")) {
                const tokens = exceptionName.split(".");
                return tokens.at(-1) as RavenErrorType;
            }

            return exceptionName;
        } else {
            return null;
        }
    }
}
