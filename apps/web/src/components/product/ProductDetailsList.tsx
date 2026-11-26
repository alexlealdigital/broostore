import { BookOpen, type LucideIcon } from 'lucide-react';
import type { Product } from '@/types';

interface Row {
  icon: LucideIcon;
  label: string;
  value: string;
}

/** Ficha tecnica: so mostra campos que realmente existem no banco. */
export function ProductDetailsList({ product }: { product: Product }) {
  const rows: Row[] = [];
  if (product.paginas) rows.push({ icon: BookOpen, label: 'Páginas', value: product.paginas });

  if (rows.length === 0) return null;
  return (
    <dl className="grid gap-px overflow-hidden rounded-xl border border-surface-line bg-surface-line sm:grid-cols-2">
      {rows.map(({ icon: Icon, label, value }) => (
        <div key={label} className="flex items-center gap-3 bg-white px-4 py-3">
          <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-brand-600" />
          <dt className="text-sm text-ink-muted">{label}</dt>
          <dd className="ml-auto text-right text-sm font-semibold text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
