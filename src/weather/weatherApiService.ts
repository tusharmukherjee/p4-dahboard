import { OAuthTokenRepository } from "../auth/oauthTokenRepository.js";

const PROVIDER = "weatherapi";
const tokens = new OAuthTokenRepository();

export async function weatherApiKeyConfigured(): Promise<boolean> {
    return (await tokens.get(PROVIDER)) !== null;
}

export async function saveWeatherApiKey(apiKey: string): Promise<void> {
    const trimmed = apiKey.trim();
    if (!trimmed || trimmed.length > 512 || /[\r\n]/.test(trimmed)) {
        throw new Error("Enter a valid WeatherAPI key");
    }
    await tokens.save(PROVIDER, {
        accessToken: trimmed,
        refreshToken: null,
        expiresAt: null,
        scopes: "weather-current",
    });
}

export async function getWeatherApiKey(): Promise<string | null> {
    return (await tokens.get(PROVIDER))?.accessToken ?? null;
}
