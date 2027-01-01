'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import { Line } from '@react-three/drei';
import { BuildingData } from '@/lib/types';
import { createMeasurementPoint } from '@/lib/measure';

interface MeasurementToolProps {
  measureFrom: BuildingData | null;
  measureTo: BuildingData | null;
  centerElevation?: number;
}

export default function MeasurementTool({
  measureFrom,
  measureTo,
  centerElevation = 569.0,
}: MeasurementToolProps) {
  const points = useMemo(() => {
    const start = measureFrom ? createMeasurementPoint(measureFrom, centerElevation) : null;
    const end = measureTo ? createMeasurementPoint(measureTo, centerElevation) : null;
    return { start, end };
  }, [measureFrom, measureTo, centerElevation]);

  if (!points.start) return null;

  return (
    <group name="spatial-measurement-overlay">
      {/* Start Beacon */}
      <mesh position={points.start.worldPos}>
        <sphereGeometry args={[3.5, 20, 20]} />
        <meshBasicMaterial color="#00f5ff" />
      </mesh>
      <mesh position={points.start.worldPos} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[5.5, 7.5, 32]} />
        <meshBasicMaterial color="#00f5ff" side={THREE.DoubleSide} />
      </mesh>

      {/* End Beacon & 3D Laser Line */}
      {points.end && (
        <>
          <mesh position={points.end.worldPos}>
            <sphereGeometry args={[3.5, 20, 20]} />
            <meshBasicMaterial color="#ff007f" />
          </mesh>
          <mesh position={points.end.worldPos} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[5.5, 7.5, 32]} />
            <meshBasicMaterial color="#ff007f" side={THREE.DoubleSide} />
          </mesh>

          <Line
            points={[points.start.worldPos, points.end.worldPos]}
            color="#00f5ff"
            lineWidth={2.5}
            dashed
            dashSize={8}
            gapSize={4}
          />
        </>
      )}
    </group>
  );
}
