const PAGE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/**
 * Lê uma consulta inteira. A API do Supabase devolve no máximo 1000 linhas por pedido e corta o resto sem avisar: numa
 * soma (saldo, fatura) isso daria um valor errado. `page` precisa ordenar por algo único, como o id.
 */
export async function fetchAll<T>(page: (from: number, to: number) => Page<T>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) return rows;
  }
}
