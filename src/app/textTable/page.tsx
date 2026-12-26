import type { Metadata } from 'next';
import { tableTool } from '@/lib/tools';
import TextTableTool from './components/TextTableTool';

export const metadata: Metadata = {
  title: tableTool.name,
  description: tableTool.description,
  alternates: { canonical: tableTool.path },
};

export default function TextTablePage() {
  return <TextTableTool />;
}
