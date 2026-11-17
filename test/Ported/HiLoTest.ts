import { User } from "../Assets/Entities.js";
import assert from "node:assert"
import { testContext, disposeTestDocumentStore } from "../Utils/TestUtil.js";

import {
    HiloIdGenerator,
    DocumentStore, MultiDatabaseHiLoIdGenerator,
} from "../../src/index.js";
import { ArrayUtil } from "../../src/Utility/ArrayUtil.js";
import { assertThat, assertThrows } from "../Utils/AssertExtensions.js";

describe("HiLo", function () {

    class HiloDoc {
        public Max: number;
    }

    class Product {
        public productName: string;
    }

    let store: DocumentStore;

    beforeEach(async function () {
        store = await testContext.getDocumentStore();
    });

    afterEach(async () =>
        await disposeTestDocumentStore(store));

    it("does not get another range, when doing parallel requests", async () => {
        const users = ArrayUtil.range(32, i => Object.assign(new User(), { name: "user" + i }));
        const storeOps = users.map(async x => {
            const session = store.openSession();
            await session.store(x);
            await session.saveChanges();
        });
        await Promise.all(storeOps);

        const userIds = users.map(x => x.id);
        assert.strictEqual(new Set(userIds).size, userIds.length, `Ids are not unique: ${userIds}`);

        for (const numericPart of userIds
            .map(id => id.split("/")[1])) {
                assert.ok(Number.parseInt(numericPart, 10) < 33,
                    "Obtained ids should be less than 33, though they are:" + users.map(x => x.id).toString());
            }

    });

    it("picks up where it left off", async () => {
        const store1 = await testContext.getDocumentStore("hilo_continues");
        try {
            const users = ArrayUtil.range(10, i => Object.assign(new User(), { name: "user" + i }));
            const storeOps = users.map(async x => {
                const session = store1.openSession();
                await session.store(x);
                await session.saveChanges();
            });
            await Promise.all(storeOps);
            await store1["_multiDbHiLo"].returnUnusedRange();

            const store2 = await testContext.getDocumentStore();
            try {
                const session = store2.openSession(store1.database);
                const newUser = Object.assign(new User(), { name: "new" });
                await session.store(newUser);
                await session.saveChanges();
                assert.strictEqual(newUser.id, "users/11-A");
            } finally {
                store2.dispose();
            }
        } finally {
            store1.dispose();
        }

    });

    it("hiLoKeyGenerator_hangs_when_aggressive_caching_enabled", async () => {
        await store.aggressivelyCache(async () => {
            const hiLoKeyGenerator = new HiloIdGenerator("users", store, store.database, "/");
            assertThat(await getNextId(hiLoKeyGenerator)).isEqualTo(1);
            assertThat(await getNextId(hiLoKeyGenerator)).isEqualTo(2);
        });
    });

    it("hiLoKeyGenerator_hangs_when_aggressive_caching_enabled_on_other_documentstore", async () => {
        const otherStore = await testContext.getDocumentStore();
        try {
            // the other store is never used, aggressive caching is only enabled on it
            await otherStore.aggressivelyCache(async () => {
                const hiLoKeyGenerator = new HiloIdGenerator("users", store, store.database, "/");
                assertThat(await getNextId(hiLoKeyGenerator)).isEqualTo(1);
                assertThat(await getNextId(hiLoKeyGenerator)).isEqualTo(2);
            });
        } finally {
            await disposeTestDocumentStore(otherStore);
        }
    });

    it("cannot go down", async () => {
        const session = store.openSession();
        const hiloDoc: HiloDoc = Object.assign(new HiloDoc(), { Max: 32 });

        await session.store(hiloDoc, "Raven/Hilo/users");
        await session.saveChanges();

        const hiLoKeyGenerator = new HiloIdGenerator("users", store, store.database,"/");
        const ids = [];
        ids.push(await getNextId(hiLoKeyGenerator));

        hiloDoc.Max = 12;
        await session.store(hiloDoc, "Raven/Hilo/users", {
            changeVector: null
        });
        await session.saveChanges();
        for (let i = 0; i < 128; i++) {
            const nextId = await getNextId(hiLoKeyGenerator);
            assert.ok(!ids.includes(nextId));
            ids.push(nextId);
        }

        assert.strictEqual(new Set(ids).size, ids.length);

    });

    it("can operate with multiple DBs", async () => {
        const session = store.openSession();
        const hiloDoc: HiloDoc = Object.assign(new HiloDoc(), { Max: 64 });

        await session.store(hiloDoc, "Raven/Hilo/users");

        const productsHilo = Object.assign(new HiloDoc(), { Max: 128 });
        await session.store(productsHilo, "Raven/Hilo/products");

        await session.saveChanges();

        const multiDbHilo = new MultiDatabaseHiLoIdGenerator(store as DocumentStore);
        let generatedDocumentKey = await multiDbHilo.generateDocumentId(null, new User());
        assert.strictEqual(generatedDocumentKey, "users/65-A");

        generatedDocumentKey = await multiDbHilo.generateDocumentId(null, new Product());
        assert.strictEqual(generatedDocumentKey, "products/129-A");
    });

    it("capacity should double", async () => {
        const hiLoIdGenerator = new HiloIdGenerator("users", store, store.database, "/");

        {
            const session = store.openSession();
            const hiloDoc: HiloDoc = Object.assign(new HiloDoc(), { Max: 64 });
            await session.store(hiloDoc, "Raven/Hilo/users");
            await session.saveChanges();

            for (let i = 0; i < 32; i++) {
                await hiLoIdGenerator.generateDocumentId(new User());
            }
        }

        {
            const session = store.openSession();
            const hiloDoc = await session.load<HiloDoc>("Raven/Hilo/users");
            assert.strictEqual(hiloDoc.Max, 96);
            assert.strictEqual(hiloDoc.constructor, HiloDoc); // should take type from @metadata

            await hiLoIdGenerator.generateDocumentId(new User());
        }

        {
            const session = store.openSession();
            const hiloDoc = await session.load<HiloDoc>("Raven/Hilo/users");
            assert.strictEqual(hiloDoc.Max, 160);
            assert.strictEqual(hiloDoc.constructor, HiloDoc);
        }
    });

    it("returns unused range on dispose", async () => {

        let newStore = new DocumentStore(store.urls, store.database);
        newStore.initialize();

        {
            const session = newStore.openSession();
            const hiloDoc: HiloDoc = Object.assign(new HiloDoc(), { Max: 32 });
            await session.store(hiloDoc, "Raven/Hilo/users");
            await session.saveChanges();

            await session.store(new User());
            await session.store(new User());
            await session.saveChanges();
        }

        async function waitForStoreDisposeFinish(store) {
            return new Promise<void>((resolve) =>
                store.once("afterDispose", (handledCallback) => {
                    handledCallback(); 
                    resolve();
                }));
        }

        newStore.dispose(); // on document store dispose(), hilo-return should be called

        await waitForStoreDisposeFinish(newStore);

        newStore = new DocumentStore(store.urls, store.database);
        newStore.initialize();

        {
            const session = newStore.openSession();
            const hiloDoc = await session.load<HiloDoc>("Raven/Hilo/users", HiloDoc);
            assert.strictEqual(hiloDoc.Max, 34);
            assert.strictEqual(hiloDoc.constructor, HiloDoc); // should take type from @metadata
        }

        newStore.dispose();
    });

    it("does not get another range when doing parallel requests", async () => {
        const parallelLevel = 32;
        const users = Array.from(new Array(parallelLevel).keys()).map(x => new User());

        const tasks = Array.from(new Array(parallelLevel).keys()).map(async i => {
            const user = users[i];
            const session = store.openSession();
            await session.store(user);
            await session.saveChanges();
        });

        await Promise.all(tasks);

        for (const numericPart of users
            .map(x => x.id)
            .map(id => id.split("/")[1])
            .map(x => x.split("-")[0])) {
                assert.ok(numericPart);
                assert.ok(Number.parseInt(numericPart, 10) < 33);
            }
    });

    it("does get another range when gets over max and leaves no gaps", async () => {
        const parallelLevel = 40;
        const users = Array.from(new Array(parallelLevel).keys()).map(x => new User());

        const tasks = Array.from(new Array(parallelLevel).keys()).map(async i => {
            const user = users[i];
            const session = store.openSession();
            await session.store(user);
            await session.saveChanges();
        });

        await Promise.all(tasks);

        const idNumbers = users
            .map(x => x.id)
            .map(id => id.split("/")[1])
            .map(x => Number.parseInt(x.split("-")[0], 10));
        
        assert.strictEqual(idNumbers.length, 40);

        idNumbers.sort((a, b) => a > b ? 1 : -1);

        for (let i = 1; i <= 40; i++) {
            assert.strictEqual(idNumbers[i - 1], i);
        }
    });

    it("generate_HiLo_Ids", async () => {
        const multiDbHiLo = new MultiDatabaseHiLoIdGenerator(store);

        const usersIds = new Map<number, boolean>();
        const productsIds = new Map<number, boolean>();

        const count = 10;
        const tasks: Promise<void>[] = [];

        for (let i = 0; i < count; i++) {
            const func = async () => {
                let id = await multiDbHiLo.generateNextIdFor(null, "Users");

                assertThat(usersIds.has(id))
                    .isFalse();
                usersIds.set(id, true);

                id = await multiDbHiLo.generateNextIdFor(null, "Products");
                assertThat(productsIds.has(id))
                    .isFalse();
                productsIds.set(id, true);
            };
            tasks.push(func());
        }

        await Promise.all(tasks);

        assertThat(usersIds)
            .hasSize(count);
        assertThat(productsIds)
            .hasSize(count);

        tasks.length = 0;

        const task = async () => {
            let id = await multiDbHiLo.generateNextIdFor(null, "Users");

            assertThat(usersIds.has(id))
                .isFalse();
            usersIds.set(id, true);

            id = await store.hiLoIdGenerator.generateNextIdFor(null, "Products");
            assertThat(productsIds.has(id))
                .isFalse();
            productsIds.set(id, true);

            id = await store.hiLoIdGenerator.generateNextIdFor(null, User);
            assertThat(usersIds.has(id))
                .isFalse();
            usersIds.set(id, true);

            id = await store.hiLoIdGenerator.generateNextIdFor(null, new Product());
            assertThat(productsIds.has(id))
                .isFalse();
            productsIds.set(id, true);

            id = await store.hiLoIdGenerator.generateNextIdFor(null, new User());
            assertThat(usersIds.has(id))
                .isFalse();
            usersIds.set(id, true);

            id = await store.hiLoIdGenerator.generateNextIdFor(null, Product);
            assertThat(productsIds.has(id))
                .isFalse();
            productsIds.set(id, true);
        }


        for (let i = 0; i < count; i++) {
            tasks.push(task());
        }

        await Promise.all(tasks);

        assertThat(usersIds)
            .hasSize(count * 4);
        assertThat(productsIds)
            .hasSize(count * 4);
    });

    it("saveChanges after store dispose should throw", async () => {
        const disposedStore = await testContext.getDocumentStore();
        {
            const session = disposedStore.openSession();
            await session.store(new User());
            await session.saveChanges();
        }

        const session = disposedStore.openSession();
        await session.store(new User());

        await disposeTestDocumentStore(disposedStore);

        await session.store(new User());
        await assertThrows(() => session.saveChanges(), err => {
            assertThat(err.name).isEqualTo("InvalidOperationException");
            assertThat(err.message).contains("document store has already been disposed");
        });
    });

});

async function getNextId(idGenerator: HiloIdGenerator) {
    const nextId = await idGenerator.getNextId();
    return nextId.id;

}