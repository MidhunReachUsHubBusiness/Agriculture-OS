"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CloudSun, Plug, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/utils/api-client";
import type { WeatherSnapshot } from "@/modules/integrations/providers/weather.provider";
import type { IntegrationStatusDTO } from "@/modules/integrations/services/integration.service";

export function IntegrationsView({
  initialIntegrations,
  canManage,
}: {
  initialIntegrations: IntegrationStatusDTO[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialIntegrations);
  const [location, setLocation] = useState("Fresno,US");
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [loadingWeather, setLoadingWeather] = useState(false);

  async function toggleEnabled(item: IntegrationStatusDTO) {
    try {
      const { data: updated } = await apiFetch<IntegrationStatusDTO>(
        "/api/integrations",
        {
          method: "PUT",
          body: JSON.stringify({
            integrationType: item.integrationType,
            providerKey: item.activeProvider,
            displayName: item.displayName,
            isEnabled: !item.isEnabled,
            config: item.config,
          }),
        }
      );
      setItems((prev) =>
        prev.map((i) =>
          i.integrationType === item.integrationType ? updated : i
        )
      );
      toast.success(
        `${updated.displayName} ${updated.isEnabled ? "enabled" : "disabled"}`
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function handleTestWeather() {
    setLoadingWeather(true);
    try {
      const { data } = await apiFetch<WeatherSnapshot>(
        `/api/integrations/weather?location=${encodeURIComponent(location)}`
      );
      setWeather(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Weather check failed");
    } finally {
      setLoadingWeather(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-primary/20 bg-accent/40 p-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-2 font-medium text-foreground">
          <ShieldCheck className="size-4 text-primary" />
          Environment-Only Credentials Policy
        </div>
        <p className="mt-1">
          API keys and secrets are never stored in MongoDB or displayed in the browser. Configure credentials strictly in <code>.env.local</code> or your deployment secret manager using <code>.env.example</code>.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <Card key={item.integrationType}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between text-base">
                <span className="inline-flex items-center gap-2">
                  <Plug className="size-4 text-primary" />
                  {item.displayName}
                </span>
                <Badge
                  variant={item.envConfigured ? "default" : "secondary"}
                >
                  {item.envConfigured ? "Env Ready" : "Not Configured"}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div>
                Active Provider:{" "}
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono">
                  {item.activeProvider}
                </code>
              </div>
              <div className="space-y-1">
                <div className="text-muted-foreground">Required env keys:</div>
                <div className="flex flex-wrap gap-1">
                  {item.requiredEnvKeys.map((k) => (
                    <code
                      key={k}
                      className="rounded border px-1.5 py-0.5 font-mono text-[10px]"
                    >
                      {k}
                    </code>
                  ))}
                </div>
              </div>
              {canManage && (
                <Button
                  size="sm"
                  variant={item.isEnabled ? "outline" : "default"}
                  className="w-full"
                  onClick={() => toggleEnabled(item)}
                >
                  {item.isEnabled ? "Disable Integration" : "Enable Integration"}
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CloudSun className="size-4 text-primary" />
            Weather API Connectivity Check
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City,Country (e.g. Fresno,US)"
              className="max-w-xs"
            />
            <Button
              size="sm"
              onClick={handleTestWeather}
              disabled={loadingWeather}
            >
              {loadingWeather ? "Checking..." : "Fetch Weather"}
            </Button>
          </div>
          {weather && (
            <div className="rounded-md border bg-muted/30 p-3 text-xs">
              {weather.temperatureC != null ? (
                <div className="space-y-1">
                  <div className="font-semibold">
                    {weather.location}: {weather.temperatureC}°C ({weather.condition})
                  </div>
                  <div className="text-muted-foreground">
                    Humidity: {weather.humidityPercent}% · Wind: {weather.windSpeedMs} m/s
                  </div>
                </div>
              ) : (
                <div className="text-muted-foreground">
                  {weather.message ?? "Weather provider not configured."}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
