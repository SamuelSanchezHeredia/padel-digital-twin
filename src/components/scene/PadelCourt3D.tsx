import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, OrbitControls, RoundedBox } from '@react-three/drei';
import { useMemo, useState } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import type { Dispatch } from 'react';
import * as THREE from 'three';
import { getPlayerPositions } from '../../lib/courtLayout';
import type { CourtDigitalTwinState, SelectionId, TwinAction } from '../../types/twin';

interface PadelCourt3DProps {
  state: CourtDigitalTwinState;
  dispatch: Dispatch<TwinAction>;
}

class CanvasErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, _errorInfo: ErrorInfo) {
    console.error('Unable to render the 3D court; displaying its 2D fallback.', error);
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function CourtLines() {
  const lines = useMemo(() => {
    const lineY = 0.062;
    return (
      <group>
        {[-10, -3.25, 3.25, 10].map((x) => (
          <mesh key={`court-line-x-${x}`} position={[x, lineY, 0]}>
            <boxGeometry args={[0.055, 0.018, 10]} />
            <meshStandardMaterial color="#e5eadc" roughness={0.75} />
          </mesh>
        ))}
        {[-5, 5].map((z) => (
          <mesh key={`court-line-z-${z}`} position={[0, lineY, z]}>
            <boxGeometry args={[20, 0.018, 0.055]} />
            <meshStandardMaterial color="#e5eadc" roughness={0.75} />
          </mesh>
        ))}
        {[-1.625, 1.625].map((x) => (
          <mesh key={`court-line-center-${x}`} position={[x, lineY, 0]}>
            <boxGeometry args={[3.25, 0.018, 0.055]} />
            <meshStandardMaterial color="#e5eadc" roughness={0.75} />
          </mesh>
        ))}
      </group>
    );
  }, []);
  return lines;
}

function CourtFence({ side }: { side: 'long' | 'end' }) {
  const isLong = side === 'long';
  const geometry = useMemo(() => {
    const vertices: number[] = [];
    const fixedValues = isLong ? [-5.03, 5.03] : [-10.03, 10.03];
    const divisions = isLong ? 80 : 40;
    const halfLength = isLong ? 10 : 5;

    for (const fixed of fixedValues) {
      for (let index = 0; index <= divisions; index += 1) {
        const along = -halfLength + (index / divisions) * halfLength * 2;
        if (isLong) {
          vertices.push(along, 3.08, fixed, along, 3.92, fixed);
        } else {
          vertices.push(fixed, 3.08, along, fixed, 3.92, along);
        }
      }

      for (let index = 0; index <= 7; index += 1) {
        const y = 3.08 + (index / 7) * 0.84;
        if (isLong) {
          vertices.push(-10, y, fixed, 10, y, fixed);
        } else {
          vertices.push(fixed, y, -5, fixed, y, 5);
        }
      }
    }

    const wireGeometry = new THREE.BufferGeometry();
    wireGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    return wireGeometry;
  }, [isLong]);

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color="#829087" transparent opacity={0.82} />
    </lineSegments>
  );
}

function CourtFrame({
  fog,
  selected,
  onSelect,
}: {
  fog: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const glassOpacity = 0.1 + fog * 0.62;
  const glassRoughness = 0.08 + fog * 0.8;
  return (
    <group onClick={onSelect}>
      <RoundedBox args={[20.55, 0.18, 10.55]} radius={0.08} position={[0, -0.07, 0]}>
        <meshStandardMaterial
          color={selected ? '#506443' : '#26362d'}
          metalness={0.12}
          roughness={0.82}
        />
      </RoundedBox>
      {[-1, 1].map((side) => (
        <mesh key={`long-edge-${side}`} position={[0, 0.025, side * 5.16]}>
          <boxGeometry args={[20.12, 0.055, 0.1]} />
          <meshStandardMaterial color="#35463b" roughness={0.78} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={`end-edge-${side}`} position={[side * 10.16, 0.025, 0]}>
          <boxGeometry args={[0.1, 0.055, 10.12]} />
          <meshStandardMaterial color="#35463b" roughness={0.78} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={`long-glass-${side}`} position={[0, 1.55, side * 5.04]}>
          <boxGeometry args={[20, 3, 0.055]} />
          <meshPhysicalMaterial
            color="#c4d9ce"
            transparent
            opacity={glassOpacity}
            roughness={glassRoughness}
            metalness={0.025}
            clearcoat={0.9}
            clearcoatRoughness={0.08}
            depthWrite={false}
          />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={`end-glass-${side}`} position={[side * 10.04, 1.55, 0]}>
          <boxGeometry args={[0.055, 3, 10]} />
          <meshPhysicalMaterial
            color="#c4d9ce"
            transparent
            opacity={glassOpacity}
            roughness={glassRoughness}
            metalness={0.025}
            clearcoat={0.9}
            clearcoatRoughness={0.08}
            depthWrite={false}
          />
        </mesh>
      ))}
      {[-1, 1].map((side) =>
        Array.from({ length: 9 }, (_, index) => -10 + index * 2.5).map((x) => (
          <mesh key={`long-mullion-${side}-${x}`} position={[x, 1.55, side * 5.055]}>
            <boxGeometry args={[0.035, 3.02, 0.08]} />
            <meshStandardMaterial color="#77877e" metalness={0.72} roughness={0.35} />
          </mesh>
        )),
      )}
      {[-1, 1].map((side) =>
        Array.from({ length: 5 }, (_, index) => -5 + index * 2.5).map((z) => (
          <mesh key={`end-mullion-${side}-${z}`} position={[side * 10.055, 1.55, z]}>
            <boxGeometry args={[0.08, 3.02, 0.035]} />
            <meshStandardMaterial color="#77877e" metalness={0.72} roughness={0.35} />
          </mesh>
        )),
      )}
      {[-1, 1].map((side) => (
        <mesh key={`long-rail-${side}`} position={[0, 3.06, side * 5.04]}>
          <boxGeometry args={[20.15, 0.07, 0.085]} />
          <meshStandardMaterial color="#85938a" metalness={0.72} roughness={0.34} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={`end-rail-${side}`} position={[side * 10.04, 3.06, 0]}>
          <boxGeometry args={[0.085, 0.07, 10.15]} />
          <meshStandardMaterial color="#85938a" metalness={0.72} roughness={0.34} />
        </mesh>
      ))}
      <CourtFence side="long" />
      <CourtFence side="end" />
      <CourtLines />
    </group>
  );
}

function CourtNet() {
  const verticalThreads = useMemo(
    () => Array.from({ length: 41 }, (_, index) => -4.9 + index * 0.245),
    [],
  );
  const horizontalThreads = useMemo(
    () => Array.from({ length: 9 }, (_, index) => 0.12 + index * 0.09),
    [],
  );
  return (
    <group>
      {[-1, 1].map((side) => (
        <mesh key={`net-post-${side}`} position={[0, 0.46, side * 5]}>
          <cylinderGeometry args={[0.055, 0.065, 0.92, 12]} />
          <meshStandardMaterial color="#a1aaa2" metalness={0.7} roughness={0.32} />
        </mesh>
      ))}
      {verticalThreads.map((z) => (
        <mesh key={`net-vertical-${z}`} position={[0, 0.45, z]}>
          <boxGeometry args={[0.014, 0.78, 0.014]} />
          <meshStandardMaterial color="#29332e" roughness={0.84} />
        </mesh>
      ))}
      {horizontalThreads.map((y) => (
        <mesh key={`net-horizontal-${y}`} position={[0, y, 0]}>
          <boxGeometry args={[0.014, 0.012, 10]} />
          <meshStandardMaterial color="#29332e" roughness={0.84} />
        </mesh>
      ))}
      <mesh position={[0, 0.86, 0]}>
        <boxGeometry args={[0.07, 0.08, 10.12]} />
        <meshStandardMaterial color="#e8ece2" roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.055, 0]}>
        <boxGeometry args={[0.025, 0.035, 10]} />
        <meshStandardMaterial color="#6e7c72" metalness={0.4} roughness={0.5} />
      </mesh>
    </group>
  );
}

function Player({ position, shirt }: { position: [number, number, number]; shirt: string }) {
  const facing = position[0] < 0 ? Math.PI / 2 : -Math.PI / 2;
  const racketShape = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.22);
    shape.bezierCurveTo(-0.16, -0.2, -0.2, -0.08, -0.18, 0.08);
    shape.bezierCurveTo(-0.16, 0.23, -0.08, 0.27, 0, 0.27);
    shape.bezierCurveTo(0.08, 0.27, 0.16, 0.23, 0.18, 0.08);
    shape.bezierCurveTo(0.2, -0.08, 0.16, -0.2, 0, -0.22);
    shape.closePath();
    return shape;
  }, []);

  return (
    <group position={position} rotation={[0, facing, 0]}>
      <mesh position={[-0.11, 0.39, 0]} castShadow>
        <capsuleGeometry args={[0.075, 0.31, 4, 9]} />
        <meshStandardMaterial color="#303a35" roughness={0.78} />
      </mesh>
      <mesh position={[0.11, 0.39, 0]} castShadow>
        <capsuleGeometry args={[0.075, 0.31, 4, 9]} />
        <meshStandardMaterial color="#303a35" roughness={0.78} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={`shoe-${side}`}>
          <mesh position={[side * 0.11, 0.085, 0.07]} rotation={[0, 0, side * -0.04]} castShadow>
            <boxGeometry args={[0.15, 0.11, 0.27]} />
            <meshStandardMaterial color="#e3e5dc" roughness={0.52} />
          </mesh>
          <mesh position={[side * 0.11, 0.145, 0.07]} castShadow>
            <boxGeometry args={[0.155, 0.025, 0.275]} />
            <meshStandardMaterial color="#b4c29d" roughness={0.8} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.77, -0.015]} castShadow>
        <capsuleGeometry args={[0.22, 0.2, 4, 10]} />
        <meshStandardMaterial color="#303a35" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.17, 0]} castShadow>
        <capsuleGeometry args={[0.235, 0.48, 5, 12]} />
        <meshStandardMaterial color={shirt} roughness={0.62} />
      </mesh>
      <mesh position={[0, 1.43, 0.015]}>
        <boxGeometry args={[0.17, 0.055, 0.2]} />
        <meshStandardMaterial color="#e8e9df" roughness={0.68} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={`arm-${side}`}
          position={[side * 0.285, 1.17, side === 1 ? 0.06 : 0]}
          rotation={[side === 1 ? -0.12 : 0.08, 0, side * -0.34]}
          castShadow
        >
          <capsuleGeometry args={[0.073, 0.32, 4, 8]} />
          <meshStandardMaterial color={shirt} roughness={0.68} />
        </mesh>
      ))}
      <mesh position={[0.39, 0.97, 0.12]}>
        <sphereGeometry args={[0.075, 12, 10]} />
        <meshStandardMaterial color="#c99875" roughness={0.78} />
      </mesh>
      <mesh position={[-0.38, 0.98, 0.015]}>
        <sphereGeometry args={[0.068, 12, 10]} />
        <meshStandardMaterial color="#c99875" roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.54, 0]}>
        <cylinderGeometry args={[0.075, 0.085, 0.16, 12]} />
        <meshStandardMaterial color="#c99875" roughness={0.76} />
      </mesh>
      <mesh position={[0, 1.77, 0]} castShadow>
        <sphereGeometry args={[0.17, 20, 16]} />
        <meshStandardMaterial color="#c99875" roughness={0.82} />
      </mesh>
      <mesh position={[0, 1.855, -0.015]}>
        <sphereGeometry args={[0.174, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#302822" roughness={0.92} />
      </mesh>
      <group position={[0.43, 0.99, 0.22]} rotation={[0.12, 0, -0.15]}>
        <mesh position={[0, -0.23, 0.015]}>
          <cylinderGeometry args={[0.024, 0.033, 0.28, 10]} />
          <meshStandardMaterial color="#8f9b88" roughness={0.56} />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <extrudeGeometry
            args={[
              racketShape,
              { depth: 0.04, bevelEnabled: true, bevelSegments: 1, bevelSize: 0.012, bevelThickness: 0.01 },
            ]}
          />
          <meshStandardMaterial color="#344139" metalness={0.18} roughness={0.46} side={THREE.DoubleSide} />
        </mesh>
        {[-0.07, 0, 0.07].flatMap((x) =>
          [-0.08, 0.03, 0.14].map((y) => (
            <mesh key={`racket-hole-${x}-${y}`} position={[x, y + 0.02, 0.061]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.006, 8]} />
              <meshBasicMaterial color="#18211c" side={THREE.DoubleSide} />
            </mesh>
          )),
        )}
      </group>
    </group>
  );
}

function PlayerGroup({ playersCount }: { playersCount: number }) {
  const playerPositions = getPlayerPositions(playersCount);
  return (
    <group>
      {playerPositions.map((position, index) => (
        <Player
          key={`${position[0]}-${position[2]}`}
          position={position}
          shirt={index % 2 === 0 ? '#d2e985' : '#e5eee2'}
        />
      ))}
    </group>
  );
}

function LightTower({
  zone,
  dispatch,
  selected,
}: {
  zone: CourtDigitalTwinState['lighting']['zones'][number];
  dispatch: Dispatch<TwinAction>;
  selected: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    dispatch({ type: 'select-element', element: zone.id });
  };
  const [x, , z] = zone.position;
  const intensity = zone.on ? zone.intensity / 100 : 0;

  return (
    <group position={[x, 0, z]} onClick={handleClick} onPointerOver={() => setHovered(true)} onPointerOut={() => setHovered(false)}>
      <mesh position={[0, 1.9, 0]}>
        <cylinderGeometry args={[0.065, 0.105, 3.8, 12]} />
        <meshStandardMaterial color={hovered || selected ? '#c4f06a' : '#66756c'} metalness={0.76} roughness={0.28} />
      </mesh>
      <mesh position={[0, 3.83, 0]}>
        <boxGeometry args={[0.14, 0.12, 0.14]} />
        <meshStandardMaterial color="#839087" metalness={0.68} roughness={0.32} />
      </mesh>
      <RoundedBox args={[0.56, 0.18, 0.32]} radius={0.05} position={[0, 3.87, 0]}>
        <meshStandardMaterial
          color={zone.on ? '#dce6d0' : '#4a534d'}
          emissive={zone.on ? '#dcf6aa' : '#101410'}
          emissiveIntensity={zone.on ? intensity * 0.8 : 0}
          metalness={0.18}
          roughness={0.28}
        />
      </RoundedBox>
      <mesh position={[0, 3.87, 0.166]}>
        <boxGeometry args={[0.42, 0.09, 0.012]} />
        <meshStandardMaterial
          color={zone.on ? '#fffde8' : '#343c36'}
          emissive={zone.on ? '#fff1be' : '#101410'}
          emissiveIntensity={intensity * 0.5}
          roughness={0.24}
        />
      </mesh>
      {zone.on && (
        <spotLight
          position={[0, 3.8, 0]}
          target-position={[-x, 0, -z]}
          angle={0.7}
          penumbra={0.65}
          intensity={intensity * 11}
          distance={15}
          color="#e4f8be"
          castShadow={false}
        />
      )}
    </group>
  );
}

function HvacUnit({
  dispatch,
  selected,
}: {
  dispatch: Dispatch<TwinAction>;
  selected: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const select = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    dispatch({ type: 'select-element', element: 'climate' });
  };
  return (
    <group
      position={[0, 2.5, -5.3]}
      onClick={select}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      <RoundedBox args={[1.5, 0.72, 0.34]} radius={0.09}>
        <meshStandardMaterial color={selected || hovered ? '#c4f06a' : '#bdc8be'} metalness={0.3} roughness={0.42} />
      </RoundedBox>
      <mesh position={[0, 0, 0.18]}>
        <boxGeometry args={[1.05, 0.045, 0.025]} />
        <meshStandardMaterial color="#344139" />
      </mesh>
      <mesh position={[0, -0.11, 0.18]}>
        <boxGeometry args={[1.05, 0.045, 0.025]} />
        <meshStandardMaterial color="#344139" />
      </mesh>
    </group>
  );
}

function Scene({ state, dispatch }: PadelCourt3DProps) {
  return (
    <>
      <color attach="background" args={['#18211c']} />
      <fog attach="fog" args={['#18211c', 24, 46]} />
      <ambientLight intensity={0.68} />
      <directionalLight position={[4, 12, 5]} intensity={1.6} color="#f3f5dc" />
      <Environment preset="warehouse" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.32, 0]} receiveShadow>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color="#18211c" roughness={0.94} />
      </mesh>
      {Array.from({ length: 9 }, (_, index) => (
        <mesh
          key={`turf-${index}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.044, -4.45 + index * 1.1125]}
          receiveShadow
        >
          <planeGeometry args={[20, 1.12]} />
          <meshStandardMaterial
            color={index % 2 === 0 ? '#39775f' : '#34715a'}
            roughness={0.94}
          />
        </mesh>
      ))}
      <CourtFrame
        fog={state.climate.glassFogLevel}
        selected={state.selectedElement === 'court'}
        onSelect={() => dispatch({ type: 'select-element', element: 'court' })}
      />
      <CourtNet />
      {state.lighting.zones.map((zone) => (
        <LightTower
          key={zone.id}
          zone={zone}
          dispatch={dispatch}
          selected={state.selectedElement === zone.id}
        />
      ))}
      <HvacUnit dispatch={dispatch} selected={state.selectedElement === 'climate'} />
      <PlayerGroup playersCount={state.occupancy.playersCount} />
      {state.occupancy.playersCount > 0 && (
        <mesh position={[0.65, 0.055, 0.72]} castShadow>
          <sphereGeometry args={[0.038, 14, 12]} />
          <meshStandardMaterial color="#d6ed83" roughness={0.58} />
        </mesh>
      )}
      <ContactShadows position={[0, -0.2, 0]} opacity={0.38} scale={26} blur={2.2} far={8} />
      <OrbitControls
        makeDefault
        target={[0, 0.7, 0]}
        minDistance={16}
        maxDistance={42}
        minPolarAngle={0.35}
        maxPolarAngle={Math.PI / 2.08}
        enableDamping
        dampingFactor={0.08}
      />
    </>
  );
}

function CourtFallback({ state }: { state: CourtDigitalTwinState }) {
  const players = getPlayerPositions(state.occupancy.playersCount);

  return (
    <div
      className="court-fallback"
      role="img"
      aria-label={`Vista 2D de la pista: ${state.occupancy.playersCount} jugadores y ${state.lighting.zones.filter((zone) => zone.on).length} focos encendidos`}
    >
      <div className="court-fallback__surface">
        <span className="court-fallback__center-line" />
        <span className="court-fallback__net" />
        <span className="court-fallback__service-line court-fallback__service-line--left" />
        <span className="court-fallback__service-line court-fallback__service-line--right" />
        {state.lighting.zones.map((zone) => (
          <span
            className={`court-fallback__light${zone.on ? ' court-fallback__light--on' : ''}`}
            key={zone.id}
            title={`Foco ${zone.label}: ${zone.on ? 'encendido' : 'apagado'}`}
          />
        ))}
        {players.map(([x, , z], index) => (
          <span
            className={`court-fallback__player court-fallback__player--${index % 2 === 0 ? 'lime' : 'white'}`}
            key={`${x}-${z}`}
            style={{ left: `${((x + 10) / 20) * 100}%`, top: `${((z + 5) / 10) * 100}%` }}
          />
        ))}
      </div>
      <p>Vista 2D · pista de 20 × 10 m · usa los controles accesibles debajo para modificarla.</p>
    </div>
  );
}

const selectedLabel: Record<SelectionId, string> = {
  court: 'Pista · 20 × 10 m',
  climate: 'Climatización',
  FOCO_NO: 'Foco noroeste',
  FOCO_NE: 'Foco noreste',
  FOCO_SO: 'Foco suroeste',
  FOCO_SE: 'Foco sureste',
};

export function PadelCourt3D({ state, dispatch }: PadelCourt3DProps) {
  return (
    <section className="court-stage" aria-label="Visualización 3D de la pista">
      <p className="sr-only" aria-live="polite">
        Pista de pádel de 20 por 10 metros. {state.occupancy.playersCount} jugadores.
        {' '}{state.lighting.zones.filter((zone) => zone.on).length} focos encendidos.
        La iluminación, climatización y ocupación se pueden controlar en el panel de escenarios.
      </p>
      <div className="stage-label">
        <span className="stage-label__dot" />
        <span>VISTA EN DIRECTO</span>
        <span className="stage-label__divider" />
        <span className="stage-label__selection">{selectedLabel[state.selectedElement]}</span>
      </div>
      <div className="stage-dimensions stage-dimensions--length">20 m</div>
      <div className="stage-dimensions stage-dimensions--width">10 m</div>
      <CanvasErrorBoundary fallback={<CourtFallback state={state} />}>
        <Canvas
          camera={{ position: [20, 19, 22], fov: 38 }}
          dpr={[1, 1.75]}
          shadows
          gl={{ antialias: true, alpha: false }}
          role="img"
          aria-label={`Gemelo 3D de la pista, ${state.occupancy.playersCount} jugadores`}
          fallback={<CourtFallback state={state} />}
          onCreated={({ gl }) => {
            gl.setClearColor('#18211c');
          }}
        >
          <Scene state={state} dispatch={dispatch} />
        </Canvas>
      </CanvasErrorBoundary>
      <div className="stage-hint">ARRASTRA PARA ORBITAR <span>·</span> RUEDA PARA ZOOM</div>
    </section>
  );
}
