import { BaseModule } from "./baseModule.js";
import { ModuleContext } from "./contracts.js";
import { getWeatherApiKey } from "../weather/weatherApiService.js";

interface DateTimeConfig {
  payload?: {
    city?: string;
    weatherApiKey?: string;
    timezone?: string;
  };
}

interface DateTimeData {
  date: string;
  time: string;
  temperature: number | null;
  cloudCover: number | null,
  humidity: number | null,
  aqi: number | null,
  aqiCategory: string | null,
  aqiCategoryIndex: number | null,
  weatherCode: number | null,
  weatherType: string | null,
}

interface WeatherData {
  temperature: number;
  cloudCover: number;
  weatherCode: number;
  weatherType: string;
  humidity: number;
  aqi: number;
  aqiCategory: string;
  aqiCategoryIndex: number;
}

export class DateTimeModule extends BaseModule<DateTimeConfig, DateTimeData> {
    readonly id = "date-and-time";
    readonly name = "Date and Time";

    protected async fetch(
        config: DateTimeConfig,
        context: ModuleContext,
    ) {
        const timezone = this.validTimezone(config.payload?.timezone);
        const weather = await this.fetchWeather(
            config.payload?.city?.trim() || "Meerut",
            config.payload?.weatherApiKey ?? await getWeatherApiKey() ?? "",
        ).catch((error: unknown) => {
            console.error("Failed to fetch weather from WeatherAPI:", error);
            return null;
        });
        return {
            // en-US preserves the MM/DD/YYYY format consumed by the ESP while
            // timeZone makes the result independent of the server's timezone.
            date: context.now.toLocaleDateString("en-US", { timeZone: timezone }),
            time: context.now.toLocaleTimeString("en-US", {
                timeZone: timezone,
                hour12: true,
            }),
            temperature: weather?.temperature ?? null,
            cloudCover: weather?.cloudCover ?? null,
            humidity: weather?.humidity ?? null,
            aqi: weather?.aqi ?? null,
            aqiCategory: weather?.aqiCategory ?? null,
            aqiCategoryIndex: weather?.aqiCategoryIndex ?? null,
            weatherCode: weather?.weatherCode ?? null,
            weatherType: weather?.weatherType ?? null,
        }
    }

    private async fetchWeather(
        city: string,
        apiKey: string,
    ): Promise<WeatherData> {
        if (!apiKey.trim()) {
            throw new Error("WeatherAPI key is not configured");
        }
        const query = new URLSearchParams({
            key: apiKey,
            q: city,
            aqi: "yes",
        });
        const response = await fetch(
            `https://api.weatherapi.com/v1/current.json?${query.toString()}`
        )

        if(!response.ok) {
            throw new Error(
                `WeatherAPI returned ${response.status}`
            );
        }

        const body = await response.json();
        const current = body.current;
        const weatherCode = current.condition.code;
        const aqi = current.air_quality?.["us-epa-index"];

        return {
            temperature: current.temp_c,
            cloudCover: current.cloud,
            weatherCode,
            weatherType: getWeatherType(weatherCode),
            humidity: current.humidity,
            aqi,
            aqiCategory: getAqiCategory(aqi),
            aqiCategoryIndex: aqi,
        };
    }

    private validTimezone(value: string | undefined): string {
        const timezone = value?.trim() || "Asia/Kolkata";
        try {
            new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format();
            return timezone;
        } catch {
            console.warn(`Invalid dashboard timezone '${timezone}', using Asia/Kolkata`);
            return "Asia/Kolkata";
        }
    }
}

const weatherGroups: Record<string, number[]> = {
    clear: [1000],
    partlyCloudy: [1003],
    cloudy: [1006, 1009],
    drizzle: [1150, 1153],
    lightRain: [1063, 1180, 1183, 1240],
    moderateRain: [1186, 1189],
    heavyRain: [1192, 1195, 1243, 1246],
    thunderstorm: [1087, 1273, 1276],
    fog: [1030, 1135, 1147],
    freezingRain: [1072, 1168, 1171, 1198, 1201],
    sleet: [1069, 1204, 1207, 1249, 1252],
    snow: [1066, 1114, 1117, 1210, 1213, 1216, 1219, 1222, 1225, 1255, 1258],
    ice: [1237, 1261, 1264],
    snowThunderstorm: [1279, 1282],
};

function getWeatherType(code: number): string {
    return Object.entries(weatherGroups).find(([, codes]) => codes.includes(code))?.[0] ?? "unknown";
}

function getAqiCategory(index: number): string {
    return ["", "Good", "Moderate", "Unhealthy for sensitive groups", "Unhealthy", "Very unhealthy", "Hazardous"][index] ?? "Unknown";
}
