import React, { useState } from "react";
import type { EditableFields, FieldName } from "@/types";
import { FIELD_LABELS, INTERMEDIARIO_FIELDS, REQUIRED_FIELDS, TEXTAREA_FIELDS } from "@/types";
import { fetchCnpj, fetchCep, stripDoc, stripCep } from "@/lib/lookups";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Search, Loader2 } from "lucide-react";
import { TributacaoSelect } from "./TributacaoSelect";

interface Props {
  fields: EditableFields;
  editableFields: FieldName[];
  onChange: (name: FieldName, value: string) => void;
  onSubmit: () => void;
  onSaveAsTemplate?: (name: string, description: string) => void;
}

function FieldInput({
  name,
  value,
  disabled,
  onChange,
  onBlur,
  addonButton,
}: {
  name: FieldName;
  value: string;
  disabled: boolean;
  onChange: (name: FieldName, value: string) => void;
  onBlur?: () => void;
  addonButton?: React.ReactNode;
}) {
  const label = FIELD_LABELS[name];
  const isTextarea = TEXTAREA_FIELDS.includes(name);
  const isRequired = REQUIRED_FIELDS.has(name);

  return (
    <div className="space-y-1">
      <Label htmlFor={name} className={disabled ? "text-muted-foreground" : ""}>
        {label}
        {isRequired && <span className="text-destructive ml-0.5">*</span>}
      </Label>
      {isTextarea ? (
        <Textarea
          id={name}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(name, e.target.value)}
          onBlur={onBlur}
          rows={3}
          className={disabled ? "opacity-60" : ""}
        />
      ) : (
        <div className={addonButton ? "flex gap-1" : ""}>
          <Input
            id={name}
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(name, e.target.value)}
            onBlur={onBlur}
            className={disabled ? "opacity-60" : ""}
          />
          {addonButton}
        </div>
      )}
    </div>
  );
}

const intermediarioSet = new Set<FieldName>(INTERMEDIARIO_FIELDS);

const FIELD_SECTIONS: { label: string; fields: Set<FieldName> }[] = [
  { label: "Geral", fields: new Set<FieldName>(["dataCompetencia"]) },
  {
    label: "Tomador do Servico",
    fields: new Set<FieldName>([
      "tomadorInscricao", "tomadorNome", "tomadorCep",
      "tomadorCodigoMunicipio", "tomadorNomeMunicipio",
      "tomadorBairro", "tomadorLogradouro", "tomadorNumero",
    ]),
  },
  { label: "Intermediario", fields: intermediarioSet },
  {
    label: "Servico",
    fields: new Set<FieldName>([
      "codigoTributacaoNacional", "descricaoServico",
    ]),
  },
  { label: "Valores", fields: new Set<FieldName>(["valorServico"]) },
];

interface AddressFields {
  nome: FieldName; cep: FieldName; municipio: FieldName;
  codigoMunicipio: FieldName; bairro: FieldName; logradouro: FieldName; numero: FieldName;
}

/** Mapeamento CNPJ → campos de endereço que devem ser preenchidos. */
const CNPJ_LOOKUP_MAP: Record<string, AddressFields> = {
  tomadorInscricao: {
    nome: "tomadorNome", cep: "tomadorCep", municipio: "tomadorNomeMunicipio",
    codigoMunicipio: "tomadorCodigoMunicipio", bairro: "tomadorBairro",
    logradouro: "tomadorLogradouro", numero: "tomadorNumero",
  },
  intermediarioInscricao: {
    nome: "intermediarioNome", cep: "intermediarioCep", municipio: "intermediarioNomeMunicipio",
    codigoMunicipio: "intermediarioCodigoMunicipio", bairro: "intermediarioBairro",
    logradouro: "intermediarioLogradouro", numero: "intermediarioNumero",
  },
};

/** Mapeamento CEP → campos de endereço (derivado do CNPJ map). */
const CEP_LOOKUP_MAP: Record<string, AddressFields> = Object.fromEntries(
  Object.values(CNPJ_LOOKUP_MAP).map((m) => [m.cep, m]),
);

function SectionHeader({ label }: { label: string }) {
  return (
    <div className="sm:col-span-2 border-b pb-1 pt-2">
      <span className="text-sm font-semibold text-muted-foreground">{label}</span>
    </div>
  );
}

export function EmissionForm({ fields, editableFields, onChange, onSubmit, onSaveAsTemplate }: Props) {
  const [showLocked, setShowLocked] = useState(false);
  const [hasIntermediario, setHasIntermediario] = useState(false);
  const [loadingField, setLoadingField] = useState<string | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [templateDesc, setTemplateDesc] = useState("");

  const allFieldNames = Object.keys(fields) as FieldName[];
  const editableSet = new Set(editableFields);

  const hasIntermediarioEditable = editableFields.some((f) => intermediarioSet.has(f));
  const filteredEditable = editableFields.filter(
    (f) => (!intermediarioSet.has(f) || hasIntermediario) && f !== "descricaoCodigoTributacao",
  );
  const lockedFields = allFieldNames.filter(
    (f) => !editableSet.has(f) && (!intermediarioSet.has(f) || hasIntermediario),
  );

  const editableSections = FIELD_SECTIONS
    .map((section) => ({
      label: section.label,
      fields: filteredEditable.filter((f) => section.fields.has(f)),
    }))
    .filter((section) => section.fields.length > 0);

  async function handleCnpjLookup(cnpjField: FieldName) {
    const mapping = CNPJ_LOOKUP_MAP[cnpjField];
    if (!mapping) return;

    setLoadingField(cnpjField);
    const result = await fetchCnpj(fields[cnpjField]);
    setLoadingField(null);

    if (result) {
      onChange(mapping.nome, result.razaoSocial);
      onChange(mapping.cep, result.cep);
      onChange(mapping.municipio, result.municipio);
      onChange(mapping.codigoMunicipio, result.codigoMunicipio);
      onChange(mapping.bairro, result.bairro);
      onChange(mapping.logradouro, result.logradouro);
      onChange(mapping.numero, result.numero);
    }
  }

  async function handleCepLookup(cepField: FieldName) {
    const mapping = CEP_LOOKUP_MAP[cepField];
    if (!mapping) return;

    setLoadingField(cepField);
    const result = await fetchCep(fields[cepField]);
    setLoadingField(null);

    if (result) {
      onChange(mapping.bairro, result.bairro);
      onChange(mapping.logradouro, result.logradouro);
      onChange(mapping.municipio, result.municipio);
      onChange(mapping.codigoMunicipio, result.codigoMunicipio);
    }
  }

  /** Unifica a lógica de busca: CNPJ ou CEP. */
  function getLookupButton(name: FieldName): React.ReactNode | undefined {
    const isCnpj = name in CNPJ_LOOKUP_MAP;
    const isCep = name in CEP_LOOKUP_MAP;
    if (!isCnpj && !isCep) return undefined;

    const isLoading = loadingField === name;
    return (
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="shrink-0"
        disabled={isLoading}
        onClick={() => isCnpj ? handleCnpjLookup(name) : handleCepLookup(name)}
        title={isCnpj ? "Buscar pelo CNPJ" : "Buscar pelo CEP"}
      >
        {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
      </Button>
    );
  }

  function getBlurHandler(name: FieldName): (() => void) | undefined {
    if (name in CNPJ_LOOKUP_MAP && stripDoc(fields[name]).length === 14) {
      return () => handleCnpjLookup(name);
    }
    if (name in CEP_LOOKUP_MAP && stripCep(fields[name]).length === 8) {
      return () => handleCepLookup(name);
    }
    return undefined;
  }

  return (
    <div className="space-y-4">
      {/* Campos editaveis */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Campos para preencher</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {hasIntermediarioEditable && (
            <label className="sm:col-span-2 flex items-center gap-2 cursor-pointer rounded-md border p-3">
              <input
                type="checkbox"
                checked={hasIntermediario}
                onChange={(e) => setHasIntermediario(e.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
              <span className="text-sm font-medium">Possui intermediario?</span>
            </label>
          )}
          {editableSections.map((section) => (
            <React.Fragment key={section.label}>
              {editableSections.length > 1 && <SectionHeader label={section.label} />}
              {section.fields.map((name) => (
                <div key={name} className={
                  name === "codigoTributacaoNacional" ? "sm:col-span-2"
                  : TEXTAREA_FIELDS.includes(name) ? "sm:col-span-2"
                  : ""
                }>
                  {name === "codigoTributacaoNacional" ? (
                    <div className="space-y-1">
                      <Label>
                        {FIELD_LABELS[name]}
                        {REQUIRED_FIELDS.has(name) && <span className="text-destructive ml-0.5">*</span>}
                      </Label>
                      <TributacaoSelect
                        value={fields[name]}
                        onSelect={(codigo, descricao) => {
                          onChange("codigoTributacaoNacional", codigo);
                          onChange("descricaoCodigoTributacao", descricao);
                        }}
                      />
                    </div>
                  ) : (
                    <FieldInput
                      name={name}
                      value={fields[name]}
                      disabled={false}
                      onChange={onChange}
                      onBlur={getBlurHandler(name)}
                      addonButton={getLookupButton(name)}
                    />
                  )}
                </div>
              ))}
            </React.Fragment>
          ))}
        </CardContent>
      </Card>

      {/* Campos travados (colapsavel) */}
      {lockedFields.length > 0 && (
        <Card>
          <CardHeader
            className="cursor-pointer select-none"
            onClick={() => setShowLocked(!showLocked)}
          >
            <CardTitle className="flex items-center justify-between text-base text-muted-foreground">
              <span>Campos travados ({lockedFields.length})</span>
              <span className="text-sm">{showLocked ? "▲ Recolher" : "▼ Expandir"}</span>
            </CardTitle>
          </CardHeader>
          {showLocked && (
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {lockedFields.map((name) => (
                <div key={name} className={TEXTAREA_FIELDS.includes(name) ? "sm:col-span-2" : ""}>
                  <FieldInput
                    name={name}
                    value={fields[name]}
                    disabled={true}
                    onChange={onChange}
                  />
                </div>
              ))}
            </CardContent>
          )}
        </Card>
      )}

      <div className="flex gap-2">
        <Button onClick={onSubmit} className="flex-1" size="lg">
          Gerar Payload
        </Button>
        {onSaveAsTemplate && (
          <Button
            variant="outline"
            size="lg"
            className="shrink-0"
            onClick={() => setSavingTemplate(!savingTemplate)}
          >
            Salvar como Template
          </Button>
        )}
      </div>

      {savingTemplate && onSaveAsTemplate && (
        <Card>
          <CardContent className="pt-4 space-y-3">
            <div className="space-y-1">
              <Label htmlFor="save-tpl-name">Nome do template</Label>
              <Input
                id="save-tpl-name"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="Ex: Cliente ABC - Mensal"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="save-tpl-desc">Descricao</Label>
              <Input
                id="save-tpl-desc"
                value={templateDesc}
                onChange={(e) => setTemplateDesc(e.target.value)}
                placeholder="Ex: Nota mensal de consultoria"
              />
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  onSaveAsTemplate(
                    templateName || "Template sem nome",
                    templateDesc || "Template personalizado",
                  );
                  setSavingTemplate(false);
                  setTemplateName("");
                  setTemplateDesc("");
                }}
              >
                Salvar
              </Button>
              <Button variant="ghost" onClick={() => setSavingTemplate(false)}>
                Cancelar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
