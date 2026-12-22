import { createContext, useContext } from 'react';
import type { LoadStatus, Product, RatingsMap } from '@/types';

export interface CatalogState {
  /** Catalogo da vitrine: planos do mesmo app aparecem como um produto so (lib/planos.ts). */
  products: Product[];
  /** Todos os produtos a venda, um por plano (a pagina do produto usa para escolher o plano). */
  todos: Product[];
  ratings: RatingsMap;
  status: LoadStatus;
  reload: () => void;
}

export const CatalogContext = createContext<CatalogState | null>(null);

/** Catalogo carregado uma vez (Supabase) e compartilhado entre as paginas. */
export function useCatalog(): CatalogState {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog deve ser usado dentro de <CatalogProvider>.');
  return ctx;
}
