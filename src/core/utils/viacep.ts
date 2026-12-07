export interface ViaCepAddress {
  cep: string;
  logradouro: string;
  bairro: string;
  cidade: string;
  estado: string;
}

export async function lookupViaCep(cepRaw: string): Promise<ViaCepAddress | null> {
  const digits = cepRaw.replace(/\D/g, "");
  if (digits.length !== 8) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7_000);
  try {
    const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      erro?: boolean;
      cep?: string;
      logradouro?: string;
      bairro?: string;
      localidade?: string;
      uf?: string;
    };
    if (data.erro) return null;
    return {
      cep: data.cep || digits,
      logradouro: data.logradouro || "",
      bairro: data.bairro || "",
      cidade: data.localidade || "",
      estado: data.uf || "",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
