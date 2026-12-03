import { DatabaseConnectionState } from "../../src/Documents/Changes/DatabaseConnectionState.js";
import { ChangesObservable } from "../../src/Documents/Changes/ChangesObservable.js";
import { assertThat } from "../Utils/AssertExtensions.js";

describe("ChangesConnectionStateTest", function () {

    function newState() {
        return new DatabaseConnectionState(() => Promise.resolve(), () => Promise.resolve());
    }

    it("does not leave a failed first subscription as an unhandled rejection", async () => {
        const unhandled: unknown[] = [];
        const onUnhandled = (reason: unknown) => unhandled.push(reason);
        process.on("unhandledRejection", onUnhandled);

        try {
            newState().set(Promise.reject(new Error("closed before confirm")));
            await new Promise(resolve => setImmediate(resolve));
        } finally {
            process.off("unhandledRejection", onUnhandled);
        }

        assertThat(unhandled).hasSize(0);
    });

    it("still rejects ensureSubscribedNow when the first subscription fails", async () => {
        const state = newState();
        const failure = new Error("closed before confirm");
        const subscribed = state.ensureSubscribedNow();
        state.set(Promise.reject(failure));

        let error: unknown;
        try {
            await subscribed;
        } catch (e) {
            error = e;
        }

        assertThat(error).isEqualTo(failure);
    });

    it("can remove the same handlers twice", () => {
        const observable = new ChangesObservable<string, DatabaseConnectionState>("Document", newState(), () => true);
        const onData = () => {};
        const onError = () => {};
        observable.on("data", onData);
        observable.on("error", onError);

        for (let i = 0; i < 2; i++) {
            observable.off("data", onData);
            observable.off("error", onError);
        }
    });
});
