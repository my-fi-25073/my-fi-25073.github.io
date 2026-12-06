// Examples illustrate a mechanism. Broad catalog tags do not identify a particular internal part.
export const examples = {
  linear: { label: 'Linear', note: 'Smooth cam', link: 'https://www.cherry.de/en-us/product/mx2a-red' },
  tactile: { label: 'Tactile', note: 'Cam bump', link: 'https://www.cherry.de/en-us/product/mx2a-brown', bump: true },
  jacket: { label: 'Click jacket', note: 'Sliding collar', link: 'https://www.cherry.de/en-us/product/mx2a-blue', click: 'jacket' },
  bar: { label: 'Click bar', note: 'Spring wire', link: 'https://www.kailh.net/blogs/news/kailh-box-switches-buying-guide', click: 'bar' },
  leaf: { label: 'Click leaf', note: 'Separate click spring', link: 'https://www.gateron.com/products/gateron-melodic-switch-set', click: 'leaf' },
  silent: { label: 'Silent linear', note: 'Upper and lower stops', link: 'https://www.cherry.de/en-us/product/mx2a-silent-red', damping: 'both' },
  silentTactile: { label: 'Silent tactile', note: 'Cam bump and damped stops', link: 'https://kineticlabs.com/blog/keyboard-switch-silencing-mechanisms', damping: 'both', bump: true },
  flex: { label: 'Flex-rail silent', note: 'Flexible stem rails', link: 'https://kineticlabs.com/blog/keyboard-switch-silencing-mechanisms', damping: 'flex' },
  top: { label: 'Semi-silent linear', note: 'Damped return', link: 'https://kineticlabs.com/switches/jwk/jwick-semi-silent-linear', damping: 'top' },
  u4tx: { label: 'Semi-silent tactile', note: 'Damped return', link: 'https://ringerkeys.com/products/gazzew-u4tx-half-thock-tactile-switch', damping: 'top', bump: true },
  bottom: { label: 'Semi-silent tactile', note: 'Damped bottom-out', link: 'https://lumekeebs.com/blogs/blog/tactile-bluish-white', damping: 'floor', bump: true },
  metal: { label: 'Metal pole', note: 'Metal tip and bottom insert', link: 'https://www.antipode.studio/products/sw-x-haimu-mp-linear', metal: true },
};

export function switchExample(types, title = '') {
  if (title === 'MP Linear' && types.includes('Linear')) return 'metal';
  if (title === 'Gazzew Boba U4Tx' && types.includes('Tactile')) return 'u4tx';
  if (types.includes('Click') && ['Choc v1 White','Choc v1 Jade','Choc v1 Navy','Choc v1 Pale Blue'].includes(title)) return 'bar';
  const actions = types.filter(type => ['Click', 'Tactile', 'Linear'].includes(type));
  if (actions.length !== 1) return null;
  if (actions[0] === 'Click') return 'jacket';
  if (actions[0] === 'Tactile') return types.includes('Silent') ? 'silentTactile' : 'tactile';
  return types.includes('Silent') ? 'silent' : 'linear';
}

export function switchExampleUrl(types, title) {
  const example = switchExample(types, title);
  return example ? '/ui/switch-action/index.html?example=' + example : null;
}
