import React, { useState } from 'react';
import { X, Check, Copy, Download, BookOpen, Quote } from 'lucide-react';
import { ResearchItem } from '../../types';

interface CitationModalProps {
  research: ResearchItem;
  onClose: () => void;
}

type CitationStyle = 'APA' | 'AMA' | 'MLA' | 'Harvard' | 'BibTeX' | 'RIS';

export const CitationModal: React.FC<CitationModalProps> = ({ research, onClose }) => {
  const [style, setStyle] = useState<CitationStyle>('APA');
  const [copied, setCopied] = useState(false);

  const year = research.publicationYear || (research.publicationDate ? new Date(research.publicationDate).getFullYear() : 2026);
  const authorsAPA = research.authors.join(', ');
  const firstAuthor = research.authors[0] || 'RxScholar Contributor';
  const doiStr = research.doi ? `https://doi.org/${research.doi}` : research.sourceUrl || '';

  const generateCitation = (format: CitationStyle): string => {
    switch (format) {
      case 'APA':
        return `${authorsAPA} (${year}). ${research.title}. ${research.journal}${research.volumeIssue ? `, ${research.volumeIssue}` : ''}. ${doiStr}`;
      case 'AMA':
        return `${research.authors.map(a => a.replace(/,\s*(Ph\.D\.|M\.D\.|PharmD|M\.Pharm)/g, '')).join(', ')}. ${research.title}. ${research.journal}. ${year}${research.volumeIssue ? `;${research.volumeIssue}` : ''}. ${doiStr}`;
      case 'MLA':
        return `${firstAuthor}, et al. "${research.title}." ${research.journal}, ${research.volumeIssue ? `${research.volumeIssue}, ` : ''}${year}. ${doiStr}`;
      case 'Harvard':
        return `${authorsAPA}, ${year}. ${research.title}. ${research.journal}, ${research.volumeIssue || ''}. Available at: <${doiStr}>.`;
      case 'BibTeX':
        return `@article{${firstAuthor.split(' ')[0].toLowerCase()}${year},\n  title={${research.title}},\n  author={${research.authors.join(' and ')}},\n  journal={${research.journal}},\n  year={${year}},\n  doi={${research.doi || ''}}\n}`;
      case 'RIS':
        return `TY  - JOUR\nTI  - ${research.title}\n${research.authors.map(a => `AU  - ${a}`).join('\n')}\nJO  - ${research.journal}\nPY  - ${year}\nDO  - ${research.doi || ''}\nUR  - ${doiStr}\nER  - `;
      default:
        return '';
    }
  };

  const citationText = generateCitation(style);

  const handleCopy = () => {
    navigator.clipboard.writeText(citationText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const element = document.createElement('a');
    const ext = style === 'BibTeX' ? 'bib' : style === 'RIS' ? 'ris' : 'txt';
    const file = new Blob([citationText], { type: 'text/plain;charset=utf-8' });
    element.href = URL.createObjectURL(file);
    element.download = `citation-${research.id}.${ext}`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div
      id="citation-modal-backdrop"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="citation-modal-content"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Quote className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Cite Research</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Export formatted bibliographic references</p>
            </div>
          </div>
          <button
            id="citation-modal-close"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Format Tabs */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              Citation Style
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl">
              {(['APA', 'AMA', 'MLA', 'Harvard', 'BibTeX', 'RIS'] as CitationStyle[]).map((fmt) => (
                <button
                  key={fmt}
                  onClick={() => setStyle(fmt)}
                  className={`py-1.5 text-xs font-bold rounded-lg transition ${
                    style === fmt
                      ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          {/* Citation Output Box */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono text-[11px] uppercase tracking-wider">{style} Reference</span>
              <span>{research.journal}</span>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-200 font-serif leading-relaxed select-all">
              {style === 'BibTeX' || style === 'RIS' ? (
                <pre className="font-mono text-xs whitespace-pre-wrap">{citationText}</pre>
              ) : (
                citationText
              )}
            </div>
          </div>

          {/* DOI & Original Source Info */}
          <div className="p-3 rounded-xl bg-purple-50/50 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/50 text-[11px] text-purple-900 dark:text-purple-300 flex items-start gap-2">
            <BookOpen className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
            <p>
              RxScholar citations always point directly to the original publisher DOI or repository. Attribution is preserved in full accordance with academic publishing standards.
            </p>
          </div>
        </div>

        {/* Footer actions */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
          <button
            id="citation-download-btn"
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition shadow-2xs"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>Download .{style === 'BibTeX' ? 'bib' : style === 'RIS' ? 'ris' : 'txt'}</span>
          </button>
          <button
            id="citation-copy-btn"
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition shadow-sm"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied to Clipboard' : 'Copy Citation'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
