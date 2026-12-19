import Info from '@/components/Info';
import { help } from '@/domain/info';
export default function Page() {
  return <Info title="Help" items={help} />;
}
