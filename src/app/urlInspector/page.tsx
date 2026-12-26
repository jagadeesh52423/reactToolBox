import type { Metadata } from 'next';
import UrlInspector from './UrlInspector';

export const metadata: Metadata = {
  title: 'URL Inspector',
  description: 'Inspect URL components, edit query parameters and remove tracking tags in your browser.',
};

export default function Page() {
  return <UrlInspector/>;
}
