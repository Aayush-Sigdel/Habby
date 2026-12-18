import Info from '@/components/Info';
import { privacy } from '@/domain/info';
export default function Page() {
  return <Info title="Privacy policy" items={privacy} />;
}
