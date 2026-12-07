import {formatPressureInGrams} from './force-display.mjs';

const springSpecLabels = {
  initial_force: 'Initial force',
  actuation_force: 'Actuation',
  tactile_force: 'Tactile peak',
  bottom_out_force: 'Bottom-out',
  final_force: 'Final force',
  length: 'Length',
  spring_stage: 'Stages',
  spring_type: 'Type',
};

function lubricationText(item) {
  if (item.state === 'factory') return 'Factory Lube';
  if (item.state === 'none') return 'No-Lube';
  if (item.state === 'applied') return item.name ?? '';
  return '';
}

export function buildSwitchTuningFields(tuning) {
  const fields = [];
  const unresolvedSpring = tuning.spring.resolution === 'stock_unresolved';
  if (tuning.spring.resolution === 'selected' && tuning.spring.name) {
    fields.push({ key: 'spring', label: 'Spring', value: tuning.spring.name });
  }

  const springSpecs = Object.entries(tuning.spring.specifications ?? {});
  for (const [key, value] of springSpecs) {
    const isPressure = key.endsWith('_force');
    const scope = unresolvedSpring && isPressure ? 'Stock ' : '';
    const display = isPressure ? formatPressureInGrams(value) : value;
    fields.push({
      key,
      label: scope + springSpecLabels[key],
      value: display,
    });
  }

  const stemLube = lubricationText(tuning.lubrication.stem);
  const springLube = lubricationText(tuning.lubrication.spring);
  if (stemLube && stemLube === springLube) {
    fields.push({ key: 'lubrication', label: 'Stem / Spring lube', value: stemLube });
  } else {
    if (stemLube) fields.push({ key: 'stemLubrication', label: 'Stem', value: stemLube });
    if (springLube) fields.push({ key: 'springLubrication', label: 'Spring lube', value: springLube });
  }

  return fields;
}
