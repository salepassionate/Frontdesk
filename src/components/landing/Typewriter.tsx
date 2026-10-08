'use client';

import { useEffect, useState } from 'react';

/** Types and deletes each phrase character by character, with a blinking caret. */
export function Typewriter({ phrases, className }: { phrases: string[]; className?: string }) {
  const [index, setIndex] = useState(0);
  const [text, setText] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const phrase = phrases[index % phrases.length];
    const done = !deleting && text === phrase;
    const empty = deleting && text === '';
    const delay = done ? 1800 : empty ? 300 : deleting ? 35 : 70;
    const timer = setTimeout(() => {
      if (done) setDeleting(true);
      else if (empty) { setDeleting(false); setIndex(value => value + 1); }
      else setText(deleting ? phrase.slice(0, text.length - 1) : phrase.slice(0, text.length + 1));
    }, delay);
    return () => clearTimeout(timer);
  }, [text, deleting, index, phrases]);

  return (
    <span className={className}>
      {text}
      <span className="ml-1 inline-block h-[0.9em] w-[3px] translate-y-[0.1em] animate-pulse bg-crimson-rose" aria-hidden />
    </span>
  );
}
