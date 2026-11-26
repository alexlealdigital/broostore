import { Link } from 'wouter';
import { cn } from '@/lib/cn';

export function Logo({ className, onDark }: { className?: string; onDark?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="BrooStore, página inicial"
      className={cn('inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2', className)}
    >
      <img src="/broo-icone.svg" alt="" width={36} height={36} className="h-9 w-9" />
      <span className={cn('text-xl font-extrabold tracking-tight', onDark ? 'text-white' : 'text-[#14182B]')}>
        broo<span className={cn('font-semibold', onDark ? 'text-white/70' : 'text-[#E0452B]')}>store</span>
      </span>
    </Link>
  );
}
