import type { DomainRecord } from './domain-display';
export { buildSwitchTuningFields } from '../../public/ui/tuning-fields.mjs';
import { publicSwitchTuningRoute } from './switch-tuning-route.mjs';
import { compareTuningDisplayOrder } from '../../public/ui/switch-groups.mjs';

export type SwitchTuning = DomainRecord['tunings'][number];

export function switchCoverImage(record: DomainRecord | SwitchTuning) {
  if ('sharedCover' in record && record.sharedCover) return record.sharedCover;
  const { images, coverImageIndex } = record;
  return coverImageIndex === null ? undefined : images[coverImageIndex ?? 0];
}

// Published image names start with the product digest followed by the media owner's digest.
const tuningOwnerDigest = /\/[a-f0-9]{16}-([a-f0-9]{12})-/u;

function tuningLabel(tuning: SwitchTuning) {
  if (tuning.isStock !== undefined) return tuning.label;
  const [first, ...rest] = tuning.label.split(' · ');
  if (tuning.spring.resolution === 'stock_unresolved' && first === tuning.spring.name && rest.length) {
    return rest.join(' · ');
  }
  return tuning.label;
}

export function publicSwitchTunings(record: DomainRecord) {
  const keys = new Set<string>();
  return record.tunings.map((tuning, index) => {
    const sources = tuning.images.flatMap((image) => image.variants.map(({ src }) => src));
    const ownerDigest = sources.length ? tuningOwnerDigest.exec(sources[0])?.[1] : null;
    if (sources.length && (!ownerDigest || sources.some((src) => tuningOwnerDigest.exec(src)?.[1] !== ownerDigest))) {
      throw new Error(`Invalid public Switch tuning identity: ${record.slug}, entry ${index + 1}`);
    }
    const { key, href } = publicSwitchTuningRoute(record.slug, index + 1, ownerDigest ?? null);
    if (keys.has(key)) throw new Error(`Duplicate public Switch tuning identity: ${href}`);
    keys.add(key);
    return {
      key,
      label: tuningLabel(tuning),
      href,
      tuning,
    };
  }).sort((a, b) => compareTuningDisplayOrder(a.tuning, b.tuning));
}
