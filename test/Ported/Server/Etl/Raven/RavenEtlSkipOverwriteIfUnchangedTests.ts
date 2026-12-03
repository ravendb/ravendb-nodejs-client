import {
    AddEtlOperation,
    GetDatabaseRecordOperation,
    IDocumentStore,
    PutConnectionStringOperation,
    RavenConnectionString,
    RavenEtlConfiguration,
    Transformation
} from "../../../../../src/index.js";
import { disposeTestDocumentStore, RavenTestContext, testContext } from "../../../../Utils/TestUtil.js";
import { assertThat } from "../../../../Utils/AssertExtensions.js";
import { User } from "../../../../Assets/Entities.js";
import { ReplicationTestContext } from "../../../../Utils/ReplicationTestContext.js";

(RavenTestContext.isPullRequest || !RavenTestContext.isRavenDbServerVersion("7.2") ? describe.skip : describe)(
    `${RavenTestContext.isPullRequest ? "[Skipped on PR] " : ""}` +
    "RavenEtlSkipOverwriteIfUnchangedTests", function () {

    let src: IDocumentStore;
    let dst: IDocumentStore;
    let replication: ReplicationTestContext;

    beforeEach(async function () {
        src = await testContext.getDocumentStore();
        dst = await testContext.getDocumentStore();
        replication = new ReplicationTestContext();
    });

    afterEach(async () => {
        await disposeTestDocumentStore(src);
        await disposeTestDocumentStore(dst);
    });

    it("stores skipOverwriteIfUnchanged in the database record", async () => {
        await addEtl(src, dst, true);

        const record = await src.maintenance.server.send(new GetDatabaseRecordOperation(src.database));
        assertThat(record.ravenEtls[0].skipOverwriteIfUnchanged)
            .isTrue();
    });

    for (const skipOverwriteIfUnchanged of [true, false]) {
        it(`shouldNotRewriteDestinationDocumentWhenTransformedResultIsUnchanged (${skipOverwriteIfUnchanged})`, async () => {
            await addEtl(src, dst, skipOverwriteIfUnchanged);

            {
                const session = src.openSession();
                await session.store(Object.assign(new User(), { name: "Joe", age: 30 }), "users/1");
                await session.saveChanges();
            }

            assertThat(await replication.waitForDocumentToReplicate(dst, "users/1", 15_000, User))
                .isNotNull();
            const initial = await getChangeVector(dst);

            // age isn't loaded by the script, so the transformed result is identical
            await updateUser(src, user => user.age = 31);
            await waitForEtlMarker(src, dst, replication, "users/2");
            const afterUnloadedChange = await getChangeVector(dst);

            if (skipOverwriteIfUnchanged) {
                assertThat(afterUnloadedChange)
                    .isEqualTo(initial);
            } else {
                assertThat(afterUnloadedChange)
                    .isNotEqualTo(initial);
            }

            // name is loaded by the script, so the destination must be updated in both modes
            await updateUser(src, user => user.name = "Doe");
            await waitForEtlMarker(src, dst, replication, "users/3");
            const afterLoadedChange = await getChangeVector(dst);

            assertThat(afterLoadedChange)
                .isNotEqualTo(afterUnloadedChange);

            const session = dst.openSession();
            const user = await session.load("users/1", User);
            assertThat(user.name)
                .isEqualTo("Doe");
        });
    }
});

async function addEtl(src: IDocumentStore, dst: IDocumentStore, skipOverwriteIfUnchanged: boolean) {
    const connectionString = new RavenConnectionString();
    connectionString.name = "toDst";
    connectionString.database = dst.database;
    connectionString.topologyDiscoveryUrls = [ ...dst.urls ];
    await src.maintenance.send(new PutConnectionStringOperation(connectionString));

    const transformation: Transformation = {
        name: "Users",
        collections: ["Users"],
        script: "loadToUsers({ name: this.name });"
    };

    const configuration = Object.assign(new RavenEtlConfiguration(), {
        name: "etlToDst",
        connectionStringName: "toDst",
        skipOverwriteIfUnchanged,
        transforms: [ transformation ]
    } as Partial<RavenEtlConfiguration>);

    await src.maintenance.send(new AddEtlOperation(configuration));
}

async function updateUser(store: IDocumentStore, update: (user: User) => void) {
    const session = store.openSession();
    const user = await session.load("users/1", User);
    update(user);
    await session.saveChanges();
}

// ETL processes documents in etag order, so once a document stored later arrives, the earlier update was processed
async function waitForEtlMarker(src: IDocumentStore, dst: IDocumentStore, replication: ReplicationTestContext, id: string) {
    const session = src.openSession();
    await session.store(Object.assign(new User(), { name: "marker" }), id);
    await session.saveChanges();

    assertThat(await replication.waitForDocumentToReplicate(dst, id, 15_000, User))
        .isNotNull();
}

async function getChangeVector(store: IDocumentStore): Promise<string> {
    const session = store.openSession({ noCaching: true });
    const user = await session.load("users/1", User);
    return session.advanced.getChangeVectorFor(user);
}
