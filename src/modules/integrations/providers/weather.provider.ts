import { getEnv, isWeatherConfigured } from "@/lib/env";

export interface WeatherSnapshot {
  configured: boolean;
  provider: string;
  location: string;
  temperatureC?: number;
  humidityPercent?: number;
  windSpeedMs?: number;
  condition?: string;
  fetchedAt: string;
  message?: string;
}

export interface WeatherProviderAdapter {
  readonly key: string;
  isConfigured(): boolean;
  fetchCurrent(location: string): Promise<WeatherSnapshot>;
}

export class OpenWeatherProvider implements WeatherProviderAdapter {
  readonly key = "openweather";

  isConfigured(): boolean {
    return isWeatherConfigured();
  }

  async fetchCurrent(location: string): Promise<WeatherSnapshot> {
    const now = new Date().toISOString();
    if (!this.isConfigured()) {
      return {
        configured: false,
        provider: this.key,
        location,
        fetchedAt: now,
        message: "WEATHER_API_KEY is not configured in environment variables",
      };
    }

    const env = getEnv();
    const url = `${env.WEATHER_BASE_URL}/weather?q=${encodeURIComponent(
      location
    )}&units=metric&appid=${env.WEATHER_API_KEY}`;

    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) {
        return {
          configured: true,
          provider: this.key,
          location,
          fetchedAt: now,
          message: `Weather provider returned HTTP ${response.status}`,
        };
      }
      const data = (await response.json()) as {
        name?: string;
        main?: { temp?: number; humidity?: number };
        wind?: { speed?: number };
        weather?: Array<{ description?: string }>;
      };
      return {
        configured: true,
        provider: this.key,
        location: data.name ?? location,
        temperatureC: data.main?.temp,
        humidityPercent: data.main?.humidity,
        windSpeedMs: data.wind?.speed,
        condition: data.weather?.[0]?.description,
        fetchedAt: now,
      };
    } catch (err) {
      return {
        configured: true,
        provider: this.key,
        location,
        fetchedAt: now,
        message: err instanceof Error ? err.message : "Weather lookup failed",
      };
    }
  }
}

export class DisabledWeatherProvider implements WeatherProviderAdapter {
  readonly key = "disabled";
  isConfigured(): boolean {
    return false;
  }
  async fetchCurrent(location: string): Promise<WeatherSnapshot> {
    return {
      configured: false,
      provider: this.key,
      location,
      fetchedAt: new Date().toISOString(),
      message: "WEATHER_PROVIDER is disabled",
    };
  }
}

export function resolveWeatherProvider(): WeatherProviderAdapter {
  if (getEnv().WEATHER_PROVIDER === "openweather") {
    return new OpenWeatherProvider();
  }
  return new DisabledWeatherProvider();
}
