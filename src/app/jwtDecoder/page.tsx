import type { Metadata } from 'next';
import JwtDecoder from './JwtDecoder';

export const metadata: Metadata = {
  title: 'JWT Decoder',
  description: 'Inspect unverified JWT headers and payloads locally in your browser.',
};

export default function Page() {
  return <JwtDecoder />;
}
