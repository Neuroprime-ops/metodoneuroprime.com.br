import { useCallback, useEffect, useState } from 'react';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { MethodologySection } from './components/MethodologySection';
import { PillarsBentoSection } from './components/PillarsBentoSection';
import { TestimonialsSection } from './components/TestimonialsSection';
import { DiagnosticQuizSection } from './components/DiagnosticQuizSection';
import { Footer } from './components/Footer';
import { SheetsWorkspacePanel } from './components/SheetsWorkspaceModal';
import { initAnalytics } from './lib/analytics';
import type { PillarKey } from './lib/quizEngine';

export default function App() {
  const [preferredPillar, setPreferredPillar] = useState<PillarKey | null>(null);
  const [showSheetsModal, setShowSheetsModal] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('export') === 'sheets' || window.location.hash === '#exportar';
  });

  useEffect(() => {
    initAnalytics();
  }, []);

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleStartQuiz = useCallback(() => {
    scrollToSection('avaliacao');
  }, [scrollToSection]);

  const handleSelectPillar = useCallback(
    (pillar: PillarKey) => {
      setPreferredPillar(pillar);
      scrollToSection('avaliacao');
    },
    [scrollToSection]
  );

  const handleClearPreferredPillar = useCallback(() => {
    setPreferredPillar(null);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header onStartQuiz={handleStartQuiz} />
      <main className="flex-1">
        <HeroSection
          onStartQuiz={handleStartQuiz}
          onExploreMethod={() => scrollToSection('metodo')}
        />
        <MethodologySection />
        <PillarsBentoSection onSelectPillar={handleSelectPillar} />
        <TestimonialsSection />
        <DiagnosticQuizSection
          preferredPillar={preferredPillar}
          onClearPreferredPillar={handleClearPreferredPillar}
        />
      </main>
      <Footer onOpenSheetsPanel={() => setShowSheetsModal(true)} />
      {showSheetsModal && (
        <SheetsWorkspacePanel isModal onClose={() => setShowSheetsModal(false)} />
      )}
    </div>
  );
}
