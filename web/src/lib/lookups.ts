/** Remove pontuação de CNPJ/CPF (pontos, barras, hifens). */
export function stripDoc(doc: string): string {
  return doc.replace(/[\.\-\/]/g, "");
}

/** Remove pontuação de CEP (ponto, hifen). */
export function stripCep(cep: string): string {
  return cep.replace(/[\.\-]/g, "");
}

export interface CnpjResult {
  razaoSocial: string;
  cep: string;
  municipio: string;
  codigoMunicipio: string;
  bairro: string;
  logradouro: string;
  numero: string;
}

/** Formata CEP com ponto e hifen (ex: 86.087-350). */
function formatCep(cep: string): string {
  const clean = cep.replace(/\D/g, "");
  if (clean.length !== 8) return cep;
  return `${clean.slice(0, 2)}.${clean.slice(2, 5)}-${clean.slice(5)}`;
}

/**
 * Busca dados de empresa pelo CNPJ usando a BrasilAPI.
 * Retorna razão social + endereço completo.
 * Retorna null em caso de erro ou CNPJ inválido.
 */
export async function fetchCnpj(cnpj: string): Promise<CnpjResult | null> {
  const clean = stripDoc(cnpj);
  if (clean.length !== 14) return null;

  try {
    const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${clean}`);
    if (!res.ok) return null;
    const data = await res.json();
    const uf = data.uf ?? "";
    const municipio = data.municipio ?? "";
    return {
      razaoSocial: data.razao_social ?? "",
      cep: formatCep(data.cep ?? ""),
      municipio: municipio && uf ? `${municipio}/${uf}` : "",
      codigoMunicipio: String(data.codigo_municipio_ibge ?? data.codigo_municipio ?? ""),
      bairro: data.bairro ?? "",
      logradouro: data.logradouro ?? "",
      numero: data.numero ?? "",
    };
  } catch {
    return null;
  }
}

export interface CepResult {
  logradouro: string;
  bairro: string;
  municipio: string;
  codigoMunicipio: string;
}

/**
 * Busca endereço pelo CEP usando o ViaCEP.
 * Retorna null em caso de erro ou CEP inválido.
 */
export async function fetchCep(cep: string): Promise<CepResult | null> {
  const clean = stripCep(cep);
  if (clean.length !== 8) return null;

  try {
    const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.erro) return null;
    return {
      logradouro: data.logradouro ?? "",
      bairro: data.bairro ?? "",
      municipio: `${data.localidade ?? ""}/${data.uf ?? ""}`,
      codigoMunicipio: data.ibge ?? "",
    };
  } catch {
    return null;
  }
}
