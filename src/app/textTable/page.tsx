import type { Metadata } from 'next';
import TextTableTool from './components/TextTableTool';

export const metadata: Metadata = {
  title: 'Text Table Editor',
  description: 'Parse box-drawing, ASCII, or Markdown text tables, edit rows and columns in a grid, and copy the regenerated table.',
};

export default function TextTablePage() {
  return <TextTableTool />;
}
