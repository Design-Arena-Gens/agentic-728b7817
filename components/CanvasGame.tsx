import { Canvas } from '@react-three/fiber';
import { Suspense } from 'react';
import { OrbitControls, Sky, Stats } from '@react-three/drei';
import GameScene from './GameScene';

export default function CanvasGame() {
  return (
    <>
      <Canvas shadows camera={{ fov: 60, position: [0, 6, 12] }} dpr={[1, 2]}>
        <color attach="background" args={["#10131a"]} />
        <ambientLight intensity={0.5} />
        <directionalLight castShadow position={[8, 10, 5]} intensity={1.1} shadow-mapSize={[1024, 1024]}>
          <orthographicCamera attach="shadow-camera" args={[-20, 20, 20, -20, 1, 50]} />
        </directionalLight>
        <Suspense fallback={null}>
          <GameScene />
        </Suspense>
        <Sky sunPosition={[100, 20, 100]} turbidity={6} rayleigh={4} mieCoefficient={0.02} mieDirectionalG={0.9} />
        {/* Uncomment to debug performance */}
        {/* <Stats /> */}
        {/* <OrbitControls /> */}
      </Canvas>
    </>
  );
}
