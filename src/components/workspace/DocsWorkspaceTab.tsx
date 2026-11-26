import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, FileText, PlusCircle, RefreshCw } from 'lucide-react';
import {
  getGoogleDocPreview,
  listGoogleDocs,
  type CapturedLeadRecord,
  type GoogleDocFileSummary,
  type GoogleDocPreview,
} from '../../lib/googleWorkspace';
import { buildLeadDocTemplate } from '../../lib/workspaceTemplates';

interface DocsWorkspaceTabProps {
  accessToken: string;
  activeLead?: CapturedLeadRecord | null;
  mutating: boolean;
  onError: (msg: string | null) => void;
  onRequestCreateDoc: (payload: {
    title: string;
    content: string;
    folderName: string;
  }) => void;
  refreshSignal: number;
}

export function DocsWorkspaceTab({
  accessToken,
  activeLead,
  mutating,
  onError,
  onRequestCreateDoc,
  refreshSignal,
}: DocsWorkspaceTabProps) {
  const initialTemplate = buildLeadDocTemplate(activeLead);
  const [title, setTitle] = useState(initialTemplate.title);
  const [content, setContent] = useState(initialTemplate.content);

  const [docFiles, setDocFiles] = useState<GoogleDocFileSummary[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [selectedDocPreview, setSelectedDocPreview] = useState<GoogleDocPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const loadDocs = useCallback(async () => {
    setLoadingDocs(true);
    onError(null);
    try {
      const files = await listGoogleDocs(accessToken);
      setDocFiles(files);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Não foi possível listar seus documentos no Google Docs.');
    } finally {
      setLoadingDocs(false);
    }
  }, [accessToken, onError]);

  useEffect(() => {
    void loadDocs();
  }, [loadDocs, refreshSignal]);

  const handleApplyLeadTemplate = () => {
    const template = buildLeadDocTemplate(activeLead);
    setTitle(template.title);
    setContent(template.content);
  };

  const handleOpenPreview = async (documentId: string) => {
    setLoadingPreview(true);
    onError(null);
    try {
      const preview = await getGoogleDocPreview(accessToken, documentId);
      setSelectedDocPreview(preview);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Não foi possível abrir o conteúdo deste documento.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      onError('Informe o título do documento.');
      return;
    }
    if (!content.trim()) {
      onError('Informe o conteúdo do dossiê antes de criar no Google Docs.');
      return;
    }

    onError(null);
    onRequestCreateDoc({
      title: title.trim(),
      content: content.trim(),
      folderName: 'Método NeuroPrime — Drive',
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Create Diagnostic Dossier in Google Docs */}
      <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Gerar Dossiê no Google Docs</p>
            <p className="text-xs text-slate-500">
              Cria um documento editável na pasta do Método NeuroPrime no seu Google Drive.
            </p>
          </div>
          {activeLead && (
            <button
              type="button"
              onClick={handleApplyLeadTemplate}
              className="px-2.5 py-1.5 text-xs font-medium text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              Usar lead atual
            </button>
          )}
        </div>

        <div>
          <label htmlFor="doc-title" className="block text-xs font-medium text-slate-700 mb-1">
            Título do documento
          </label>
          <input
            id="doc-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
        </div>

        <div>
          <label htmlFor="doc-content" className="block text-xs font-medium text-slate-700 mb-1">
            Conteúdo estruturado
          </label>
          <textarea
            id="doc-content"
            rows={8}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full px-3.5 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
        </div>

        <button
          type="submit"
          disabled={mutating}
          className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Criar Dossiê no Google Docs</span>
        </button>
      </form>

      {/* Recent Google Docs + Preview */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-900 shrink-0" />
            <p className="text-sm font-semibold text-slate-900">Documentos no Google Drive</p>
          </div>
          <button
            type="button"
            onClick={() => void loadDocs()}
            disabled={loadingDocs}
            aria-label="Atualizar documentos do Google Docs"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-900 hover:text-blue-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingDocs ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>
        </div>

        <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {loadingDocs && docFiles.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">Carregando documentos do Drive...</p>
          ) : docFiles.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">Nenhum Google Doc encontrado na sua conta.</p>
          ) : (
            docFiles.map((file) => (
              <div key={file.id} className="p-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => void handleOpenPreview(file.id)}
                  className="text-left text-xs font-medium text-slate-900 hover:text-blue-900 truncate cursor-pointer flex-1 min-w-0"
                >
                  {file.name}
                </button>
                {file.webViewLink && (
                  <a
                    href={file.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Abrir documento ${file.name} no Google Docs`}
                    className="text-blue-900 hover:text-blue-700 shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-800 truncate">
              {loadingPreview
                ? 'Carregando prévia...'
                : selectedDocPreview
                  ? selectedDocPreview.title
                  : 'Pré-visualização do documento'}
            </p>
            {selectedDocPreview && (
              <a
                href={selectedDocPreview.documentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-900 hover:text-blue-700 shrink-0"
              >
                <span>Abrir</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <pre className="text-xs text-slate-600 whitespace-pre-wrap font-sans max-h-36 overflow-y-auto leading-relaxed">
            {selectedDocPreview
              ? selectedDocPreview.content || '(Documento vazio)'
              : 'Clique em um documento da lista acima para ler seu conteúdo.'}
          </pre>
        </div>
      </div>
    </div>
  );
}
