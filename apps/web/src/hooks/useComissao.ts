import { useEffect, useState } from 'react';
import { comissoesDaVitrine, type ComissaoProduto } from '@/lib/comissoes';

/** Comissão de afiliado de um produto (null enquanto carrega, se falhar ou se não existir). */
export function useComissao(produtoId: number): ComissaoProduto | null {
  const [c, setC] = useState<ComissaoProduto | null>(null);
  useEffect(() => {
    let vivo = true;
    void comissoesDaVitrine().then((m) => vivo && setC(m?.get(produtoId) ?? null));
    return () => {
      vivo = false;
    };
  }, [produtoId]);
  return c;
}
