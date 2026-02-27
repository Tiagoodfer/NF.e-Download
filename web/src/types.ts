/**
 * Todos os campos que podem variar entre emissoes.
 * Os defaults ocultos (Prestador, ISSQN, etc) nao estao aqui.
 */
export interface EditableFields {
  // Pessoas (Step 1)
  dataCompetencia: string;
  tomadorInscricao: string;
  tomadorNome: string;
  tomadorCep: string;
  tomadorCodigoMunicipio: string;
  tomadorNomeMunicipio: string;
  tomadorBairro: string;
  tomadorLogradouro: string;
  tomadorNumero: string;

  // Servico (Step 2)
  codigoTributacaoNacional: string;
  descricaoCodigoTributacao: string;
  descricaoServico: string;

  // Intermediario (Step 1)
  intermediarioInscricao: string;
  intermediarioNome: string;
  intermediarioCep: string;
  intermediarioCodigoMunicipio: string;
  intermediarioNomeMunicipio: string;
  intermediarioBairro: string;
  intermediarioLogradouro: string;
  intermediarioNumero: string;

  // Tributacao (Step 3)
  valorServico: string;
}

/** Nomes dos campos de EditableFields. */
export type FieldName = keyof EditableFields;

/** Labels legíveis para cada campo. */
export const FIELD_LABELS: Record<FieldName, string> = {
  dataCompetencia: "Data de Competencia",
  tomadorInscricao: "CNPJ/CPF",
  tomadorNome: "Nome / Razao Social",
  tomadorCep: "CEP",
  tomadorCodigoMunicipio: "Codigo Municipio (IBGE)",
  tomadorNomeMunicipio: "Municipio",
  tomadorBairro: "Bairro",
  tomadorLogradouro: "Logradouro",
  tomadorNumero: "Numero",
  intermediarioInscricao: "Intermediario — CNPJ/CPF",
  intermediarioNome: "Intermediario — Nome / Razao Social",
  intermediarioCep: "Intermediario — CEP",
  intermediarioCodigoMunicipio: "Intermediario — Codigo Municipio (IBGE)",
  intermediarioNomeMunicipio: "Intermediario — Municipio",
  intermediarioBairro: "Intermediario — Bairro",
  intermediarioLogradouro: "Intermediario — Logradouro",
  intermediarioNumero: "Intermediario — Numero",
  codigoTributacaoNacional: "Codigo Tributacao Nacional",
  descricaoCodigoTributacao: "Descricao do Codigo",
  descricaoServico: "Descricao do Servico",
  valorServico: "Valor do Servico (R$)",
};

/**
 * Template/preset de emissao.
 *
 * - `fields`: valores pre-preenchidos para todos os campos
 * - `editableFields`: quais campos o usuario pode editar neste template.
 *    Os demais ficam travados (visíveis em bloco colapsavel).
 */
export interface EmissionTemplate {
  id: string;
  name: string;
  description: string;
  fields: EditableFields;
  editableFields: FieldName[];
}

/** Campos obrigatorios (conforme portal real). */
export const REQUIRED_FIELDS = new Set<FieldName>([
  "tomadorInscricao",
  "tomadorNome",
  "tomadorCep",
  "tomadorBairro",
  "tomadorLogradouro",
  "tomadorNumero",
  "intermediarioInscricao",
  "intermediarioNome",
  "intermediarioCep",
  "intermediarioBairro",
  "intermediarioLogradouro",
  "intermediarioNumero",
  "valorServico",
  "descricaoServico",
  "codigoTributacaoNacional",
]);

/** Campos que pertencem ao intermediario. */
export const INTERMEDIARIO_FIELDS: FieldName[] = [
  "intermediarioInscricao",
  "intermediarioNome",
  "intermediarioCep",
  "intermediarioCodigoMunicipio",
  "intermediarioNomeMunicipio",
  "intermediarioBairro",
  "intermediarioLogradouro",
  "intermediarioNumero",
];

/** Campos que usam textarea em vez de input. */
export const TEXTAREA_FIELDS: FieldName[] = ["descricaoServico"];

/** Retorna a data de hoje em DD/MM/YYYY. */
export function todayBR(): string {
  const d = new Date();
  return [
    String(d.getDate()).padStart(2, "0"),
    String(d.getMonth() + 1).padStart(2, "0"),
    d.getFullYear(),
  ].join("/");
}

/**
 * Payload final: chaves flat iguais ao portal real do Emissor Nacional.
 */
export type NfsePayload = Record<string, string>;
