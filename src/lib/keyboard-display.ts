import type { DisplayField } from './gallery-display';
import collectionData from '../data/collections.json';
import { mountNames } from '../../public/ui/keyboard-mount.mjs';
import { groupsForCollectionView, matchesCollectionGroup, type CollectionManifest } from './collection-views';

export interface KeyboardRecord {
  lastBuiltAt: string | null;
  modules: string[];
  plates: string[];
  ergonomicFeatures: string[];
  layouts: string[];
  mounts: string[];
  foams: string[];
  build: {
    keycaps: Array<{
      kind: 'series' | 'kit';
      title: string;
      quantity: number | null;
      href: string;
    }>;
  };
}

const labels: Record<string,string> = {
  "썸클러스터": "Thumb Cluster",
  "스플레이": "Splay",
  "키웰": "Keywell",
  "텐팅": "Tenting",
  "노폼": "No Foam",
  "기보강 폼": "Plate Foam",
  "하우징 폼": "Case Foam",
  "스위치 폼": "Switch Foam",
  "실리콘": "Silicone",
  "트루 스플릿": "True Split",
  "모노 스플릿": "Mono Split",
  "모노블럭": "Monoblock",
  "기타": "Other",
  "칼럼스태거": "Column Stagger",
  "로우스태거": "Row Stagger",
  "오쏘리니어": "Ortholinear",
  "앨리스": "Alice",
  "브루스": "Bruce",
  "디스플레이": "Display",
  "부저": "Buzzer",
  "아날로그스틱": "Analog Stick",
  "노브": "Knob",
  "D패드": "D-pad",
  "트랙포인트": "TrackPoint",
  "트랙패드": "Trackpad",
  "트랙볼": "Trackball",
  "휠 노브": "Wheel Knob",
  "인티 마운트": "Integrated Mount",
  "샌드위치 마운트": "Sandwich Mount",
  "탑 마운트": "Top Mount",
  "바텀 마운트": "Bottom Mount",
  "가스켓 마운트": "Gasket Mount",
  "트레이 마운트": "Tray Mount",
  "마운트": "Mount",
  "스탠드오프": "Standoff",
  "시카고볼트": "Chicago Screw",
  "키스냅": "Key Snap",
  "범폰": "Bumpon",
  "얼라인": "Align",
  "무보강킷": "Plateless Kit",
  "오링": "O-Ring",
  "포론": "PORON",
  "태드폴": "Tadpole",
  "스켈레톤 보강": "Skeleton Plate",
  "아일랜드보강": "Island Plate",
  "인티보강": "Integrated Plate",
  "무보강": "Plateless",
  "하프보강": "Half Plate",
  "믹스보강": "Mixed Plate",
  "알루미늄": "Aluminum",
  "구리": "Copper",
  "황동": "Brass",
  "스틸": "Steel",
  "서스": "Stainless Steel",
  "나일론": "Nylon",
  "카본": "Carbon Fiber",
  "레진": "Resin",
  "아크릴": "Acrylic",
  "한지": "Hanji",
  "나무": "Wood"
};

function listField(key: string, label: string, values: string[]) {
  const value = values.filter((item) => item && item !== 'N/A').map(item => labels[item] ?? item).join(' · ');
  return value ? [{ key, label, value }] : [];
}

function dateField(value: string | null) {
  if (!value) return [];
  const formatted = new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(`${value}T00:00:00`)).replaceAll('. ', '/').replace('.', '');
  return [{ key: 'lastBuiltAt', label: 'Last build date', value: formatted }];
}

const manifest = collectionData as CollectionManifest;
const structureGroups = groupsForCollectionView(manifest, 'keyboard-structures');
const plateMaterials = new Set([
  'ABS', 'FR4', 'PC', 'PEI', 'PET', 'PLA', 'PP', 'PVC',
  '구리', '나일론', '서스', '알루미늄', '카본', '한지', '황동',
]);
const plateDesigns = new Set(['아일랜드보강', '인티보강', '스켈레톤 보강']);

function keyboardLayoutFields(layouts: string[]): DisplayField[] {
  const structures: string[] = [];
  const arrangements: string[] = [];
  for (const label of layouts) {
    const recorded = { layouts: [label] };
    if (structureGroups.some((group) => matchesCollectionGroup(recorded, group.match))) {
      structures.push(label);
    } else {
      arrangements.push(label);
    }
  }
  return [
    ...listField('structures', 'Structure', structures),
    ...listField('layouts', 'Layout', arrangements),
  ];
}

export function buildKeyboardCardFields(record: KeyboardRecord) {
  const keycaps = record.build.keycaps.map((keycap) => keycap.title).filter((title) => title && title !== 'N/A');
  return [
    ...listField('layouts', 'Layout', record.layouts),
    ...(keycaps.length ? [{ key: 'keycaps', label: 'Keycap', value: keycaps }] : []),
  ];
}

export function buildKeyboardDetailFields(record: KeyboardRecord): DisplayField[] {
  return [
    ...dateField(record.lastBuiltAt),
    ...keyboardLayoutFields(record.layouts),
    ...listField('mounts', 'Mount', mountNames(record.mounts, labels)),
    ...listField('plateMaterials', 'Plate material', record.plates.filter((label) => plateMaterials.has(label))),
    ...listField('plateDesigns', 'Plate design', record.plates.filter((label) => plateDesigns.has(label))),
    ...listField('plates', 'Plate', record.plates.filter(
      (label) => !plateMaterials.has(label) && !plateDesigns.has(label),
    )),
    ...listField('foams', 'Foam', record.foams),
    ...listField('modules', 'Modules', record.modules),
    ...listField('ergonomicFeatures', 'Ergonomic design', record.ergonomicFeatures),
  ];
}
