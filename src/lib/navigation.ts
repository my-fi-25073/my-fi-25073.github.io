import collectionData from '../data/collections.json';

export const navigation = ['home', 'keyboards', 'keycaps', 'switches', 'pcbs', 'photolog', 'recap'].map((id) => {
  const item = collectionData.navigation.find((entry) => entry.id === id);
  if (!item) throw new Error(`Missing navigation for ${id}`);
  return item;
});
