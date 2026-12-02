import { OpenAiBaseSettings } from "./OpenAiBaseSettings.js";
import { AbstractAiSettings } from "./AbstractAiSettings.js";
import { AiSettingsCompareDifferences } from "../AiSettingsCompareDifferences.js";
import { StringUtil } from "../../../../../Utility/StringUtil.js";

/**
 * Represents the version of the Google AI API.
 */
export type GoogleAIVersion =
    | "V1"
    | "V1_Beta";

const GOOGLE_BASE_URI = "https://generativelanguage.googleapis.com/";

/**
 * Settings for Google AI service.
 */
export class GoogleSettings extends OpenAiBaseSettings {
    /**
     * The version of Google AI to use.
     */
    public aiVersion?: GoogleAIVersion;

    public constructor(
        model: string,
        apiKey: string,
        endpoint?: string,
        aiVersion?: GoogleAIVersion,
        dimensions?: number,
        temperature?: number
    ) {
        super(apiKey, endpoint, model, dimensions, temperature);
        this.aiVersion = aiVersion;
    }

    public getBaseEndpointUri(): string {
        if (StringUtil.isNullOrEmpty(this.endpoint)) {
            return GOOGLE_BASE_URI;
        }

        return super.getBaseEndpointUri();
    }

    public compare(other: AbstractAiSettings): AiSettingsCompareDifferences {
        if (!(other instanceof GoogleSettings)) {
            return AiSettingsCompareDifferences.All;
        }

        let differences = super.compare(other);

        if (this.aiVersion !== other.aiVersion) {
            differences |= AiSettingsCompareDifferences.ModelArchitecture;
        }

        return differences;
    }
}
