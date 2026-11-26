interface FooterProps {
  onOpenSheetsPanel: () => void;
}

export function Footer({ onOpenSheetsPanel }: FooterProps) {
  return (
    <footer className="bg-slate-950 text-slate-400 border-t border-slate-800">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-10 pb-10 border-b border-slate-800">
          <div className="max-w-md">
            <p className="font-display text-xl font-semibold text-white">Método NeuroPrime</p>
            <p className="mt-3 text-sm text-slate-400 leading-relaxed">
              Investigação, Liberação e Ressignificação de padrões emocionais e comportamentais nas áreas Profissional,
              Emocional e Relacionamentos.
            </p>
          </div>

          <nav aria-label="Links do rodapé" className="grid grid-cols-2 gap-x-12 gap-y-3 text-sm">
            <a href="#inicio" className="hover:text-white transition-colors">
              Início
            </a>
            <a href="#metodo" className="hover:text-white transition-colors">
              O Método
            </a>
            <a href="#areas" className="hover:text-white transition-colors">
              Áreas Avaliadas
            </a>
            <a href="#resultados" className="hover:text-white transition-colors">
              Resultados
            </a>
            <a href="#avaliacao" className="hover:text-white transition-colors">
              Iniciar Avaliação
            </a>
            <button
              type="button"
              onClick={onOpenSheetsPanel}
              className="text-left hover:text-white transition-colors cursor-pointer"
            >
              Central Google Workspace
            </button>
          </nav>
        </div>

        <div className="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            Aviso ético: este mapeamento por formulário tem a finalidade de identificar se o Método NeuroPrime é adequado ao seu momento atual — evitando que você invista em algo que não seja ideal para você — além de promover autoconhecimento. Não substitui a sessão de investigação que define o diagnóstico completo.
          </p>
          <p className="shrink-0">© {new Date().getFullYear()} Método NeuroPrime. Todos os direitos reservados.</p>
        </div>
      </div>
    </footer>
  );
}
