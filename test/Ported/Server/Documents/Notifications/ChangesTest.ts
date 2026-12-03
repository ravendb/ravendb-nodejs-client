
import assert from "node:assert"
import { randomUUID } from "node:crypto";
import { testContext, disposeTestDocumentStore } from "../../../../Utils/TestUtil.js";

import {
    IDocumentStore,
    CreateDatabaseOperation, DeleteDatabasesOperation,
    SetIndexesPriorityOperation, GetStatisticsOperation,
    DocumentChange, IndexChange, AbstractJavaScriptIndexCreationTask
} from "../../../../../src/index.js";
import { Order, User } from "../../../../Assets/Entities.js";
import { AsyncQueue } from "../../../../Utils/AsyncQueue.js";
import { throwError } from "../../../../../src/Exceptions/index.js";

describe("ChangesTest", function () {

    let store: IDocumentStore;

    beforeEach(async function () {
        store = await testContext.getDocumentStore();
    });

    afterEach(async () =>
        await disposeTestDocumentStore(store));

    it("can obtain single document changes", async () => {

        const changesList = new AsyncQueue<DocumentChange>();

        const changes = store.changes();
        await changes.ensureConnectedNow();

        const observable = changes.forDocument("users/1");
        await observable.ensureSubscribedNow();

        const handler = (change: DocumentChange) => changesList.push(change);

        const errPromise = new Promise((_, reject) => {
            observable.on("error", err => {
                reject(err);
            });
        });

        await Promise.race([ errPromise, actAndAssert() ]);

        async function actAndAssert() {
            try {
                observable.on("data", handler);

                {
                    const session = store.openSession();
                    const user = new User();
                    await session.store(user, "users/1");
                    await session.saveChanges();
                }

                const documentChange = await changesList.poll(2000);
                assert.ok(documentChange);

                assert.strictEqual(documentChange.id, "users/1");
                assert.strictEqual(documentChange.collectionName, "Users");
                assert.strictEqual(documentChange.type, "Put");

                try {
                    await changesList.poll(100);
                    assert.fail("Should have thrown");
                } catch (err) {
                    assert.strictEqual(err.name, "TimeoutException");
                }
            } finally {
                observable.off("data", handler);
            }

            // at this point we should be unsubscribed from changes on 'users/1'

            {
                const session = store.openSession();
                const user = new User();
                user.name = "another name";
                await session.store(user, "users/1");
                await session.saveChanges();
            }

            // it should be empty as we destroyed subscription
            try {
                await changesList.poll(100);
                assert.fail("Should have thrown");
            } catch (err) {
                assert.strictEqual(err.name, "TimeoutException");
            }
        }
    });

    it("can obtain all documents changes", async () => {
        const changesList = new AsyncQueue<DocumentChange>();

        const changes = store.changes();
        await changes.ensureConnectedNow();

        const observable = changes.forAllDocuments();
        await observable.ensureSubscribedNow();

        const handler = (change: DocumentChange) => changesList.push(change);

        const errPromise = new Promise((_, reject) => {
            observable.on("error", err => {
                reject(err);
            });
        });

        await Promise.race([errPromise, actAndAssert()]);

        async function actAndAssert() {
            try {
                observable.on("data", handler);
                observable.on("error", e => throwError("InvalidOperationException", e.message));

                {
                    const session = store.openSession();
                    const user = new User();
                    await session.store(user, "users/1");
                    await session.saveChanges();
                }

                const documentChange = await changesList.poll(1000);
                assert.ok(documentChange);
                assert.strictEqual(documentChange.id, "users/1");
                assert.strictEqual(documentChange.type, "Put");

                try {
                    await changesList.poll(100);
                    assert.fail("Should have thrown");
                } catch (err) {
                    assert.strictEqual(err.name, "TimeoutException");
                }
            } finally {
                observable.off("data", handler);
            }

            // at this point we should be unsubscribed from changes on 'users/1'

            {
                const session = store.openSession();
                const user = new User();
                user.name = "another name";
                await session.store(user, "users/1");
                await session.saveChanges();
            }

            // it should be empty as we destroyed subscription
            try {
                await changesList.poll(100);
                assert.fail("Should have thrown");
            } catch (err) {
                assert.strictEqual(err.name, "TimeoutException");
            }
        }
    });

    class UsersByName extends AbstractJavaScriptIndexCreationTask<User, { name: string, count: number }> {
        constructor() {
            super();

            this.map(User, c => {
                return {
                    name: c.name,
                    count: 1
                }
            });

            this.reduce(result => result.groupBy(x => x.name).aggregate(g => {
                return {
                    name: g.key,
                    count: g.values.reduce((a, b) => a + b.count, 0)
                }
            }));
        }
    }

    it("can obtain single index changes", async () => {
        const changesList = new AsyncQueue<IndexChange>();

        await store.executeIndex(new UsersByName());

        const changes = store.changes();
        await changes.ensureConnectedNow();

        const observable = changes.forIndex(new UsersByName().getIndexName());
        await observable.ensureSubscribedNow();

        const handler = (change: IndexChange) => changesList.push(change);

        const errPromise = new Promise((_, reject) => {
            observable.on("error", err => {
                reject(err);
            });
        });

        await Promise.race([errPromise, actAndAssert()]);

        async function actAndAssert() {
            try {
                observable.on("data", handler);

                const operation = new SetIndexesPriorityOperation(new UsersByName().getIndexName(), "Low");
                await store.maintenance.send(operation);

                const indexChange = await changesList.poll(2000);
                assert.ok(indexChange);

                assert.strictEqual(indexChange.name, new UsersByName().getIndexName());
            } finally {
                observable.off("data", handler);
            }
        }
    });

    it("can obtain all index changes", async () => {
        const changesList = new AsyncQueue<IndexChange>();

        await store.executeIndex(new UsersByName());

        const changes = store.changes();
        await changes.ensureConnectedNow();

        const observable = changes.forAllIndexes();
        await observable.ensureSubscribedNow();

        const handler = (change: IndexChange) => changesList.push(change);

        const errPromise = new Promise((_, reject) => {
            observable.on("error", err => {
                reject(err);
            });
        });

        await Promise.race([errPromise, actAndAssert()]);

        async function actAndAssert() {
            try {
                observable.on("data", handler);

                const operation = new SetIndexesPriorityOperation(new UsersByName().getIndexName(), "Low");
                await store.maintenance.send(operation);

                const indexChange = await changesList.poll(2000);
                assert.ok(indexChange);

                assert.strictEqual(indexChange.name, new UsersByName().getIndexName());
            } finally {
                observable.off("data", handler);
            }
        }
    });

    it("can obtain notification about documents starting with", async () => {
        const changesList = new AsyncQueue<DocumentChange>();

        const changes = store.changes();
        await changes.ensureConnectedNow();

        const observable = changes.forDocumentsStartingWith("users/");
        await observable.ensureSubscribedNow();

        const handler = (change: DocumentChange) => changesList.push(change);

        const errPromise = new Promise((_, reject) => {
            observable.on("error", err => {
                reject(err);
            });
        });

        await Promise.race([errPromise, actAndAssert()]);

        async function actAndAssert() {
            try {
                observable.on("data", handler);

                {
                    const session = store.openSession();
                    const user = new User();
                    await session.store(user, "users/1");
                    await session.saveChanges();
                }

                {
                    const session = store.openSession();
                    const user = new User();
                    await session.store(user, "differentDocumentPrefix/1");
                    await session.saveChanges();
                }

                {
                    const session = store.openSession();
                    const user = new User();
                    await session.store(user, "users/2");
                    await session.saveChanges();
                }

                let documentChange = await changesList.poll(2000);
                assert.ok(documentChange);
                assert.strictEqual(documentChange.id, "users/1");

                documentChange = await changesList.poll(2000);
                assert.ok(documentChange);
                assert.strictEqual(documentChange.id, "users/2");
            } finally {
                observable.off("data", handler);
            }
        }
    });

    it("can obtain notification about documents in collection", async () => {
        const changesList = new AsyncQueue<DocumentChange>();

        const changes = store.changes();
        await changes.ensureConnectedNow();

        const observable = changes.forDocumentsInCollection("users");
        await observable.ensureSubscribedNow();

        const handler = (change: DocumentChange) => changesList.push(change);

        const errPromise = new Promise((_, reject) => {
            observable.on("error", err => {
                reject(err);
            });
        });

        await Promise.race([errPromise, actAndAssert()]);

        async function actAndAssert() {
            try {
                observable.on("data", handler);

                {
                    const session = store.openSession();
                    const user = new User();
                    await session.store(user, "users/1");
                    await session.saveChanges();
                }

                {
                    const session = store.openSession();
                    const order = new Order();
                    await session.store(order, "orders/1");
                    await session.saveChanges();
                }

                {
                    const session = store.openSession();
                    const user = new User();
                    await session.store(user, "users/2");
                    await session.saveChanges();
                }

                let documentChange = await changesList.poll(2000);
                assert.ok(documentChange);
                assert.strictEqual(documentChange.id, "users/1");

                documentChange = await changesList.poll(2000);
                assert.ok(documentChange);
                assert.strictEqual(documentChange.id, "users/2");
            } finally {
                observable.off("data", handler);
            }
        }
    });

    it("reports server errors as Error instances", async () => {
        const changes = store.changes();
        await changes.ensureConnectedNow();

        const error = new Promise<Error>(resolve => changes.on("error", resolve));
        await (changes as any)._processChanges(JSON.stringify([{ Type: "Error", Exception: "System.Exception: boom" }]));

        const received = await error;
        assert.ok(received instanceof Error);
        assert.strictEqual(received.message, "System.Exception: boom");
    });

    it("doesn't crush the server if listening on non existing database", async () => {
        const changesList = new AsyncQueue<DocumentChange>();

        const changes = store.changes("no_such_db");
        changes.on("error", () => {
            // we ignore that since it will throw 2 lines below
        });
        try {
            await changes.ensureConnectedNow();
            assert.fail("Should have thrown.");
        } catch (err) {
            assert.strictEqual(err.name, "DatabaseDoesNotExistException");
        }

        await store.maintenance.send(new GetStatisticsOperation());
    });

    it("disposes changes of a deleted database that has no error handler", async () => {
        const databaseName = store.database + randomUUID();
        await store.maintenance.server.send(new CreateDatabaseOperation({ databaseName }));

        try {
            const changes = store.changes(databaseName);
            const documents = changes.forAllDocuments();
            documents.on("data", () => {});
            await documents.ensureSubscribedNow();

            await store.maintenance.server.send(new DeleteDatabasesOperation({
                databaseNames: [databaseName], hardDelete: true
            }));

            assert.ok(await testContext.waitForValue(async () => store.changes(databaseName) !== changes, true));
        } finally {
            await store.maintenance.server.send(new DeleteDatabasesOperation({
                databaseNames: [databaseName], hardDelete: true
            }));
        }
    });

    it("cacheIsUpdatedAfterInitialFailure", async () => {
        const newDatabaseName = store.database + randomUUID();
        const oldName = "Grisha";
        const newName = "Grisha Kotler";
        const forever = Number.MAX_SAFE_INTEGER;

        const enterAggressiveCache = async () => {
            try {
                await store.aggressivelyCacheFor(forever, { database: newDatabaseName }, () => {});
                return false;
            } catch (err) {
                assert.strictEqual(err.name, "DatabaseDoesNotExistException");
                return true;
            }
        };

        const loadNameCached = () => store.aggressivelyCacheFor(forever, { database: newDatabaseName }, async () => {
            const loaded = await store.openSession(newDatabaseName).load("users/1", User);
            return loaded.name;
        });

        const storeUser = async (name: string) => {
            const session = store.openSession(newDatabaseName);
            await session.store(Object.assign(new User(), { name }), "users/1");
            await session.saveChanges();
        };

        assert.ok(await enterAggressiveCache());

        await store.maintenance.server.send(new CreateDatabaseOperation({ databaseName: newDatabaseName }));
        try {
            await storeUser(oldName);
            assert.strictEqual(await loadNameCached(), oldName);

            {
                const session = store.openSession(newDatabaseName);
                const loaded = await session.load("users/1", User);
                loaded.name = newName;
                await session.saveChanges();
            }

            assert.strictEqual(await testContext.waitForValue(loadNameCached, newName), newName);

            await store.maintenance.server.send(new DeleteDatabasesOperation({
                databaseNames: [newDatabaseName], hardDelete: true
            }));

            assert.ok(await testContext.waitForValue(enterAggressiveCache, true));

            await store.maintenance.server.send(new CreateDatabaseOperation({ databaseName: newDatabaseName }));
            await storeUser(oldName);

            assert.strictEqual(await testContext.waitForValue(loadNameCached, oldName), oldName);
        } finally {
            await store.maintenance.server.send(new DeleteDatabasesOperation({
                databaseNames: [newDatabaseName], hardDelete: true
            }));
        }
    });
});
