import { RavenCommand } from "../../Http/RavenCommand.js";
import { IRaftCommand } from "../../Http/IRaftCommand.js";
import { ServerNode } from "../../Http/ServerNode.js";
import { HttpRequestParameters } from "../../Primitives/Http.js";
import { RaftIdGenerator } from "../../Utility/RaftIdGenerator.js";
import { PrefixedShardingSetting } from "./PrefixedShardingSetting.js";

export type PrefixedShardingMethod = "PUT" | "POST" | "DELETE";

export class PrefixedShardingCommand extends RavenCommand<void> implements IRaftCommand {
    private readonly method: PrefixedShardingMethod;
    private readonly settings: Partial<PrefixedShardingSetting>;

    public constructor(method: PrefixedShardingMethod, settings: Partial<PrefixedShardingSetting>) {
        super();
        this.method = method;
        this.settings = settings;
    }

    public get isReadRequest(): boolean {
        return false;
    }

    public createRequest(node: ServerNode): HttpRequestParameters {
        return {
            uri: node.url + "/databases/" + node.database + "/admin/sharding/prefixed",
            method: this.method,
            headers: this._headers().typeAppJson().build(),
            body: this._serializer.serialize(this.settings)
        };
    }

    public getRaftUniqueRequestId(): string {
        return RaftIdGenerator.newId();
    }
}
