import { IDocumentStore } from "../../src/index.js";
import { disposeTestDocumentStore, testContext } from "../Utils/TestUtil.js";
import { assertThat, assertThrows } from "../Utils/AssertExtensions.js";
import { User } from "../Assets/Entities.js";
import { DatabaseChanges } from "../../src/Documents/Changes/DatabaseChanges.js";
import sinon from "sinon";

describe("AggressiveCachingScopeTest", function () {

    let store: IDocumentStore;

    beforeEach(async function () {
        store = await testContext.getDocumentStore();

        const session = store.openSession();
        await session.store(new User(), "users/1");
        await session.saveChanges();
    });

    afterEach(async () =>
        await disposeTestDocumentStore(store));

    function requests() {
        return store.getRequestExecutor().numberOfServerRequests;
    }

    async function load() {
        await store.openSession().load("users/1", User);
    }

    it("applies to the action and what it awaits, and returns its result", async () => {
        const result = await store.aggressivelyCacheFor(60_000, async () => {
            await load();
            const before = requests();
            await load();
            return requests() - before;
        });

        assertThat(result).isEqualTo(0);
    });

    it("does not leak to the caller after the action", async () => {
        await store.aggressivelyCacheFor(60_000, () => load());

        assertThat(store.getRequestExecutor().aggressiveCaching).isNull();
        const before = requests();
        await load();
        assertThat(requests() - before).isEqualTo(1);
    });

    it("does not apply to work running next to the action", async () => {
        await store.aggressivelyCacheFor(60_000, () => load());

        let outside: number;
        await Promise.all([
            store.aggressivelyCacheFor(60_000, () => load()),
            (async () => {
                const before = requests();
                await load();
                outside = requests() - before;
            })()
        ]);

        assertThat(outside).isGreaterThan(0);
    });

    it("disableAggressiveCaching turns it off inside an aggressive action", async () => {
        await store.aggressivelyCacheFor(60_000, async () => {
            await load();

            const before = requests();
            await store.disableAggressiveCaching(() => load());
            assertThat(requests() - before).isEqualTo(1);
        });
    });

    it("aggressivelyCache uses the conventions", async () => {
        const options = await store.aggressivelyCache(() => store.getRequestExecutor().aggressiveCaching);

        assertThat(options.duration).isEqualTo(store.conventions.aggressiveCache.duration);
        assertThat(options.mode).isEqualTo("TrackChanges");
    });

    it("does not serve a response cached before changes were tracked", async () => {
        await load();

        {
            const session = store.openSession();
            const user = await session.load("users/1", User);
            user.name = "changed";
            await session.saveChanges();
        }

        const name = await store.aggressivelyCache(async () => (await store.openSession().load("users/1", User)).name);

        assertThat(name).isEqualTo("changed");
    });

    it("runs lazy conditional loads inside an aggressive action", async () => {
        {
            const session = store.openSession();
            await session.store(new User(), "users/2");
            await session.saveChanges();
        }

        const session = store.openSession();
        await session.load("users/2", User);
        const user = await session.load("users/1", User);
        const changeVector = session.advanced.getChangeVectorFor(user);

        const alone = await store.aggressivelyCacheFor(60_000, () => store.openSession()
            .advanced.lazily.conditionalLoad("users/1", changeVector, User).getValue());

        assertThat(alone.entity).isNull();
        assertThat(alone.changeVector).isEqualTo(changeVector);

        const [other, conditional] = await store.aggressivelyCacheFor(60_000, async () => {
            const lazySession = store.openSession();
            const lazyOther = lazySession.advanced.lazily.load("users/2", User);
            const lazyConditional = lazySession.advanced.lazily.conditionalLoad("users/1", changeVector, User);
            await lazySession.advanced.eagerly.executeAllPendingLazyOperations();
            return [await lazyOther.getValue(), await lazyConditional.getValue()] as const;
        });

        assertThat(other).isNotNull();
        assertThat(conditional.entity).isNull();
        assertThat(conditional.changeVector).isEqualTo(changeVector);
    });

    it("rejects when the Changes API connection cannot be opened", async () => {
        const failure = new Error("WebSocket blocked");
        sinon.stub(DatabaseChanges, "createClientWebSocket").rejects(failure);

        try {
            await assertThrows(
                () => store.aggressivelyCache(() => load()),
                err => assertThat(err).isEqualTo(failure));
        } finally {
            sinon.restore();
        }

        assertThat(await store.aggressivelyCache(() => "connected")).isEqualTo("connected");
    });

    it("rejects a missing or negative duration", async () => {
        for (const duration of [undefined, Number.NaN, -1]) {
            await assertThrows(
                () => store.aggressivelyCacheFor(duration, () => load()),
                err => assertThat(err.name).isEqualTo("InvalidArgumentException"));
        }
    });

    it("rejects a missing action", async () => {
        await assertThrows(
            () => store.aggressivelyCacheFor(60_000, null),
            err => assertThat(err.name).isEqualTo("InvalidArgumentException"));
    });
});
