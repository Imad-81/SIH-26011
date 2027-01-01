'use client';

import '@/lib/three-config';
import { useState, useCallback, useMemo, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useBuildingData } from '@/hooks/useBuildingData';
import { useCadastreData } from '@/hooks/useCadastreData';
import { SelectedBuilding, LandmarkData, RenderMode, TimeOfDay, BuildingData, CityManifestEntry } from '@/lib/types';
import LoadingScreen from '@/components/LoadingScreen';
import BuildingInfo from '@/components/BuildingInfo';
import LandmarkModal from '@/components/LandmarkModal';
import Legend from '@/components/Legend';
import TopBar from '@/components/TopBar';
import FloodControl from '@/components/FloodControl';
import AnalyticsModal from '@/components/AnalyticsModal';
import PitchModeHUD from '@/components/PitchModeHUD';
import MeasurementHUD from '@/components/MeasurementHUD';
import {
  buildShareableViewerUrl,
  parseViewerUrlState,
  serializeViewerUrlState,
} from '@/lib/urlState';
import { CAMERA_PRESETS } from '@/components/CameraController';
import { SCALE } from '@/lib/geo';

// Dynamic import for Scene to avoid SSR issues with Three.js
const Scene = dynamic(() => import('@/components/Scene'), {
  ssr: false,
  loading: () => null,
});

export default function Home() {
  const [selectedCityId, setSelectedCityId] = useState<string>('hyderabad');
  const [cities, setCities] = useState<CityManifestEntry[]>([]);

  // Fetch available cities manifest
  useEffect(() => {
    fetch('/data/cities.json')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load cities manifest');
        return res.json();
      })
      .then((data: CityManifestEntry[]) => {
        if (Array.isArray(data) && data.length > 0) {
          setCities(data);
        }
      })
      .catch((err) => {
        console.warn('Could not fetch cities manifest, using fallback:', err);
        setCities([
          {
            id: 'hyderabad',
            name: 'Hyderabad (HITEC City / Financial District)',
            state: 'Telangana',
            center: [78.38, 17.437],
            centerCoords: { lat: 17.437, lon: 78.38 },
            sizeKm: 3.0,
            buildingCount: 4641,
            defaultElev: 569.0,
          },
          {
            id: 'mumbai',
            name: 'Mumbai (Bandra Kurla Complex)',
            state: 'Maharashtra',
            center: [72.8687, 19.0657],
            centerCoords: { lat: 19.0657, lon: 72.8687 },
            sizeKm: 2.5,
            buildingCount: 30,
            defaultElev: 12.0,
          },
        ]);
      });
  }, []);

  const { buildings, terrain, water, loading, error, progress } = useBuildingData(selectedCityId);
  const { cadastreData, getBuildingCadastre } = useCadastreData(selectedCityId);
  const [selectedBuilding, setSelectedBuilding] = useState<SelectedBuilding | null>(null);
  const [selectedLandmark, setSelectedLandmark] = useState<LandmarkData | null>(null);
  const [legendVisible, setLegendVisible] = useState(true);
  const [loadingComplete, setLoadingComplete] = useState(false);

  // 3D ULPIN Cadastral States
  const [selectedFloorIndex, setSelectedFloorIndex] = useState<number>(0);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [isFloorIsolated, setIsFloorIsolated] = useState<boolean>(false);

  // Advanced Visual & Simulation States
  const [renderMode, setRenderMode] = useState<RenderMode>('height');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('night');
  const [floodRise, setFloodRise] = useState(0.0);
  const [isPitchMode, setIsPitchMode] = useState<boolean>(false);
  const [pitchPaused, setPitchPaused] = useState<boolean>(false);

  const baseWaterElevation = useMemo(() => {
    if (water?.baseElevation !== undefined && Number.isFinite(water.baseElevation)) {
      return water.baseElevation;
    }
    const centerElev = terrain?.centerElevation ?? 569.0;
    if (terrain?.minElevation && Number.isFinite(terrain.minElevation) && terrain.minElevation > 0 && Math.abs(centerElev - terrain.minElevation) < 80) {
      return terrain.minElevation;
    }
    return Math.max(0, centerElev - 36.0);
  }, [water, terrain]);

  const solarGhi = useMemo(() => {
    if (buildings?.aoi?.center?.lat !== undefined) {
      return Math.round((5.5 - 0.03 * Math.abs(buildings.aoi.center.lat - 23.5)) * 10) / 10;
    }
    return 5.5;
  }, [buildings]);

  const floodLevelMeters = baseWaterElevation + floodRise;
  const [floodControlOpen, setFloodControlOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [measureMode, setMeasureMode] = useState(false);
  const [measureFrom, setMeasureFrom] = useState<BuildingData | null>(null);
  const [measureTo, setMeasureTo] = useState<BuildingData | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [pendingDeepLinkBuildingId, setPendingDeepLinkBuildingId] = useState<string | null>(null);
  const [isTourActive, setIsTourActive] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [showRoads, setShowRoads] = useState(true);
  const [showTraffic, setShowTraffic] = useState(true);

  // Camera flight targets
  const [cameraTargetPos, setCameraTargetPos] = useState<[number, number, number] | null>(null);
  const [cameraLookAt, setCameraLookAt] = useState<[number, number, number] | null>(null);

  const activeCadastreRecord = selectedBuilding ? getBuildingCadastre(selectedBuilding.id) : null;

  const handleLoadingComplete = useCallback(() => {
    setLoadingComplete(true);
  }, []);

  // Hydrate initial viewer state from shareable URL query parameters
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const parsed = parseViewerUrlState(window.location.search);
    if (parsed.city) setSelectedCityId(parsed.city);
    if (parsed.mode) {
      setRenderMode(parsed.mode);
      if (parsed.mode === 'flood') setFloodControlOpen(true);
    }
    if (parsed.time) setTimeOfDay(parsed.time);
    if (typeof parsed.flood === 'number') setFloodRise(parsed.flood);
    if (parsed.buildingId) setPendingDeepLinkBuildingId(parsed.buildingId);
  }, []);

  // Sync current viewer state into browser URL without reloading
  useEffect(() => {
    if (typeof window === 'undefined' || !loadingComplete) return;
    const query = serializeViewerUrlState({
      city: selectedCityId,
      mode: renderMode,
      time: timeOfDay,
      flood: floodRise,
      buildingId: selectedBuilding?.id,
    });
    const nextUrl = `${window.location.pathname}${query}`;
    window.history.replaceState(null, '', nextUrl);
  }, [loadingComplete, selectedCityId, renderMode, timeOfDay, floodRise, selectedBuilding]);

  const handleBuildingSelect = useCallback(
    (building: SelectedBuilding | null) => {
      if (measureMode && building) {
        if (!measureFrom || (measureFrom && measureTo)) {
          setMeasureFrom(building);
          setMeasureTo(null);
        } else {
          setMeasureTo(building);
        }
        return;
      }
      setSelectedBuilding(building);
      if (building) {
        setSelectedLandmark(null);
        setSelectedFloorIndex(0);
        setSelectedUnitId(null);
        setIsFloorIsolated(false);
      }
    },
    [measureMode, measureFrom, measureTo]
  );

  const handleLandmarkSelect = useCallback((landmark: LandmarkData) => {
    setSelectedLandmark(landmark);
    setSelectedBuilding(null);
    setCameraTargetPos(landmark.cameraPos);
    setCameraLookAt(landmark.target);
  }, []);

  const handleFlyToBuilding = useCallback((b: BuildingData) => {
    const coords = b.coordinates;
    if (coords && coords.length > 0) {
      let cx = 0,
        cy = 0;
      for (const [x, y] of coords) {
        cx += x;
        cy += y;
      }
      cx = (cx / coords.length) * SCALE;
      cy = (cy / coords.length) * SCALE;
      const h = b.height * SCALE;

      setCameraTargetPos([cx + 60, h + 50, -cy + 60]);
      setCameraLookAt([cx, h / 2, -cy]);
    }
  }, []);

  // Resolve deep-linked building once dataset finishes loading
  useEffect(() => {
    if (!pendingDeepLinkBuildingId || !buildings?.buildings?.length) return;
    const target = buildings.buildings.find((b) => b.id === pendingDeepLinkBuildingId);
    if (target) {
      setSelectedBuilding(target as SelectedBuilding);
      handleFlyToBuilding(target);
    }
    setPendingDeepLinkBuildingId(null);
  }, [pendingDeepLinkBuildingId, buildings, handleFlyToBuilding]);

  const handleCopyShareLink = useCallback(() => {
    if (typeof window === 'undefined') return;
    const url = buildShareableViewerUrl(`${window.location.origin}${window.location.pathname}`, {
      city: selectedCityId,
      mode: renderMode,
      time: timeOfDay,
      flood: floodRise,
      buildingId: selectedBuilding?.id,
    });
    navigator.clipboard?.writeText(url);
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2000);
  }, [selectedCityId, renderMode, timeOfDay, floodRise, selectedBuilding]);

  const handleSelectCity = useCallback((cityId: string) => {
    setSelectedCityId(cityId);
    setSelectedBuilding(null);
    setSelectedLandmark(null);
    setSelectedFloorIndex(0);
    setSelectedUnitId(null);
    setIsFloorIsolated(false);
    setMeasureFrom(null);
    setMeasureTo(null);
    setCameraTargetPos([0, 350, 450]);
    setCameraLookAt([0, 0, 0]);
  }, []);

  const handleSelectPreset = useCallback((key: string) => {
    const preset = CAMERA_PRESETS[key];
    if (preset) {
      setIsTourActive(false);
      setCameraTargetPos(preset.camPos);
      setCameraLookAt(preset.target);
    }
  }, []);

  const handleToggleFlood = useCallback(() => {
    setFloodControlOpen((prev) => {
      const next = !prev;
      if (next) {
        setRenderMode('flood');
      } else if (renderMode === 'flood') {
        setRenderMode('height');
      }
      return next;
    });
  }, [renderMode]);

  const handleRenderModeChange = useCallback((mode: RenderMode) => {
    setRenderMode(mode);
    if (mode === 'flood') {
      setFloodControlOpen(true);
    }
  }, []);

  const handleLaunchPitchMode = useCallback(() => {
    setIsPitchMode(true);
    setPitchPaused(false);
    setSelectedBuilding(null);
    setSelectedLandmark(null);
    setAnalyticsOpen(false);
    setMeasureMode(false);
    setMeasureFrom(null);
    setMeasureTo(null);
    setFloodControlOpen(false);
    setIsTourActive(false);
    setCameraTargetPos([1200, 480, 1200]);
    setCameraLookAt([0, 50, 0]);
  }, []);

  const handleExitPitchMode = useCallback(() => {
    setIsPitchMode(false);
    setPitchPaused(false);
  }, []);

  const handleTogglePitchPause = useCallback(() => {
    setPitchPaused((prev) => !prev);
  }, []);

  if (error) {
    return (
      <div className="h-screen flex items-center justify-center" style={{ background: '#0a0a1a' }}>
        <div className="glass-panel p-8 max-w-md text-center">
          <div className="text-4xl mb-4">⚠️</div>
          <h2 className="text-white text-lg font-semibold mb-2">Data Not Found</h2>
          <p className="text-gray-400 text-sm mb-4">
            Could not load building data. Make sure you&apos;ve run the pipeline first:
          </p>
          <code
            className="block text-xs px-4 py-3 rounded-lg font-mono"
            style={{ background: 'rgba(255,255,255,0.05)', color: '#00f5ff' }}
          >
            python scripts/pipeline.py
          </code>
          <p className="text-gray-500 text-xs mt-4">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <main className="h-screen w-screen overflow-hidden relative">
      {/* Loading screen */}
      {(loading || !loadingComplete) && (
        <LoadingScreen progress={progress} onComplete={handleLoadingComplete} />
      )}

      {/* 3D Scene */}
      {buildings && loadingComplete && (
        <div className="scene-container">
          <Scene
            data={buildings}
            terrain={terrain}
            waterData={water}
            renderMode={renderMode}
            timeOfDay={timeOfDay}
            floodLevelMeters={floodLevelMeters}
            isTourActive={isTourActive}
            onTourEnd={() => setIsTourActive(false)}
            autoRotate={autoRotate}
            showRoads={showRoads}
            showTraffic={showTraffic}
            cameraTargetPos={cameraTargetPos}
            cameraLookAt={cameraLookAt}
            onBuildingSelect={handleBuildingSelect}
            selectedBuilding={selectedBuilding}
            onSelectLandmark={handleLandmarkSelect}
            selectedLandmarkId={selectedLandmark?.id || null}
            cadastreRecord={activeCadastreRecord}
            selectedFloorIndex={selectedFloorIndex}
            selectedUnitId={selectedUnitId}
            isFloorIsolated={isFloorIsolated}
            cityId={selectedCityId}
            isPitchMode={isPitchMode}
            pitchPaused={pitchPaused}
            measureFrom={measureFrom}
            measureTo={measureTo}
          />
        </div>
      )}

      {/* 🎬 Conference-Ready Pitch Mode Presentation HUD */}
      {loadingComplete && isPitchMode && buildings && (
        <PitchModeHUD
          cityName={buildings.aoi?.name || (selectedCityId === 'mumbai' ? 'Mumbai (Bandra Kurla Complex)' : 'Hyderabad (HITEC City)')}
          buildingCount={buildings.buildings.length}
          pitchPaused={pitchPaused}
          onTogglePause={handleTogglePitchPause}
          renderMode={renderMode}
          onSelectRenderMode={(mode) => {
            handleRenderModeChange(mode);
            if (mode === 'flood' && floodRise === 0) {
              setFloodRise(3.5);
            }
          }}
          onExit={handleExitPitchMode}
          cityId={selectedCityId}
        />
      )}

      {/* Top HUD Navigation & Control Bar */}
      {loadingComplete && !isPitchMode && buildings && (
        <TopBar
          buildings={buildings.buildings}
          renderMode={renderMode}
          onRenderModeChange={handleRenderModeChange}
          timeOfDay={timeOfDay}
          onTimeOfDayChange={setTimeOfDay}
          isTourActive={isTourActive}
          onToggleTour={() => setIsTourActive(!isTourActive)}
          autoRotate={autoRotate}
          onToggleAutoRotate={() => setAutoRotate(!autoRotate)}
          showRoads={showRoads}
          onToggleRoads={() => setShowRoads(!showRoads)}
          showTraffic={showTraffic}
          onToggleTraffic={() => setShowTraffic(!showTraffic)}
          onSelectPreset={handleSelectPreset}
          onSelectBuilding={(b) => {
            handleBuildingSelect(b as SelectedBuilding);
            handleFlyToBuilding(b);
          }}
          onOpenAnalytics={() => setAnalyticsOpen(true)}
          floodControlOpen={floodControlOpen}
          onToggleFloodControl={handleToggleFlood}
          cityName={buildings.aoi?.name || buildings.aoi?.city}
          areaSizeKm={buildings.aoi?.sizeKm}
          cities={cities}
          selectedCityId={selectedCityId}
          onSelectCity={handleSelectCity}
          onTogglePitchMode={handleLaunchPitchMode}
          measureMode={measureMode}
          onToggleMeasureMode={() => {
            setMeasureMode((prev) => {
              if (prev) {
                setMeasureFrom(null);
                setMeasureTo(null);
              }
              return !prev;
            });
          }}
          onCopyShareLink={handleCopyShareLink}
          shareCopied={shareCopied}
        />
      )}

      {/* Building Inspection Dossier & 3D ULPIN Cadastre Panel */}
      {loadingComplete && !isPitchMode && (
        <BuildingInfo
          building={selectedBuilding}
          onClose={() => setSelectedBuilding(null)}
          onFlyTo={handleFlyToBuilding}
          cadastreRecord={activeCadastreRecord}
          selectedFloorIndex={selectedFloorIndex}
          onSelectFloor={setSelectedFloorIndex}
          selectedUnitId={selectedUnitId}
          onSelectUnit={setSelectedUnitId}
          isFloorIsolated={isFloorIsolated}
          onToggleFloorIsolation={() => setIsFloorIsolated((prev) => !prev)}
          cityName={buildings?.aoi?.name || buildings?.aoi?.city}
          solarGhi={solarGhi}
        />
      )}

      {/* Landmark Briefing Card */}
      {loadingComplete && !isPitchMode && (
        <LandmarkModal
          landmark={selectedLandmark}
          onClose={() => setSelectedLandmark(null)}
          cityName={buildings?.aoi?.name || buildings?.aoi?.city}
          onFlyTo={(l) => {
            setCameraTargetPos(l.cameraPos);
            setCameraLookAt(l.target);
          }}
        />
      )}

      {/* Interactive Flood Inundation Simulator Panel */}
      {loadingComplete && !isPitchMode && floodControlOpen && buildings && (
        <FloodControl
          baseWaterElevation={baseWaterElevation}
          floodRise={floodRise}
          onFloodRiseChange={setFloodRise}
          floodLevel={floodLevelMeters}
          onFloodLevelChange={(lvl) => setFloodRise(Math.max(0, lvl - baseWaterElevation))}
          buildings={buildings.buildings}
          onClose={() => setFloodControlOpen(false)}
          cityName={buildings.aoi?.name}
        />
      )}

      {/* Urban Analytics & Solar Clean Energy Modal */}
      {analyticsOpen && !isPitchMode && (
        <AnalyticsModal onClose={() => setAnalyticsOpen(false)} cityId={selectedCityId} />
      )}

      {/* 3D Distance & Bearing Measurement HUD */}
      {loadingComplete && !isPitchMode && (
        <MeasurementHUD
          active={measureMode}
          measureFrom={measureFrom}
          measureTo={measureTo}
          centerElevation={terrain?.centerElevation ?? 569.0}
          onClear={() => {
            setMeasureFrom(null);
            setMeasureTo(null);
          }}
          onExit={() => {
            setMeasureMode(false);
            setMeasureFrom(null);
            setMeasureTo(null);
          }}
        />
      )}

      {/* Dynamic Render Mode Legend */}
      {loadingComplete && !isPitchMode && (
        <Legend
          stats={buildings?.stats || null}
          renderMode={renderMode}
          visible={legendVisible}
          onToggle={() => setLegendVisible(!legendVisible)}
        />
      )}

      {/* Controls HUD Hint */}
      {loadingComplete && !isPitchMode && (
        <div className="controls-hint flex items-center gap-2">
          <span>orbit: drag</span> · <span>zoom: scroll</span> · <span>pan: right-click</span> ·{' '}
          <span className="text-cyan-400">drone: top bar</span>
        </div>
      )}
    </main>
  );
}
