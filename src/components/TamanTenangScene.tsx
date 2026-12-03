import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { GardenElement } from '../types/sehatjiwa';
import { calculateBreathingPhase, moodToGardenInfo } from '../utils/logic';

const _vec = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function checkWebGlAvailable(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

class SceneErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function StudioEnvironmentSetup() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.45;
    return () => {
      scene.environment = null;
      envTex.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  return null;
}

function SoftwareGlPacer({
  isSoftwareGl,
  active,
  reduceMotion,
}: {
  isSoftwareGl: boolean;
  active: boolean;
  reduceMotion: boolean;
}) {
  const { invalidate, gl } = useThree();

  useEffect(() => {
    if (!isSoftwareGl || reduceMotion) return;
    let cancelled = false;
    let timerId = 0;

    const scheduleNext = () => {
      if (cancelled) return;
      const context = gl.getContext() as WebGL2RenderingContext | null;
      if (context && typeof context.fenceSync === 'function') {
        const sync = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
        context.flush();
        const poll = () => {
          if (cancelled) {
            if (sync) context.deleteSync(sync);
            return;
          }
          const status = sync ? context.getSyncParameter(sync, context.SYNC_STATUS) : context.SIGNALED;
          if (status === context.UNSIGNALED) {
            timerId = window.setTimeout(poll, 10);
          } else {
            if (sync) context.deleteSync(sync);
            timerId = window.setTimeout(() => {
              if (!cancelled) {
                invalidate();
                scheduleNext();
              }
            }, active ? 90 : 280);
          }
        };
        timerId = window.setTimeout(poll, 10);
      } else {
        timerId = window.setTimeout(() => {
          if (!cancelled) {
            invalidate();
            scheduleNext();
          }
        }, active ? 95 : 280);
      }
    };

    invalidate();
    scheduleNext();

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [isSoftwareGl, active, reduceMotion, invalidate, gl]);

  return null;
}

function BreathingOrb({
  elapsedRef,
  isBreathing,
  reduceMotion,
}: {
  elapsedRef: React.MutableRefObject<number>;
  isBreathing: boolean;
  reduceMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const basePositions = useRef<Float32Array | null>(null);
  const currentScale = useRef(0.95);
  const timeRef = useRef(0);

  const geometry = useMemo(() => {
    const geo = new THREE.IcosahedronGeometry(0.54, 3);
    basePositions.current = new Float32Array(geo.attributes.position.array);
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    timeRef.current += dt;

    const targetScale = isBreathing
      ? calculateBreathingPhase(elapsedRef.current).scaleFactor
      : 0.96 + (reduceMotion ? 0 : Math.sin(timeRef.current * 1.1) * 0.03);

    if (reduceMotion) {
      currentScale.current = targetScale;
    } else {
      currentScale.current = THREE.MathUtils.damp(currentScale.current, targetScale, 5.5, dt);
    }

    if (groupRef.current) {
      groupRef.current.scale.setScalar(currentScale.current);
      groupRef.current.position.y =
        0.74 + (reduceMotion ? 0 : Math.sin(timeRef.current * 0.9) * 0.035);
      if (!reduceMotion) {
        groupRef.current.rotation.y += dt * 0.14;
      }
    }

    if (meshRef.current && basePositions.current && !reduceMotion) {
      const posAttr = meshRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const base = basePositions.current;
      const t = timeRef.current * 1.4;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const bz = base[i * 3 + 2];
        const wave =
          Math.sin(bx * 3.8 + t) * Math.cos(by * 3.4 - t * 0.8) * Math.sin(bz * 3.6 + t * 0.6);
        const factor = 1 + wave * 0.045;
        _vec.set(bx * factor, by * factor, bz * factor);
        posAttr.setXYZ(i, _vec.x, _vec.y, _vec.z);
      }
      posAttr.needsUpdate = true;
      meshRef.current.geometry.computeVertexNormals();
    }
  });

  return (
    <group>
      {/* Subtle grounded pedestal ring under orb */}
      <mesh position={[0, 0.105, 0]} receiveShadow>
        <cylinderGeometry args={[0.42, 0.5, 0.04, 24]} />
        <meshStandardMaterial color="#D4E8E2" roughness={0.9} metalness={0.0} />
      </mesh>
      <group ref={groupRef} position={[0, 0.74, 0]}>
        <mesh ref={meshRef} geometry={geometry} castShadow>
          <meshStandardMaterial
            color="#5BB8A4"
            roughness={0.62}
            metalness={0.04}
          />
        </mesh>
        {/* Inner soft mint core ring accent */}
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1.05, 1.05, 0.2]}>
          <torusGeometry args={[0.46, 0.015, 8, 28]} />
          <meshStandardMaterial color="#BFE6DA" roughness={0.75} metalness={0.02} />
        </mesh>
      </group>
    </group>
  );
}

function MintIsland() {
  return (
    <group position={[0, 0, 0]}>
      {/* Main top meadow disc */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <cylinderGeometry args={[1.9, 1.84, 0.14, 32]} />
        <meshStandardMaterial color="#D9ECE6" roughness={0.92} metalness={0.0} />
      </mesh>
      {/* Mid earth rim */}
      <mesh position={[0, -0.1, 0]} receiveShadow>
        <cylinderGeometry args={[1.82, 1.48, 0.18, 28]} />
        <meshStandardMaterial color="#B8D5CC" roughness={0.95} metalness={0.0} />
      </mesh>
      {/* Tapered floating bottom */}
      <mesh position={[0, -0.28, 0]}>
        <cylinderGeometry args={[1.46, 0.65, 0.24, 18]} />
        <meshStandardMaterial color="#9BBFB5" roughness={0.96} metalness={0.0} />
      </mesh>
      {/* Subtle perimeter low-poly stepping pebbles */}
      {[0, 1.3, 2.7, 4.1, 5.2].map((angle, i) => (
        <mesh
          key={i}
          position={[Math.cos(angle) * 1.66, 0.11, Math.sin(angle) * 1.66]}
          rotation={[0.2, angle, 0.1]}
          scale={[1.1, 0.55, 0.9]}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[0.11, 0]} />
          <meshStandardMaterial color="#C8DBD5" roughness={0.88} metalness={0.02} />
        </mesh>
      ))}
    </group>
  );
}

function GardenElementMesh({
  element,
  selected,
  onSelect,
  reduceMotion,
}: {
  element: GardenElement;
  selected: boolean;
  onSelect: (el: GardenElement) => void;
  reduceMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const currentGrow = useRef(reduceMotion ? 1 : 0.05);
  const info = moodToGardenInfo(element.mood);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    if (reduceMotion) {
      currentGrow.current = 1;
    } else if (currentGrow.current < 0.999) {
      currentGrow.current = THREE.MathUtils.damp(currentGrow.current, 1, 4.5, Math.min(delta, 0.1));
    }
    const selBoost = selected ? 1.18 : 1;
    groupRef.current.scale.setScalar(element.scale * currentGrow.current * selBoost);
  });

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onSelect(element);
  };

  return (
    <group
      ref={groupRef}
      position={[element.x, 0.11, element.z]}
      rotation={[0, element.rotation, 0]}
      onClick={handleClick}
    >
      {/* Invisible forgiving tap target */}
      <mesh position={[0, 0.18, 0]} visible={false}>
        <cylinderGeometry args={[0.22, 0.22, 0.36, 8]} />
        <meshBasicMaterial />
      </mesh>

      {selected && (
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.15, 0.2, 20]} />
          <meshStandardMaterial color="#2E7D6E" roughness={0.8} side={THREE.DoubleSide} />
        </mesh>
      )}

      {element.kind === 'bunga_mint' && (
        <group>
          <mesh position={[0, 0.12, 0]} castShadow>
            <cylinderGeometry args={[0.02, 0.028, 0.24, 6]} />
            <meshStandardMaterial color={info.secondaryColor} roughness={0.85} />
          </mesh>
          <mesh position={[-0.06, 0.09, 0]} rotation={[0, 0, 0.6]} scale={[1.2, 0.4, 0.6]}>
            <dodecahedronGeometry args={[0.05, 0]} />
            <meshStandardMaterial color="#4D9E8E" roughness={0.82} />
          </mesh>
          <mesh position={[0.06, 0.11, 0.02]} rotation={[0, 0.4, -0.6]} scale={[1.2, 0.4, 0.6]}>
            <dodecahedronGeometry args={[0.045, 0]} />
            <meshStandardMaterial color="#4D9E8E" roughness={0.82} />
          </mesh>
          {[0, 1, 2, 3, 4].map((p) => {
            const a = (p / 5) * Math.PI * 2;
            return (
              <mesh
                key={p}
                position={[Math.cos(a) * 0.065, 0.24, Math.sin(a) * 0.065]}
                rotation={[0.35, -a, 0]}
                scale={[1.1, 0.45, 0.85]}
                castShadow
              >
                <dodecahedronGeometry args={[0.055, 0]} />
                <meshStandardMaterial color={info.hexColor} roughness={0.72} />
              </mesh>
            );
          })}
          <mesh position={[0, 0.25, 0]}>
            <dodecahedronGeometry args={[0.045, 0]} />
            <meshStandardMaterial color="#F7E3A1" roughness={0.65} />
          </mesh>
        </group>
      )}

      {element.kind === 'daun_teal' && (
        <group>
          <mesh position={[0, 0.04, 0]} castShadow>
            <cylinderGeometry args={[0.024, 0.032, 0.08, 6]} />
            <meshStandardMaterial color="#256A5D" roughness={0.88} />
          </mesh>
          <mesh position={[-0.05, 0.14, 0]} rotation={[0.1, 0, 0.45]} scale={[0.7, 1.6, 0.35]} castShadow>
            <dodecahedronGeometry args={[0.07, 0]} />
            <meshStandardMaterial color={info.hexColor} roughness={0.78} />
          </mesh>
          <mesh position={[0.05, 0.12, 0.02]} rotation={[-0.1, 0.4, -0.5]} scale={[0.65, 1.4, 0.35]} castShadow>
            <dodecahedronGeometry args={[0.065, 0]} />
            <meshStandardMaterial color="#78C2B0" roughness={0.76} />
          </mesh>
          <mesh position={[0, 0.18, -0.02]} rotation={[0.25, 0, 0]} scale={[0.55, 1.2, 0.3]} castShadow>
            <dodecahedronGeometry args={[0.055, 0]} />
            <meshStandardMaterial color={info.secondaryColor} roughness={0.8} />
          </mesh>
        </group>
      )}

      {element.kind === 'batu_peach' && (
        <group>
          <mesh position={[-0.02, 0.05, 0]} scale={[1.25, 0.7, 1.0]} castShadow receiveShadow>
            <dodecahedronGeometry args={[0.095, 0]} />
            <meshStandardMaterial color={info.hexColor} roughness={0.88} />
          </mesh>
          <mesh position={[0.08, 0.04, 0.05]} rotation={[0.2, 0.8, 0]} scale={[1.0, 0.65, 0.85]} castShadow>
            <dodecahedronGeometry args={[0.065, 0]} />
            <meshStandardMaterial color={info.secondaryColor} roughness={0.84} />
          </mesh>
          <mesh position={[-0.03, 0.11, -0.01]} rotation={[0.1, 0.4, 0.2]} scale={[0.9, 0.65, 0.85]} castShadow>
            <dodecahedronGeometry args={[0.052, 0]} />
            <meshStandardMaterial color="#F7D2BD" roughness={0.82} />
          </mesh>
        </group>
      )}

      {element.kind === 'embun_lilac' && (
        <group>
          <mesh position={[0, 0.03, 0]} scale={[1.3, 0.3, 1.1]} castShadow>
            <dodecahedronGeometry args={[0.09, 0]} />
            <meshStandardMaterial color="#79B4A4" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.12, 0]} scale={[0.85, 1.15, 0.85]} castShadow>
            <octahedronGeometry args={[0.085, 1]} />
            <meshStandardMaterial color={info.hexColor} roughness={0.42} metalness={0.05} />
          </mesh>
          <mesh position={[0.07, 0.08, 0.04]} scale={[0.7, 0.9, 0.7]}>
            <octahedronGeometry args={[0.048, 0]} />
            <meshStandardMaterial color={info.secondaryColor} roughness={0.55} />
          </mesh>
        </group>
      )}

      {element.kind === 'kelopak_peach' && (
        <group>
          <mesh position={[0, 0.035, 0]} scale={[1.2, 0.3, 1.2]}>
            <cylinderGeometry args={[0.1, 0.11, 0.04, 8]} />
            <meshStandardMaterial color="#6FAF9F" roughness={0.85} />
          </mesh>
          {[0, 1, 2, 3].map((p) => {
            const a = (p / 4) * Math.PI * 2 + 0.3;
            return (
              <mesh
                key={p}
                position={[Math.cos(a) * 0.06, 0.1, Math.sin(a) * 0.06]}
                rotation={[0.5, -a, 0]}
                scale={[0.9, 1.1, 0.45]}
                castShadow
              >
                <dodecahedronGeometry args={[0.065, 0]} />
                <meshStandardMaterial color={info.hexColor} roughness={0.75} />
              </mesh>
            );
          })}
          <mesh position={[0, 0.12, 0]}>
            <dodecahedronGeometry args={[0.05, 0]} />
            <meshStandardMaterial color={info.secondaryColor} roughness={0.72} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function Garden2DFallback({
  elements,
  elapsedSeconds,
  isBreathing,
  selectedId,
  onSelectElement,
}: {
  elements: GardenElement[];
  elapsedSeconds: number;
  isBreathing: boolean;
  selectedId: string | null;
  onSelectElement: (el: GardenElement) => void;
}) {
  const breathing = calculateBreathingPhase(elapsedSeconds);
  const diameter = isBreathing ? Math.round(108 * breathing.scaleFactor) : 112;

  return (
    <div
      className="w-full h-full bg-[#EEF4F2] flex flex-col items-center justify-between p-4 rounded-[20px] border border-[#E4ECE9]"
      data-testid="garden-2d-fallback"
    >
      <div className="flex-1 flex items-center justify-center">
        <div
          className="rounded-full bg-[#5BB8A4] border-8 border-[#D4E8E2] flex items-center justify-center transition-all duration-300"
          style={{ width: diameter, height: diameter }}
        >
          <div className="w-12 h-12 rounded-full bg-[#9ADCC9]" />
        </div>
      </div>

      <div className="w-full pt-2">
        <p className="text-[11px] font-medium text-[#6F7F7A] mb-1.5 text-center">
          Elemen tamanmu ({elements.length})
        </p>
        <div className="flex flex-wrap items-center justify-center gap-1.5 max-h-[64px] overflow-y-auto">
          {elements.map((el) => {
            const info = moodToGardenInfo(el.mood);
            const active = el.id === selectedId;
            return (
              <button
                key={el.id}
                type="button"
                onClick={() => onSelectElement(el)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                  active
                    ? 'border-[#2E7D6E] bg-white text-[#1F2A27]'
                    : 'border-transparent text-[#1F2A27]'
                }`}
                style={{ backgroundColor: active ? '#FFFFFF' : info.hexColor }}
              >
                {info.elementName}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export interface TamanTenangSceneProps {
  elements: GardenElement[];
  elapsedRef: React.MutableRefObject<number>;
  elapsedSnapshot: number;
  isBreathing: boolean;
  reduceMotion: boolean;
  selectedElementId: string | null;
  onSelectElement: (el: GardenElement) => void;
}

export function TamanTenangScene({
  elements,
  elapsedRef,
  elapsedSnapshot,
  isBreathing,
  reduceMotion,
  selectedElementId,
  onSelectElement,
}: TamanTenangSceneProps) {
  const [webglLost, setWebglLost] = useState(false);
  const webglAvailable = useMemo(() => checkWebGlAvailable(), []);
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);

  const fallbackView = (
    <Garden2DFallback
      elements={elements}
      elapsedSeconds={elapsedSnapshot}
      isBreathing={isBreathing}
      selectedId={selectedElementId}
      onSelectElement={onSelectElement}
    />
  );

  if (!webglAvailable || webglLost) {
    return fallbackView;
  }

  return (
    <SceneErrorBoundary fallback={fallbackView}>
      <div
        className="w-full h-full rounded-[20px] overflow-hidden bg-[#EEF4F2] border border-[#E4ECE9] relative"
        data-testid="taman-tenang-canvas-wrap"
      >
        <Canvas
          dpr={isSoftwareGl ? 1 : [1, 2]}
          shadows={!isSoftwareGl}
          frameloop={isSoftwareGl || reduceMotion ? 'demand' : 'always'}
          camera={{ position: [0, 2.35, 3.65], fov: 40, near: 0.1, far: 40 }}
          gl={{
            antialias: !isSoftwareGl,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            canvas.addEventListener('webglcontextlost', (e) => {
              e.preventDefault();
              setWebglLost(true);
            });
            canvas.addEventListener('webglcontextrestored', () => {
              setWebglLost(false);
            });
          }}
        >
          <color attach="background" args={['#EEF4F2']} />
          <fog attach="fog" args={['#EEF4F2', 6, 15]} />

          <StudioEnvironmentSetup />
          <SoftwareGlPacer
            isSoftwareGl={isSoftwareGl}
            active={isBreathing}
            reduceMotion={reduceMotion}
          />

          <hemisphereLight args={['#FFFFFF', '#B6D6CC', 0.95]} />
          <directionalLight
            position={[3.5, 5.5, 3.2]}
            intensity={1.1}
            color="#FFF7EB"
            castShadow={!isSoftwareGl}
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
            shadow-camera-left={-2.5}
            shadow-camera-right={2.5}
            shadow-camera-top={2.5}
            shadow-camera-bottom={-2.5}
            shadow-bias={-0.0005}
          />

          <MintIsland />
          <BreathingOrb
            elapsedRef={elapsedRef}
            isBreathing={isBreathing}
            reduceMotion={reduceMotion}
          />

          {elements.map((el) => (
            <GardenElementMesh
              key={el.id}
              element={el}
              selected={el.id === selectedElementId}
              onSelect={onSelectElement}
              reduceMotion={reduceMotion}
            />
          ))}

          <OrbitControls
            enablePan={false}
            enableZoom={true}
            enableRotate={true}
            enableDamping={!isSoftwareGl && !reduceMotion}
            dampingFactor={0.08}
            minDistance={2.6}
            maxDistance={5.2}
            minPolarAngle={Math.PI / 5}
            maxPolarAngle={Math.PI / 2.25}
            target={[0, 0.45, 0]}
          />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
