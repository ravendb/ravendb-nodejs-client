import assert from "node:assert";
import { IDocumentStore } from "../../../src/index.js";
import { disposeTestDocumentStore, testContext } from "../../Utils/TestUtil.js";

class Thing {
    public name: string;

    constructor() {
        this.name = "n";
    }
}

describe("Null node type does not dirty metadata", function () {

    let store: IDocumentStore;

    beforeEach(async function () {
        store = await testContext.getDocumentStore();
    });

    afterEach(async () =>
        await disposeTestDocumentStore(store));

    async function marker(id: string) {
        const session = store.openSession();
        const doc = await session.load(id);
        const metadata = session.advanced.getMetadataFor(doc);
        return {
            lastModified: metadata["@last-modified"] as string,
            changeVector: metadata["@change-vector"] as string,
            nodeType: metadata["Raven-Node-Type"] as string | null | undefined
        };
    }

    it("does not resave an unmodified plain object", async () => {
        {
            const session = store.openSession();
            await session.store({ name: "example" }, "example-doc");
            await session.saveChanges();
        }

        const before = await marker("example-doc");

        {
            const session = store.openSession();
            await session.load("example-doc");
            await session.saveChanges();
            await session.saveChanges();
        }

        const after = await marker("example-doc");
        assert.strictEqual(after.lastModified, before.lastModified);
        assert.strictEqual(after.changeVector, before.changeVector);
        assert.strictEqual(before.nodeType, undefined);
        assert.strictEqual(after.nodeType, undefined);
    });

    it("still stores Raven-Node-Type for a class instance", async () => {
        {
            const session = store.openSession();
            await session.store(new Thing(), "things/1");
            await session.saveChanges();
        }

        const before = await marker("things/1");
        assert.strictEqual(before.nodeType, "Thing");

        {
            const session = store.openSession();
            await session.load("things/1");
            await session.saveChanges();
            await session.saveChanges();
        }

        const after = await marker("things/1");
        assert.strictEqual(after.nodeType, "Thing");
        assert.strictEqual(after.lastModified, before.lastModified);
        assert.strictEqual(after.changeVector, before.changeVector);
    });
});
