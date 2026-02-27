import type { EmissionTemplate } from "./types";
import { todayBR } from "./types";

/** Intermediario vazio — padrao quando nao ha intermediario. */
export const intermediarioVazio = {
  intermediarioInscricao: "",
  intermediarioNome: "",
  intermediarioCep: "",
  intermediarioCodigoMunicipio: "",
  intermediarioNomeMunicipio: "",
  intermediarioBairro: "",
  intermediarioLogradouro: "",
  intermediarioNumero: "",
} as const;

/**
 * Templates/presets de emissao.
 *
 * Templates de clientes especificos devem ser criados pelo simulador
 * (botao "Novo Template" ou "Salvar como Template") e ficam no localStorage.
 */
export const templates: EmissionTemplate[] = [
  {
    id: "novo-cliente",
    name: "Novo Cliente - Em branco",
    description: "Template em branco, preencha todos os dados do tomador e servico.",
    fields: {
      dataCompetencia: todayBR(),
      tomadorInscricao: "",
      tomadorNome: "",
      tomadorCep: "",
      tomadorCodigoMunicipio: "",
      tomadorNomeMunicipio: "",
      tomadorBairro: "",
      tomadorLogradouro: "",
      tomadorNumero: "",
      ...intermediarioVazio,
      codigoTributacaoNacional: "14.02.01",
      descricaoCodigoTributacao: "14.02.01 - Assistencia tecnica.",
      descricaoServico: "",
      valorServico: "",
    },
    editableFields: [
      "dataCompetencia",
      "tomadorInscricao",
      "tomadorNome",
      "tomadorCep",
      "tomadorCodigoMunicipio",
      "tomadorNomeMunicipio",
      "tomadorBairro",
      "tomadorLogradouro",
      "tomadorNumero",
      "intermediarioInscricao",
      "intermediarioNome",
      "intermediarioCep",
      "intermediarioCodigoMunicipio",
      "intermediarioNomeMunicipio",
      "intermediarioBairro",
      "intermediarioLogradouro",
      "intermediarioNumero",
      "codigoTributacaoNacional",
      "descricaoServico",
      "valorServico",
    ],
  },
];
