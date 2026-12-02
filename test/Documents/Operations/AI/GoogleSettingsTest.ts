import assert from "node:assert";
import {
    AiConnectionString,
    AiSettingsCompareDifferences,
    AzureOpenAiSettings,
    GetConnectionStringsOperation,
    GoogleSettings,
    IDocumentStore,
    OpenAiSettings,
    PutConnectionStringOperation
} from "../../../../src/index.js";
import { disposeTestDocumentStore, RavenTestContext, testContext } from "../../../Utils/TestUtil.js";

describe("GoogleSettings", () => {
    describe("validation", () => {
        it("should accept settings without an endpoint", () => {
            const errors: string[] = [];
            new GoogleSettings("gemini-model", "key").validate(errors);
            assert.deepStrictEqual(errors, []);
        });

        it("should reject negative temperature", () => {
            const errors: string[] = [];
            new GoogleSettings("gemini-model", "key", undefined, undefined, undefined, -1).validate(errors);
            assert.ok(errors.some(e => e.includes("temperature")));
        });

        it("should keep requiring an endpoint for OpenAI and Azure OpenAI", () => {
            const openAiErrors: string[] = [];
            new OpenAiSettings("key", "", "model").validate(openAiErrors);
            assert.ok(openAiErrors.some(e => e.includes("endpoint")));

            const azureErrors: string[] = [];
            new AzureOpenAiSettings("key", "", "model", "deployment").validate(azureErrors);
            assert.ok(azureErrors.some(e => e.includes("endpoint")));
        });
    });

    describe("getBaseEndpointUri", () => {
        it("should use the Google endpoint when none is set", () => {
            assert.strictEqual(new GoogleSettings("model", "key").getBaseEndpointUri(), "https://generativelanguage.googleapis.com/");
        });

        it("should keep a custom endpoint", () => {
            assert.strictEqual(new GoogleSettings("model", "key", "https://proxy.example.com/google").getBaseEndpointUri(), "https://proxy.example.com/google/");
        });
    });

    describe("compare", () => {
        it("should report the changed settings", () => {
            const settings = new GoogleSettings("model", "key");
            const withPromptCache = Object.assign(new GoogleSettings("model", "key"), { enablePromptCache: true });

            assert.strictEqual(settings.compare(new GoogleSettings("model", "key")), AiSettingsCompareDifferences.None);
            assert.strictEqual(settings.compare(new GoogleSettings("model", "key", "https://proxy.example.com")), AiSettingsCompareDifferences.EndpointConfiguration);
            assert.strictEqual(settings.compare(new GoogleSettings("model", "key", undefined, "V1_Beta")), AiSettingsCompareDifferences.ModelArchitecture);
            assert.strictEqual(settings.compare(new GoogleSettings("model", "key", undefined, undefined, undefined, 0.5)), AiSettingsCompareDifferences.EndpointConfiguration);
            assert.strictEqual(settings.compare(withPromptCache), AiSettingsCompareDifferences.EndpointConfiguration);
        });
    });

    (RavenTestContext.isRavenDbServerVersion("7.2") ? describe : describe.skip)("connection string", () => {
        let store: IDocumentStore;

        beforeEach(async function () {
            store = await testContext.getDocumentStore();
        });

        afterEach(async () =>
            await disposeTestDocumentStore(store));

        it("should round-trip endpoint, temperature and enablePromptCache", async () => {
            const googleSettings = new GoogleSettings("gemini-model", "key", "https://proxy.example.com/google", "V1_Beta", undefined, 0.3);
            googleSettings.enablePromptCache = false;

            await store.maintenance.send(new PutConnectionStringOperation(Object.assign(new AiConnectionString(), {
                name: "google-chat",
                modelType: "Chat",
                googleSettings
            })));

            const { aiConnectionStrings } = await store.maintenance.send(new GetConnectionStringsOperation());
            const retrieved = aiConnectionStrings["google-chat"].googleSettings;

            assert.strictEqual(retrieved.endpoint, "https://proxy.example.com/google");
            assert.strictEqual(retrieved.aiVersion, "V1_Beta");
            assert.strictEqual(retrieved.temperature, 0.3);
            assert.strictEqual(retrieved.enablePromptCache, false);
        });
    });
});
