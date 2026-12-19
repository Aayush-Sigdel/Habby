import Info from '@/components/Info';
import { terms } from '@/domain/info';
export default function Page() {
  return <Info title="Terms of use" items={terms} />;
}
