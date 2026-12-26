import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

export const metadata: Metadata = {
  title: 'JSON Visualizer',
  description: 'View, edit, and validate JSON against a local Draft 7 schema.',
};

export default function Page() {
  redirect('/jsonVisualizer');
}
