import { StreamQueryStatistics } from "./StreamQueryStatistics.js";
import { RequestExecutor } from "../../Http/RequestExecutor.js";
import { ServerNode } from "../../Http/ServerNode.js";
import { ICommandData } from "../Commands/CommandData.js";
import { IDocumentStore } from "../IDocumentStore.js";
import { DocumentsChanges } from "./DocumentsChanges.js";
import { EntityToJson } from "./EntityToJson.js";
import { IMetadataDictionary } from "./IMetadataDictionary.js";
import { SessionEventsEmitter } from "./SessionEvents.js";
import { TransactionMode } from "./TransactionMode.js";
import { OptimisticConcurrencyMode } from "./SessionOptions.js";
import { IEagerSessionOperations } from "./Operations/Lazy/IEagerSessionOperations.js";
import { ILazySessionOperations } from "./Operations/Lazy/ILazySessionOperations.js";
import { IAttachmentsSessionOperations } from "./IAttachmentsSessionOperations.js";
import { IRevisionsSessionOperations } from "./IRevisionsSessionOperations.js";
import { IClusterTransactionOperations } from "./IClusterTransactionOperations.js";
import { DocumentType } from "../DocumentAbstractions.js";
import { IRawDocumentQuery } from "./IRawDocumentQuery.js";
import { SessionInfo, SessionLoadStartingWithOptions } from "./IDocumentSession.js";
import { IDocumentQuery } from "./IDocumentQuery.js";
import { JavaScriptArray } from "./JavaScriptArray.js";
import { DocumentResultStream } from "./DocumentResultStream.js";
import { Writable } from "node:stream";
import { IDocumentQueryBuilder } from "./IDocumentQueryBuilder.js";
import { JavaScriptMap } from "./JavaScriptMap.js";
import { ConditionalLoadResult } from "./ConditionalLoadResult.js";
import { EntityInfo } from "./DocumentsById.js";

export type StreamQueryStatisticsCallback = (stats: StreamQueryStatistics) => void;

/**
 * It gives the ability to construct queries with the usage of {@link IDocumentQuery} interface
 */
export interface IAdvancedSessionOperations extends IAdvancedDocumentSessionOperations, IDocumentQueryBuilder {

    /**
     *  Access the eager operations
     */
    eagerly: IEagerSessionOperations;

    /**
     * Access the lazy operations
     */
    lazily: ILazySessionOperations;

    /**
     * Access the attachments operations
     */
    attachments: IAttachmentsSessionOperations;

    /**
     * Access the revisions operations
     */
    revisions: IRevisionsSessionOperations;

    /**
     * Access cluster transaction operations
     */
    clusterTransaction: IClusterTransactionOperations;

    /**
     * Updates entity with latest changes from server
     */
    refresh<TEntity extends object>(entity: TEntity): Promise<void>;

    /**
     * Updates entities with latest changes from server
     */
    refresh<TEntity extends object>(entities: TEntity[]): Promise<void>;

    /**
     * Query the specified index using provided raw query
     */

    rawQuery<TResult extends object>(query: string, documentType?: DocumentType<TResult>): IRawDocumentQuery<TResult>;

    exists(id: string): Promise<boolean>;

    loadStartingWith<T extends object>(idPrefix: string, opts: SessionLoadStartingWithOptions<T>): Promise<T[]>;

    loadStartingWith<T extends object>(idPrefix: string): Promise<T[]>;

    increment<TEntity extends object, UValue>(id: string, path: string, valueToAdd: UValue): void;

    increment<TEntity extends object, UValue>(entity: TEntity, path: string, valueToAdd: UValue): void;

    patch<TEntity extends object, UValue>(id: string, path: string, value: UValue): void;

    patch<TEntity extends object, UValue>(entity: TEntity, path: string, value: UValue): void;

    patchArray<TEntity extends object, UValue>(
        id: string, pathToArray: string, arrayAdder: (array: JavaScriptArray<UValue>) => void): void;

    patchArray<TEntity extends object, UValue>(
        entity: TEntity, pathToArray: string, arrayAdder: (array: JavaScriptArray<UValue>) => void): void;

    patchObject<TEntity extends object, TKey, TValue>(
        entity: TEntity, pathToObject: string, mapAdder: (map: JavaScriptMap<TKey, TValue>) => void): void;

    patchObject<TEntity extends object, TKey, TValue>(
        id: string, pathToObject: string, mapAdder: (map: JavaScriptMap<TKey, TValue>) => void): void;

    addOrPatch<TEntity extends object, UValue>(id: string, entity: TEntity, pathToObject: string, value: UValue): void;

    addOrPatchArray<TEntity extends object, UValue>(
        id: string, entity: TEntity, pathToObject: string, arrayAdder: (array: JavaScriptArray<UValue>) => void): void;

    addOrIncrement<TEntity extends object, UValue>(id: string, entity: TEntity, pathToObject: string, valToAdd: UValue): void;

    /**
     *  Returns the results of a query directly into stream
     */
    streamInto<T extends object>(query: IDocumentQuery<T>, writable: Writable): Promise<void>;

    /**
     * Returns the results of a query directly into stream
     */
    streamInto<T extends object>(query: IRawDocumentQuery<T>, writable: Writable): Promise<void>;

    loadIntoStream(
        ids: string[], writable: Writable): Promise<void>;

    loadStartingWithIntoStream<TEntity extends object>(
        idPrefix: string,
        writable: Writable): Promise<void>;

    loadStartingWithIntoStream<TEntity extends object>(
        idPrefix: string,
        writable: Writable,
        opts: SessionLoadStartingWithOptions<TEntity>): Promise<void>;

    /**
     * Stream the results on the query to the client.
     *
     * Does NOT track the entities in the session, and will not include changes there when saveChanges() is called
     */
    stream<T extends object>(query: IDocumentQuery<T>): Promise<DocumentResultStream<T>>;

    /**
     * Stream the results on the query to the client.
     *
     * Does NOT track the entities in the session, and will not include changes there when saveChanges() is called
     */
    stream<T extends object>(
        query: IDocumentQuery<T>,
        streamQueryStats: StreamQueryStatisticsCallback)
        : Promise<DocumentResultStream<T>>;

    /**
     * Stream the results on the query to the client.
     *
     * Does NOT track the entities in the session, and will not include changes there when saveChanges() is called
     */
    stream<T extends object>(query: IRawDocumentQuery<T>)
        : Promise<DocumentResultStream<T>>;

    /**
     * Stream the results on the query to the client.
     *
     * Does NOT track the entities in the session, and will not include changes there when saveChanges() is called
     */
    stream<T extends object>(
        query: IRawDocumentQuery<T>,
        streamQueryStats: StreamQueryStatisticsCallback)
        : Promise<DocumentResultStream<T>>;

    /**
     * Stream the results on the query to the client.
     *
     * Does NOT track the entities in the session, and will not include changes there when saveChanges() is called
     */
    stream<T extends object>(idPrefix: string)
        : Promise<DocumentResultStream<T>>;

    /**
     * Stream the results on the query to the client.
     *
     * Does NOT track the entities in the session, and will not include changes there when saveChanges() is called
     */
    stream<T extends object>(idPrefix: string, opts: SessionLoadStartingWithOptions<T>)
        : Promise<DocumentResultStream<T>>;

    /**
     * Loads the specified entity with the specified id and changeVector.
     * If the entity is loaded into the session, the tracked entity will be returned otherwise the entity will be loaded only if it is fresher then the provided changeVector.
     * @param id Identifier of a entity that will be conditional loaded.
     * @param changeVector Change vector of a entity that will be conditional loaded.
     * @param clazz Result class
     */
    conditionalLoad<T extends object>(id: string, changeVector: string, clazz: DocumentType<T>): Promise<ConditionalLoadResult<T>>;
}

export interface ReplicationBatchOptions {
    timeout?: number;
    throwOnTimeout?: boolean;
    replicas?: number;
    majority?: boolean;
}

export interface IndexBatchOptions {
    timeout?: number;
    throwOnTimeout?: boolean;
    indexes?: string[];
}

export interface IAdvancedDocumentSessionOperations extends SessionEventsEmitter {

    /**
     * The document store associated with this session
     */
    documentStore: IDocumentStore;

    /**
     * Allow extensions to provide additional state per session
     */
    externalState: Map<string, object>;

    getCurrentSessionNode(): Promise<ServerNode>;

    requestExecutor: RequestExecutor;

    sessionInfo: SessionInfo;

    /**
     * Gets a value indicating whether any of the entities tracked by the session has changes.
     */
    hasChanges(): boolean;

    maxNumberOfRequestsPerSession: number;

    /**
     * Gets the number of requests for this session
     */
    numberOfRequests: number;
    /**
     * Gets the number of entities held in memory to manage Unit of Work
     */
    getNumberOfEntitiesInUnitOfWork(): number;
    /**
     * Gets the store identifier for this session.
     * The store identifier is the identifier for the particular RavenDB instance.
     */
    storeIdentifier: string;

    /**
     * Gets value indicating whether the session should use optimistic concurrency.
     * When set to true, a check is made so that a change made behind the session back would fail
     * and raise ConcurrencyException
     * @deprecated useOptimisticConcurrency is obsolete and will be removed in the next major version. Please use optimisticConcurrencyMode instead.
     */
    useOptimisticConcurrency: boolean;

    /**
     * The optimistic concurrency mode for this session.
     * "None": no concurrency checks; "Writes": checks only modified documents;
     * "WritesAndReads": checks all tracked documents.
     */
    optimisticConcurrencyMode: OptimisticConcurrencyMode;

    /**
     * Clears this instance.
     * Remove all entities from the delete queue and stops tracking changes for all entities.
     */
    clear(): void;

    /**
     * Defer commands to be executed on saveChanges()
     */
    defer(...commands: ICommandData[]): void;

    /**
     * Evicts the specified entity from the session.
     * Remove the entity from the delete queue and stops tracking changes for this entity.
     */
    evict<TEntity extends object>(entity: TEntity): void;

    /**
     * Gets the document id for the specified entity.
     *
     *  This function may return null if the entity isn't tracked by the session, or if the entity is
     *   a new entity with an ID that should be generated on the server.
     */
    getDocumentId(entity: object): string;

    /**
     * Gets the metadata for the specified entity.
     * If the entity is transient, it will load the metadata from the store
     * and associate the current state of the entity with the metadata from the server.
     */
    getMetadataFor<T extends object>(instance: T): IMetadataDictionary;

    /**
     * Gets change vector for the specified entity.
     * If the entity is transient, it will load the metadata from the store
     * and associate the current state of the entity with the metadata from the server.
     */
    getChangeVectorFor<T extends object>(instance: T): string;

    /**
     * Registers an explicit optimistic concurrency check for a document, without loading it into the
     * session and without a remote call. The next saveChanges verifies the document against the server
     * and throws a ConcurrencyException if it no longer matches. The check is honored regardless of the
     * session's optimisticConcurrencyMode.
     *
     * The change vector is typically obtained from another session via getChangeVectorFor. Its value controls the check:
     * - a non-empty change vector: the document must still have this change vector
     * - an empty string: the document must not exist
     * - null: disables the concurrency check for this id
     *
     * The registration always wins over what the session itself knows about the id. Loading the document
     * afterwards does not replace the registered change vector, and a document written in the same batch
     * with its own change vector check does not suppress the registered check. Registering the same id
     * twice keeps the last value.
     *
     * The registration is one shot. A successful saveChanges consumes it, so later calls on the same session
     * do not check the id again. A failed saveChanges keeps it, so it can be retried. Call this method with
     * a null change vector, or clear(), to cancel it earlier.
     *
     * Not supported when transactionMode is "ClusterWide", and not supported in a noTracking session,
     * because such a session cannot call saveChanges at all.
     * @param id The document id to verify during the next saveChanges.
     * @param changeVector The change vector the document is expected to still have, an empty string to assert
     * absence, or null to disable the check for this id.
     */
    registerForConcurrencyCheck(id: string, changeVector: string): void;

    /**
     * Gets all the counter names for the specified entity.
     */
    getCountersFor<T extends object>(instance: T): string[];

    /**
     * Gets all time series names for the specified entity.
     * @param instance The instance
     */
    getTimeSeriesFor<T extends object>(instance: T): string[];

    /**
     * Gets last modified date for the specified entity.
     * If the entity is transient, it will load the metadata from the store
     * and associate the current state of the entity with the metadata from the server.
     */
    getLastModifiedFor<T extends object>(instance: T): Date;

    /**
     * Determines whether the specified entity has changed.
     */
    hasChanged(entity: object): boolean;

    /**
     * Returns whether a document with the specified id is loaded in the
     * current session
     */
    isLoaded(id: string): boolean;

    /**
     * Mark the entity as one that should be ignore for change tracking purposes,
     * it still takes part in the session, but is ignored for SaveChanges.
     */
    ignoreChangesFor(entity: object): void;

    /**
     * Returns all changes for each entity stored within session.
     * Including name of the field/property that changed, its old and new value and change type.
     */
    whatChanged(): { [id: string]: DocumentsChanges[] };

    /**
     * Returns all changes for the specified entity. Including name of the field/property that changed, its old and new value and change type.
     * @param entity Entity
     */
    whatChangedFor(entity: object): DocumentsChanges[];

    /**
     * Returns all the tracked entities in this session.
     */
    getTrackedEntities(): Map<string, EntityInfo>;

    /**
     * SaveChanges will wait for the changes made to be replicates to `replicas` nodes
     */
    waitForReplicationAfterSaveChanges(): void;

    /**
     * SaveChanges will wait for the changes made to be replicates to `replicas` nodes
     */
    waitForReplicationAfterSaveChanges(opts: ReplicationBatchOptions): void;

    /**
     * SaveChanges will wait for the indexes to catch up with the saved changes
     */
    waitForIndexesAfterSaveChanges(): void;

    /**
     * SaveChanges will wait for the indexes to catch up with the saved changes
     */
    waitForIndexesAfterSaveChanges(opts: IndexBatchOptions): void;

    entityToJson: EntityToJson;

    /**
     * Overwrite the existing transaction mode for the current session.
     */
    transactionMode: TransactionMode;
}
