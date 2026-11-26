import { useState } from 'react';
import { Menu, X } from 'lucide-react';

interface HeaderProps {
  onStartQuiz: () => void;
}

export function Header({ onStartQuiz }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (sectionId: string) => {
    setMobileOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-slate-50/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <a
          href="#inicio"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('inicio');
          }}
          className="font-display text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800 rounded"
        >
          Método NeuroPrime
        </a>

        {/* Zone 2: 4 concise single-line text nav links */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <a
            href="#metodo"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('metodo');
            }}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-slate-900"
          >
            O Método
          </a>
          <a
            href="#areas"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('areas');
            }}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-slate-900"
          >
            Áreas
          </a>
          <a
            href="#resultados"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('resultados');
            }}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-slate-900"
          >
            Resultados
          </a>
          <a
            href="#avaliacao"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('avaliacao');
            }}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-slate-900"
          >
            Avaliação
          </a>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onStartQuiz();
            }}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 active:scale-[0.99] rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-900 focus-visible:ring-offset-2"
          >
            Iniciar Avaliação
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-200 bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleNavClick('metodo')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            O Método
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('areas')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Áreas
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('resultados')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Resultados
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('avaliacao')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Avaliação
          </button>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onStartQuiz();
              }}
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg transition-colors"
            >
              Iniciar Avaliação
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
