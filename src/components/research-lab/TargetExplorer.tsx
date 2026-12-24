import React from 'react';
import { BiologicalTarget } from '../../types';
import { BioinformaticsDashboard } from '../bioinformatics/BioinformaticsDashboard';

interface TargetExplorerProps {
  targets: BiologicalTarget[];
  onSaveTarget: (target: BiologicalTarget) => void;
  onInitiateDocking?: (target: BiologicalTarget) => void;
  onLaunchAIWithTarget?: (target: BiologicalTarget) => void;
}

export const TargetExplorer: React.FC<TargetExplorerProps> = ({
  targets,
  onSaveTarget,
  onInitiateDocking,
  onLaunchAIWithTarget,
}) => {
  return (
    <BioinformaticsDashboard
      targets={targets}
      onSaveTarget={onSaveTarget}
      onInitiateDocking={onInitiateDocking ? (targetId) => {
        const target = targets.find((t) => t.id === targetId) || targets[0];
        if (target) onInitiateDocking(target);
      } : undefined}
    />
  );
};
