/** Format the construction described by the stored mount tags. Keep independent options separate. */
export function mountNames(values, labels = {}) {
  const name = value => labels[value] ?? value;
  const methods = values.filter(value => value.endsWith('마운트') || /\bMount$/u.test(value));
  const modifiers = values.filter(value => !methods.includes(value)
    && !['무보강킷', 'Plateless Kit', 'N/A'].includes(value));
  if (methods.length !== 1 || !modifiers.length) return values.map(name);
  const parts = new Set([...modifiers, methods[0]]);
  const names = [];
  values.forEach((value, index) => {
    if (parts.has(value) && parts.has(values[index - 1])) names[names.length - 1] += ' ' + name(value);
    else names.push(name(value));
  });
  return names;
}
