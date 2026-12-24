import React from 'react';
import { DataAnalysisDataset } from '../../types';
import { DataAnalysisLabView } from '../data-analysis/DataAnalysisLabView';

interface DataAnalysisLabProps {
  datasets: any[];
  onSaveDataset?: (dataset: any) => void;
  onLaunchAIWithData?: (dataset: any) => void;
}

export const DataAnalysisLab: React.FC<DataAnalysisLabProps> = ({
  datasets,
  onSaveDataset,
  onLaunchAIWithData,
}) => {
  return (
    <DataAnalysisLabView
      datasets={datasets as any}
      onSaveDataset={onSaveDataset}
      onLaunchAIWithData={onLaunchAIWithData}
    />
  );
};
