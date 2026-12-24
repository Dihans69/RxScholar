import React from 'react';
import { LiteraturePaper } from '../../types';
import { ResearchPaperManager } from '../literature/ResearchPaperManager';

interface LiteratureResearchLabProps {
  papers?: LiteraturePaper[];
  onSavePaper?: (paper: LiteraturePaper) => void;
  onLaunchAIWithPaper?: (paper: LiteraturePaper) => void;
  initialPaperId?: string;
  initialCollectionId?: string;
}

export const LiteratureResearchLab: React.FC<LiteratureResearchLabProps> = ({
  initialPaperId,
  initialCollectionId,
}) => {
  return (
    <ResearchPaperManager
      initialPaperId={initialPaperId}
      initialCollectionId={initialCollectionId}
      initialViewMode="library"
    />
  );
};
