import type { Evre } from "./tipler";

/** Evreye göre ölçek: yavru küçük ve iri başlı (Lumni'deki kural: boy %45, baş iri). */
export function evreOlcegi(evre: Evre): { boy: number; bas: number } {
  switch (evre) {
    case 1: return { boy: 0.56, bas: 1.28 };
    case 2: return { boy: 0.7, bas: 1.16 };
    case 3: return { boy: 0.85, bas: 1.06 };
    default: return { boy: 1, bas: 1 };
  }
}
