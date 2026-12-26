import { permanentRedirect } from 'next/navigation';
import { tableTool } from '@/lib/tools';

export default function CsvConverterPage() {
  permanentRedirect(tableTool.path);
}
