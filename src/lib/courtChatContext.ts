import type { CourtDigitalTwinState } from '../types/twin';
import type { CourtChatContext, ChatWeatherStatus } from '../types/chat';

export function createCourtChatContext(
  state: CourtDigitalTwinState,
  weatherStatus: ChatWeatherStatus,
): CourtChatContext {
  const { climate } = state;
  const weather = climate.outdoorWeather;

  return {
    timestamp: state.metadata.timestamp,
    court: {
      id: state.metadata.courtId,
      lengthMeters: 20,
      widthMeters: 10,
    },
    occupancy: {
      playersCount: state.occupancy.playersCount,
      status: state.occupancy.status,
      source: state.occupancy.source,
    },
    lighting: {
      powerWatts: state.lighting.powerWatts,
      source: state.lighting.source,
      zones: state.lighting.zones.map((zone) => ({
        id: zone.id,
        label: zone.label,
        on: zone.on,
        intensityPct: zone.intensity,
        powerWatts: zone.on
          ? Math.round(state.lighting.nominalPowerPerLightWatts * zone.intensity / 100)
          : 0,
      })),
    },
    hvac: {
      active: climate.hvacActive,
      mode: climate.hvacMode,
      powerWatts: climate.hvacPowerWatts,
      targetTempC: climate.targetTempC,
      targetHumidityPct: climate.targetHumidityPct,
    },
    indoorTelemetry: {
      temperatureC: climate.indoorTempC,
      humidityPct: climate.indoorHumidityPct,
      glassFogPct: Math.round(climate.glassFogLevel * 100),
      energyKwh: climate.energyKwh,
      source: 'SIMULATED',
    },
    outdoorWeather: {
      temperatureC: weather.temperatureC,
      relativeHumidityPct: weather.relativeHumidityPct,
      apparentTemperatureC: weather.apparentTemperatureC,
      dewPointC: weather.dewPointC,
      precipitationMm: weather.precipitationMm,
      windSpeedKmh: weather.windSpeedKmh,
      windDirectionDeg: weather.windDirectionDeg,
      cloudCoverPct: weather.cloudCoverPct,
      pressureHpa: weather.pressureHpa,
      weatherCode: weather.weatherCode,
      location: [weather.location.name, weather.location.region, weather.location.country]
        .filter(Boolean)
        .join(', '),
      observedAt: weather.observedAt,
      source: weather.source,
      refreshStatus: weatherStatus,
    },
    totalPowerWatts: state.lighting.powerWatts + climate.hvacPowerWatts,
  };
}
