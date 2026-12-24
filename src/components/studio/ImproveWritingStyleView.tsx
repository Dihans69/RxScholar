import React from 'react';
import type { RxDocument } from '../../types/writingStudioTypes';
import { WritingAIAssistantPanel } from './WritingAIAssistantPanel';

interface ImproveWritingStyleViewProps {
  initialText?: string;
  activeDocument?: RxDocument | null;
  onApplyToDocument?: (improvedText: string) => void;
  onUpdateDocument?: (updated: RxDocument) => void;
}

export const ImproveWritingStyleView: React.FC<ImproveWritingStyleViewProps> = ({
  initialText,
  activeDocument,
  onApplyToDocument,
  onUpdateDocument,
}) => {
  const fallbackDoc: RxDocument | null =
    activeDocument ||
    (initialText
      ? ({
          id: 'temp_improve',
          userId: 'local',
          title: 'Quick Text Refinement',
          docCategory: 'general',
          docType: 'custom-report',
          topic: 'Writing Refinement',
          keywords: [],
          languageLevel: 'advanced',
          explanationStyle: 'academic' as any,
          visualOptions: ['text-only'],
          lengthOption: 'medium',
          targetWords: 500,
          targetPages: 1,
          targetSlides: 0,
          sections: [
            {
              id: 'sec_1',
              title: 'Draft Excerpt',
              content: initialText,
              order: 1,
              originType: 'user-provided',
              wordCount: initialText.split(/\s+/).filter(Boolean).length,
            },
          ],
          rawMarkdownContent: initialText,
          visuals: [],
          pricingBreakdown: {} as any,
          paymentStatus: 'free-tier',
          status: 'draft',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        } as RxDocument)
      : null);

  return (
    <WritingAIAssistantPanel
      activeDocument={fallbackDoc}
      onUpdateDocument={(updated) => {
        if (onUpdateDocument && activeDocument) {
          onUpdateDocument(updated);
        } else if (onApplyToDocument && updated.sections[0]) {
          onApplyToDocument(updated.sections[0].content);
        }
      }}
    />
  );
};
