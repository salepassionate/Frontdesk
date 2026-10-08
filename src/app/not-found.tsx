import Link from 'next/link';
export default function NotFound() {
  return <main className="standalone"><span className="eyebrow">404</span><h1>Page not found</h1><Link className="primary" href="/">Back to workspace</Link></main>;
}