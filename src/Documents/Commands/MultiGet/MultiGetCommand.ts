import { Stream } from "node:stream";
import { RavenCommand } from "../../../Http/RavenCommand.js";
import { GetResponse } from "./GetResponse.js";
import { HttpCache, ReleaseCacheItem } from "../../../Http/HttpCache.js";
import { HttpRequestParameters } from "../../../Primitives/Http.js";
import { GetRequest } from "./GetRequest.js";
import { ServerNode } from "../../../Http/ServerNode.js";
import { StatusCodes } from "../../../Http/StatusCode.js";
import { getEtagHeader } from "../../../Utility/HttpUtil.js";
import { DocumentConventions } from "../../Conventions/DocumentConventions.js";
import { throwError } from "../../../Exceptions/index.js";
import { IDisposable } from "../../../Types/Contracts.js";
import { RequestExecutor } from "../../../Http/RequestExecutor.js";
import { AggressiveCacheOptions } from "../../../Http/AggressiveCacheOptions.js";
import { HEADERS } from "../../../Constants.js";
import { ServerCasing, ServerResponse } from "../../../Types/index.js";
import { SessionInfo } from "../../Session/IDocumentSession.js";
import { ObjectUtil } from "../../../Utility/ObjectUtil.js";

export class MultiGetCommand extends RavenCommand<GetResponse[]> implements IDisposable {
    private readonly _requestExecutor: RequestExecutor;
    private _httpCache: HttpCache;
    private readonly _commands: GetRequest[];
    private _sessionInfo: SessionInfo;
    private _conventions: DocumentConventions;
    private _baseUrl: string;
    private _cached: Cached;

    aggressivelyCached: boolean;

    public constructor(requestExecutor: RequestExecutor, conventions: DocumentConventions, commands: GetRequest[], sessionInfo?: SessionInfo) {
        super();

        this._requestExecutor = requestExecutor;
        if (!requestExecutor) {
            throwError("InvalidArgumentException", "RequestExecutor cannot be null");
        }

        this._httpCache = requestExecutor.cache;

        if (!commands) {
            throwError("InvalidArgumentException", "Commands cannot be null");
        }

        this._commands = commands;
        this._conventions = conventions;
        this._sessionInfo = sessionInfo;
        this._responseType = "Raw";
    }

    protected get _readsWholeResponse(): boolean {
        return true;
    }

    private _getCacheKey(command: GetRequest): string {
        const url = this._baseUrl + command.urlAndQuery;
        // like C#: without a method the key is the plain url, shared with a direct GET of the same url
        return command.method ? command.method + "-" + url : url;
    }

    public createRequest(node: ServerNode): HttpRequestParameters {
        this._baseUrl = node.url + "/databases/" + node.database;

        const requests = [];
        const bodyObj = { Requests: requests };
        const request: HttpRequestParameters = {
            uri: this._baseUrl + "/multi_get",
            method: "POST",
            headers: this._headers().typeAppJson().build(),
        };

        if ((!this._sessionInfo || !this._sessionInfo.noCaching) && this._maybeReadAllFromCache(this._requestExecutor.aggressiveCaching)) {
            this.aggressivelyCached = true;
            return null; // aggressively cached
        }

        for (const command of this._commands) {
            const req = {
                Url: "/databases/" + node.database + command.url,
                Query: command.query,
                Method: command.method || "GET",
                Headers: command.headers,
                Content: command.body
            };

            requests.push(req);
        }

        request.body = JSON.stringify(bodyObj);

        return request;
    }

    private _maybeReadAllFromCache(options: AggressiveCacheOptions) {
        this.closeCache();

        let readAllFromCache = !!options;
        const trackChanges = readAllFromCache && options.mode === "TrackChanges";

        for (let i = 0; i < this._commands.length; i++) {
            const command = this._commands[i];

            if (HEADERS.IF_NONE_MATCH in command.headers) {
                readAllFromCache = false;
                continue;  // command already explicitly handling setting this, let's not touch it.
            }

            const cacheKey = this._getCacheKey(command);

            let changeVector: string;
            let cachedRef: string;

            const cachedItem = this._httpCache.get(cacheKey, c => {
                changeVector = c.changeVector;
                cachedRef = c.response;
            });

            if (!cachedItem.item) {
                readAllFromCache = false;
                continue;
            }

            if (readAllFromCache && (trackChanges && cachedItem.mightHaveBeenModified
                || cachedItem.age > options.duration || !command.canCacheAggressively)) {
                readAllFromCache = false;
            }

            command.headers[HEADERS.IF_NONE_MATCH] = changeVector;

            if (!this._cached) {
                this._cached = new Cached(this._commands.length);
            }

            this._cached.values[i] = [cachedItem, cachedRef];
        }

        if (readAllFromCache) {
            try {
                this.result = [];

                for (let i = 0; i < this._commands.length; i++) {
                    const itemAndCached = this._cached.values[i];
                    const getResponse = new GetResponse();
                    getResponse.result = itemAndCached[1];
                    getResponse.statusCode = StatusCodes.NotModified;

                    this.result.push(getResponse);
                }
            } finally {
                this._cached.dispose();
            }

            this._cached = null;
        }

        return readAllFromCache;
    }

    public async setResponseAsync(bodyStream: Stream, fromCache: boolean): Promise<string> {
        if (!bodyStream) {
            this._throwInvalidResponse();
        }
        try {
            const result = await this._pipeline<ServerCasing<ServerResponse<{ Results: GetResponse[] }>>>()
                .parseJsonSync()
                .process(bodyStream);

            const responses = result.Results.map(item => MultiGetCommand._mapToLocalObject(item));

            this.result = [];

            for (let i = 0; i < responses.length; i++) {
                const res = responses[i];
                const command = this._commands[i];
                this._maybeSetCache(res, command, i);

                if (this._cached?.values[i] && res.statusCode === StatusCodes.NotModified) {
                    const clonedResponse = new GetResponse();
                    clonedResponse.result = this._cached.values[i][1];
                    clonedResponse.statusCode = StatusCodes.NotModified;
                    this.result.push(clonedResponse);
                } else {
                    this.result.push(GetResponse.create(res));
                }
            }

            return null;
        } finally {
            if (this._cached) {
                this._cached.dispose();
            }
        }
    }

    private _maybeSetCache(getResponse: GetResponse, command: GetRequest, cachedIndex: number): void {
        if (getResponse.statusCode === StatusCodes.NotModified) {
            // if not modified - update age
            this._cached?.values[cachedIndex]?.[0].notModified();
            return;
        }

        const cacheKey = this._getCacheKey(command);
        const result = getResponse.result;
        if (!result) {
            this._httpCache.setNotFound(cacheKey, this.aggressivelyCached);
            return;
        }

        const changeVector = getEtagHeader(getResponse.headers);
        if (!changeVector) {
            return;
        }

        this._httpCache.set(cacheKey, changeVector, result);
    }

    public get isReadRequest(): boolean {
        return false;
    }

    dispose(): void {
        this.closeCache();
    }

    public closeCache() {
        //If _cached is not null - it means that the client approached with this multitask request to node and the request failed.
        //and now client tries to send it to another node.
        if (this._cached) {
            this._cached.dispose();

            this._cached = null;

            // The client sends the commands.
            // Some of which could be saved in cache with a response
            // that includes the change vector that received from the old fallen node.
            // The client can't use those responses because their URLs are different
            // (include the IP and port of the old node), because of that the client
            // needs to get those docs again from the new node.

            for (const command of this._commands) {
                delete command.headers[HEADERS.IF_NONE_MATCH];
            }
        }
    }

    private static _mapToLocalObject(json: ServerCasing<ServerResponse<GetResponse>>): any {
        // convert from Pascal to camel on top level only
        const item: any = {};
        for (const [key, value] of Object.entries(json)) {
            item[ObjectUtil.camelCase(key)] = value;
        }

        item.result = item.result ? JSON.stringify(item.result) : null;
        return item;
    }
}

class Cached implements IDisposable {
    private readonly _size: number;

    public values: [ReleaseCacheItem, string][];

    public constructor(size: number) {
        this._size = size;
        this.values = new Array(size);
    }

    dispose(): void {
        if (!this.values) {
            return;
        }

        this.values = null;
    }
}
