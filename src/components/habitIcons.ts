import {
  BookOpen,
  Droplets,
  Leaf,
  Footprints,
  Heart,
  Dumbbell,
  MoonStar,
  Pencil,
  Sun,
  Music,
  Coffee,
  Flower2,
  Apple,
  Star,
  Sparkles,
  Target,
} from '@/components/icons';
import type { Habit } from '@/domain/model';
export const glyph = {
  book: BookOpen,
  water: Droplets,
  leaf: Leaf,
  walk: Footprints,
  heart: Heart,
  dumbbell: Dumbbell,
  moon: MoonStar,
  pencil: Pencil,
  sun: Sun,
  music: Music,
  coffee: Coffee,
  flower: Flower2,
  apple: Apple,
  star: Star,
  spark: Sparkles,
  target: Target,
};
export type Template = Pick<Habit, 'title' | 'icon' | 'tone' | 'kind' | 'unit'> & {
  target: number;
};
export const templates: Template[] = [
  { title: 'Read a book', icon: 'book', tone: 'lilac', kind: 'check', unit: 'times', target: 1 },
  {
    title: 'Drink water',
    icon: 'water',
    tone: 'blue',
    kind: 'counter',
    unit: 'glasses',
    target: 6,
  },
  { title: 'Meditate', icon: 'leaf', tone: 'mint', kind: 'timer', unit: 'min', target: 5 },
  { title: 'Take a walk', icon: 'walk', tone: 'peach', kind: 'check', unit: 'times', target: 1 },
  {
    title: 'Write in my journal',
    icon: 'pencil',
    tone: 'gold',
    kind: 'check',
    unit: 'times',
    target: 1,
  },
  { title: 'Stretch', icon: 'heart', tone: 'pink', kind: 'timer', unit: 'min', target: 10 },
];
