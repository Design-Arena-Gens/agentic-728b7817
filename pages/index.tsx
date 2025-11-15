import Head from 'next/head';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

const CanvasGame = dynamic(() => import('../components/CanvasGame'), { ssr: false });

export default function Home() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  return (
    <>
      <Head>
        <title>3D RPG</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
      </Head>
      <main style={{ height: '100vh', width: '100vw', overflow: 'hidden' }}>
        {ready && <CanvasGame />}
      </main>
    </>
  );
}
