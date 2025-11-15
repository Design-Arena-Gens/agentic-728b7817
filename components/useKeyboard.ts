import { useEffect, useRef } from 'react';

export type Keys = {
  forward: boolean; backward: boolean; left: boolean; right: boolean; jump: boolean; sprint: boolean; attack: boolean;
};

export function useKeyboard() {
  const keysRef = useRef<Keys>({ forward: false, backward: false, left: false, right: false, jump: false, sprint: false, attack: false });

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW': keysRef.current.forward = true; break;
        case 'KeyS': keysRef.current.backward = true; break;
        case 'KeyA': keysRef.current.left = true; break;
        case 'KeyD': keysRef.current.right = true; break;
        case 'Space': keysRef.current.jump = true; break;
        case 'ShiftLeft': keysRef.current.sprint = true; break;
      }
    };
    const up = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW': keysRef.current.forward = false; break;
        case 'KeyS': keysRef.current.backward = false; break;
        case 'KeyA': keysRef.current.left = false; break;
        case 'KeyD': keysRef.current.right = false; break;
        case 'Space': keysRef.current.jump = false; break;
        case 'ShiftLeft': keysRef.current.sprint = false; break;
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);

  return keysRef;
}
