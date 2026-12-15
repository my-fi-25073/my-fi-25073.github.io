/** The archive's virtual groups are distinct from the actual manufacturer. */
export function switchManufacturerGroup({manufacturer,isFranken}){
  return isFranken?'Franken':manufacturer||'Unknown';
}

// Apply this only after resolving image owners, configuration labels and permanent links.
export function compareTuningDisplayOrder(a, b) {
  return (a.displayOrder ?? Infinity) - (b.displayOrder ?? Infinity)
    || Number(Boolean(b.isStock || b.isFactoryConfiguration)) - Number(Boolean(a.isStock || a.isFactoryConfiguration))
    || Number(Boolean(b.isFactoryConfiguration)) - Number(Boolean(a.isFactoryConfiguration));
}
