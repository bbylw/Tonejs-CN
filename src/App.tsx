import { useEffect } from 'react';
import { prefetchTone } from './audio/toneLoader';
import { DocsSection } from './components/DocsSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { KeysSection } from './components/KeysSection';
import { Marquee } from './components/Marquee';
import { RhythmSection } from './components/RhythmSection';
import { SculptSection } from './components/SculptSection';

export default function App() {
  useEffect(() => {
    prefetchTone();
  }, []);

  return (
    <div className="site">
      <a className="skip-link" href="#hero-title">
        跳到主要内容
      </a>
      <Header />
      <main id="main">
        <Hero />
        <Marquee />
        <KeysSection />
        <RhythmSection />
        <SculptSection />
        <DocsSection />
      </main>
      <Footer />
    </div>
  );
}
