import React from 'react';
import { FormulationProject } from '../../types';
import { FormulationLabView } from '../formulation/FormulationLabView';

interface FormulationLabProps {
  formulations: FormulationProject[];
  onSaveFormulation: (formulation: FormulationProject) => void;
  onLaunchAIWithFormulation?: (formulation: FormulationProject) => void;
}

export const FormulationLab: React.FC<FormulationLabProps> = ({
  formulations,
  onSaveFormulation,
  onLaunchAIWithFormulation,
}) => {
  return (
    <FormulationLabView
      formulations={formulations}
      onSaveFormulation={onSaveFormulation}
      onLaunchAIWithFormulation={onLaunchAIWithFormulation}
    />
  );
};
