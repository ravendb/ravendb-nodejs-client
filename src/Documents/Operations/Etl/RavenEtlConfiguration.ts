import { EtlConfiguration } from "./EtlConfiguration.js";
import { RavenConnectionString, EtlType } from "./ConnectionString.js";
import { DocumentConventions } from "../../Conventions/DocumentConventions.js";

export class RavenEtlConfiguration extends EtlConfiguration<RavenConnectionString> {
    public loadRequestTimeoutInSec: number;

    /**
     * When enabled, the destination keeps a document as-is if the transformed result equals what it already stores,
     * so its etag doesn't change and nothing downstream (indexes, subscriptions, revisions, replication, ETL) is triggered.
     *
     * Applies only when the script loads into the same collection as the source document (or there is no script).
     * Loads into a different collection, and scripts calling addAttachment, addCounter or addTimeSeries,
     * delete the destination document before putting it, so those documents are always rewritten.
     * Changes to `@collection`, `@expires`, `@refresh`, `@archive-at` and `@archived` metadata
     * are still written; changes to other `@`-prefixed metadata alone are not.
     */
    public skipOverwriteIfUnchanged?: boolean;

    public get etlType(): EtlType {
        return "Raven";
    }

    serialize(conventions: DocumentConventions): object {
        const result = super.serialize(conventions) as any;
        result.SkipOverwriteIfUnchanged = this.skipOverwriteIfUnchanged ?? false;
        result.EtlType = this.etlType;
        result.LoadRequestTimeoutInSec = this.loadRequestTimeoutInSec;
        return result;
    }
}