import {
    IDocumentStore,
    PutConnectionStringOperation,
    RavenConnectionString,
    AddEtlOperation,
    RavenEtlConfiguration,
    Transformation,
    GetOngoingTaskInfoOperation,
    OngoingTaskRavenEtl
} from "../../../../../src/index.js";
import { disposeTestDocumentStore, RavenTestContext, testContext } from "../../../../Utils/TestUtil.js";
import { assertThat } from "../../../../Utils/AssertExtensions.js";
import { User } from "../../../../Assets/Entities.js";
import { ReplicationTestContext } from "../../../../Utils/ReplicationTestContext.js";
import { Stopwatch } from "../../../../../src/Utility/Stopwatch.js";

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

    it("canSendSkipOverwriteIfUnchanged", async () => {
        const taskId = await addEtl(src, dst, true);

        const ongoingTask = await src.maintenance.send(
            new GetOngoingTaskInfoOperation(taskId, "RavenEtl")) as OngoingTaskRavenEtl;

        assertThat(ongoingTask.configuration.skipOverwriteIfUnchanged)
            .isTrue();
    });

    for (const skipOverwriteIfUnchanged of [true, false]) {
        it(`shouldNotRewriteDestinationDocumentWhenTransformedResultIsUnchanged (skipOverwriteIfUnchanged: ${skipOverwriteIfUnchanged})`, async () => {
            await storeUser(src, "users/1", "Joe", 30);

            await addEtl(src, dst, skipOverwriteIfUnchanged);

            assertThat(await replication.waitForDocumentToReplicate(dst, "users/1", 15_000, User))
                .isNotNull();
            const initial = await getChangeVector(dst, "users/1");

            // age isn't loaded by the script, so the transformed result is identical
            await updateUser(src, user => user.age = 31);

            // documents are sent in etag order, so the marker arriving means the update above was processed
            await storeUser(src, "users/2", "Marker", 1);
            assertThat(await replication.waitForDocumentToReplicate(dst, "users/2", 15_000, User))
                .isNotNull();

            const afterUnloadedChange = await getChangeVector(dst, "users/1");

            if (skipOverwriteIfUnchanged) {
                assertThat(afterUnloadedChange)
                    .isEqualTo(initial);
            } else {
                assertThat(afterUnloadedChange)
                    .isNotEqualTo(initial);
            }

            // name is loaded by the script, so the destination must be updated in both modes
            await updateUser(src, user => user.name = "Doe");
            await waitForName(dst, "users/1", "Doe");

            assertThat(await getChangeVector(dst, "users/1"))
                .isNotEqualTo(afterUnloadedChange);
        });
    }
});

async function addEtl(src: IDocumentStore, dst: IDocumentStore, skipOverwriteIfUnchanged: boolean): Promise<number> {
    const connectionString = new RavenConnectionString();
    connectionString.database = dst.database;
    connectionString.topologyDiscoveryUrls = [ ...dst.urls ];
    connectionString.name = "toDst";

    await src.maintenance.send(new PutConnectionStringOperation(connectionString));

    const etlConfiguration = Object.assign(new RavenEtlConfiguration(), {
        connectionStringName: "toDst",
        disabled: false,
        name: "etlToDst",
        skipOverwriteIfUnchanged
    } as Partial<RavenEtlConfiguration>);

    const transformation: Transformation = {
        applyToAllDocuments: false,
        collections: ["Users"],
        name: "Script #1",
        script: "loadToUsers({ name: this.name });"
    };

    etlConfiguration.transforms = [ transformation ];

    const result = await src.maintenance.send(new AddEtlOperation(etlConfiguration));
    return result.taskId;
}

async function storeUser(store: IDocumentStore, id: string, name: string, age: number) {
    const session = store.openSession();
    const user = new User();
    user.name = name;
    user.age = age;
    await session.store(user, id);
    await session.saveChanges();
}

async function updateUser(store: IDocumentStore, update: (user: User) => void) {
    const session = store.openSession();
    const user = await session.load("users/1", User);
    update(user);
    await session.saveChanges();
}

async function getChangeVector(store: IDocumentStore, id: string): Promise<string> {
    const session = store.openSession({ noCaching: true });
    const user = await session.load(id, User);
    return session.advanced.getChangeVectorFor(user);
}

async function waitForName(store: IDocumentStore, id: string, name: string) {
    const sw = Stopwatch.createStarted();

    while (sw.elapsed <= 15_000) {
        const session = store.openSession({ noCaching: true, noTracking: true });
        const user = await session.load(id, User);
        if (user?.name === name) {
            return;
        }

        await new Promise(resolve => setTimeout(resolve, 100));
    }

    throw new Error(`Document '${id}' did not get name '${name}' in time.`);
}
