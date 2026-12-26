import type { Metadata } from 'next';
import Checksum from './Checksum';

export const metadata: Metadata = {
  title: 'SHA-256 Checksum',
  description: 'Calculate and compare SHA-256 checksums for text and files in your browser.',
};

export default function Page() {
  return <Checksum />;
}
