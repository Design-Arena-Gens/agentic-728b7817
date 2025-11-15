import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useKeyboard } from './useKeyboard';
import HUD from './HUD';

type Enemy = { id: number; position: THREE.Vector3; velocity: THREE.Vector3; health: number };

const WORLD_BOUND = 40;
const ENEMY_COUNT = 8;

export default function GameScene() {
  const keysRef = useKeyboard();
  const { camera } = useThree();

  // Player
  const playerPos = useRef(new THREE.Vector3(0, 1, 0));
  const playerVel = useRef(new THREE.Vector3());
  const playerDir = useRef(new THREE.Vector3());
  const yaw = useRef(0);
  const pitch = useRef(0);

  const [health, setHealth] = useState(100);
  const maxHealth = 100;
  const [score, setScore] = useState(0);

  const [attackWindow, setAttackWindow] = useState<number>(0);
  const lastEnemyHitTime = useRef<Record<number, number>>({});

  const enemies = useRef<Enemy[]>([]);
  const groundRef = useRef<THREE.Mesh>(null!);
  const obstacles = useRef<THREE.Mesh[]>([]);

  // Setup pointer lock look controls
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement) {
        const sensitivity = 0.0025;
        yaw.current -= e.movementX * sensitivity;
        pitch.current -= e.movementY * sensitivity;
        pitch.current = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, pitch.current));
      }
    };
    const onClick = () => {
      if (!document.pointerLockElement) document.body.requestPointerLock();
      // Start attack window on click
      setAttackWindow(performance.now());
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onClick);
    };
  }, []);

  // Initialize enemies
  useEffect(() => {
    const rng = new THREE.MathUtils.seededRandom();
    const spawns: Enemy[] = [];
    for (let i = 0; i < ENEMY_COUNT; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 12 + Math.random() * 20;
      spawns.push({
        id: i,
        position: new THREE.Vector3(Math.cos(angle) * radius, 1, Math.sin(angle) * radius),
        velocity: new THREE.Vector3(),
        health: 30,
      });
    }
    enemies.current = spawns;
  }, []);

  // Helper: move player
  const tmpForward = useMemo(() => new THREE.Vector3(), []);
  const tmpRight = useMemo(() => new THREE.Vector3(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    // Clamp dt for stability
    dt = Math.min(0.05, dt);

    // Compute direction from yaw/pitch
    const lookDir = playerDir.current.set(0, 0, -1).applyEuler(new THREE.Euler(pitch.current, yaw.current, 0, 'YXZ'));

    // Keyboard movement in ground plane (Y ignored)
    const keys = keysRef.current;
    tmpForward.copy(lookDir).setY(0).normalize();
    tmpRight.set(0, 1, 0).cross(tmpForward).normalize().multiplyScalar(-1);

    const speed = (keys.sprint ? 10 : 6);
    const accel = 30;
    const damping = 10;

    let moveX = 0, moveZ = 0;
    if (keys.forward) moveZ -= 1;
    if (keys.backward) moveZ += 1;
    if (keys.left) moveX -= 1;
    if (keys.right) moveX += 1;

    tmp.set(0, 0, 0);
    if (moveZ !== 0) tmp.add(tmpForward.clone().multiplyScalar(moveZ));
    if (moveX !== 0) tmp.add(tmpRight.clone().multiplyScalar(moveX));
    if (tmp.lengthSq() > 0) tmp.normalize().multiplyScalar(speed);

    // Accelerate toward target velocity
    playerVel.current.lerp(tmp, 1 - Math.exp(-accel * dt));
    // Apply damping when no input
    if (tmp.lengthSq() === 0) playerVel.current.multiplyScalar(Math.exp(-damping * dt));

    // Integrate position
    playerPos.current.addScaledVector(playerVel.current, dt);

    // Collide with world bounds
    playerPos.current.x = Math.max(-WORLD_BOUND + 1, Math.min(WORLD_BOUND - 1, playerPos.current.x));
    playerPos.current.z = Math.max(-WORLD_BOUND + 1, Math.min(WORLD_BOUND - 1, playerPos.current.z));

    // Camera follow (third-person)
    const camTarget = playerPos.current.clone().add(new THREE.Vector3(0, 1.6, 0));
    const camOffset = new THREE.Vector3(0, 2.5, 6).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw.current);
    const desiredCam = camTarget.clone().add(camOffset);
    camera.position.lerp(desiredCam, 1 - Math.exp(-6 * dt));
    camera.lookAt(camTarget);

    // Update enemies: chase and attack
    const now = performance.now();
    const attackActive = now - attackWindow < 220; // attack swings last ~220ms
    for (const e of enemies.current) {
      if (e.health <= 0) continue;
      const toPlayer = tmp.copy(playerPos.current).sub(e.position);
      const dist = toPlayer.length();
      // Chase
      if (dist > 0.001) {
        toPlayer.normalize();
        const targetSpeed = 3.5;
        e.velocity.lerp(toPlayer.multiplyScalar(targetSpeed), 1 - Math.exp(-3 * dt));
        e.position.addScaledVector(e.velocity, dt);
      }
      // Keep within bounds
      e.position.x = Math.max(-WORLD_BOUND + 2, Math.min(WORLD_BOUND - 2, e.position.x));
      e.position.z = Math.max(-WORLD_BOUND + 2, Math.min(WORLD_BOUND - 2, e.position.z));

      // Damage player on contact with cooldown per enemy
      if (dist < 1.6) {
        const last = lastEnemyHitTime.current[e.id] || 0;
        if (now - last > 600) {
          setHealth(h => Math.max(0, h - 6));
          lastEnemyHitTime.current[e.id] = now;
        }
      }

      // Player attack: damage enemies in a cone in front
      if (attackActive) {
        const forward = lookDir;
        const toEnemy = tmp.copy(e.position).sub(playerPos.current);
        const edist = toEnemy.length();
        if (edist < 3) {
          toEnemy.normalize();
          const angle = Math.acos(THREE.MathUtils.clamp(forward.dot(toEnemy), -1, 1));
          if (angle < Math.PI / 5) {
            // Within arc
            e.health -= 18 * dt * 10; // chunk per swing
            if (e.health <= 0) setScore(s => s + 100);
          }
        }
      }
    }

    // Respawn dead enemies occasionally
    for (const e of enemies.current) {
      if (e.health <= 0) {
        if (Math.random() < 0.005) {
          const angle = Math.random() * Math.PI * 2;
          const radius = 20 + Math.random() * 20;
          e.position.set(Math.cos(angle) * radius, 1, Math.sin(angle) * radius);
          e.health = 30;
          e.velocity.set(0, 0, 0);
        }
      }
    }
  });

  // Simple meshes
  return (
    <>
      {/* HUD overlay */}
      <HUD health={health} maxHealth={maxHealth} score={score} onLock={() => {}} />

      {/* Ground */}
      <mesh ref={groundRef} receiveShadow rotation-x={-Math.PI / 2} position={[0, 0, 0]}>
        <planeGeometry args={[WORLD_BOUND * 2, WORLD_BOUND * 2, 1, 1]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>

      {/* Decorative tiles grid */}
      {useMemo(() => {
        const tiles = [] as JSX.Element[];
        const step = 4;
        for (let x = -WORLD_BOUND; x < WORLD_BOUND; x += step) {
          for (let z = -WORLD_BOUND; z < WORLD_BOUND; z += step) {
            if ((x + z) % 8 === 0) {
              tiles.push(
                <mesh key={`t-${x}-${z}`} position={[x + step / 2, 0.01, z + step / 2]} rotation-x={-Math.PI / 2}>
                  <planeGeometry args={[step * 0.96, step * 0.96]} />
                  <meshStandardMaterial color="#0b1220" />
                </mesh>
              );
            }
          }
        }
        return tiles;
      }, [])}

      {/* Player */}
      <mesh castShadow position={playerPos.current.toArray()}>
        <capsuleGeometry args={[0.6, 0.8, 8, 16]} />
        <meshStandardMaterial color="#60a5fa" />
      </mesh>

      {/* Enemies */}
      {enemies.current.map(e => (
        <mesh key={e.id} castShadow position={e.position.toArray()}>
          <sphereGeometry args={[0.6, 16, 16]} />
          <meshStandardMaterial color={e.health > 0 ? '#ef4444' : '#111827'} emissive={e.health > 0 ? '#2b0000' : '#000000'} emissiveIntensity={0.6} />
        </mesh>
      ))}

      {/* Obstacles */}
      {useMemo(() => {
        const elems = [] as JSX.Element[];
        const rng = Math.random;
        for (let i = 0; i < 14; i++) {
          const x = (rng() * 2 - 1) * (WORLD_BOUND - 6);
          const z = (rng() * 2 - 1) * (WORLD_BOUND - 6);
          const h = 1 + rng() * 2;
          elems.push(
            <mesh key={`o-${i}`} position={[x, h / 2, z]} castShadow receiveShadow>
              <boxGeometry args={[2.2, h, 2.2]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
          );
        }
        return elems;
      }, [])}
    </>
  );
}
