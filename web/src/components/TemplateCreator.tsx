import { useState } from "react";
import type { EditableFields, FieldName, EmissionTemplate } from "@/types";
import { FIELD_LABELS, INTERMEDIARIO_FIELDS, REQUIRED_FIELDS, TEXTAREA_FIELDS, todayBR } from "@/types";
import { intermediarioVazio } from "@/templates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { TributacaoSelect } from "./TributacaoSelect";

const ALL_FIELD_NAMES = Object.keys(FIELD_LABELS) as FieldName[];
const intermediarioSet = new Set<FieldName>(INTERMEDIARIO_FIELDS);

const EMPTY_FIELDS: EditableFields = {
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
};

interface Props {
  onSave: (template: EmissionTemplate) => void;
  onUseWithoutSaving: (fields: EditableFields, editableFields: FieldName[]) => void;
  onCancel: () => void;
}

export function TemplateCreator({ onSave, onUseWithoutSaving, onCancel }: Props) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [fields, setFields] = useState<EditableFields>({ ...EMPTY_FIELDS });
  const [editableFields, setEditableFields] = useState<Set<FieldName>>(
    new Set(["valorServico", "descricaoServico", "dataCompetencia"]),
  );
  const [hasIntermediario, setHasIntermediario] = useState(false);

  function handleFieldChange(fieldName: FieldName, value: string) {
    setFields((prev) => ({ ...prev, [fieldName]: value }));
  }

  function toggleEditable(fieldName: FieldName) {
    setEditableFields((prev) => {
      const next = new Set(prev);
      if (next.has(fieldName)) {
        next.delete(fieldName);
      } else {
        next.add(fieldName);
      }
      return next;
    });
  }

  const visibleFields = ALL_FIELD_NAMES.filter(
    (f) => (hasIntermediario || !intermediarioSet.has(f)) && f !== "descricaoCodigoTributacao",
  );

  function handleSave() {
    const template: EmissionTemplate = {
      id: `custom-${Date.now()}`,
      name: name || "Template sem nome",
      description: description || "Template personalizado",
      fields: { ...fields },
      editableFields: visibleFields.filter((f) => editableFields.has(f)),
    };
    onSave(template);
  }

  function handleUseWithoutSaving() {
    onUseWithoutSaving(
      { ...fields },
      visibleFields.filter((f) => editableFields.has(f)),
    );
  }

  return (
    <div className="space-y-4">
      {/* Nome e descricao do template */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Novo Template</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="space-y-1">
            <Label htmlFor="tpl-name">Nome do template</Label>
            <Input
              id="tpl-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Cliente ABC - Mensal"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="tpl-desc">Descricao</Label>
            <Input
              id="tpl-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Nota mensal de consultoria"
            />
          </div>
        </CardContent>
      </Card>

      {/* Campos: valor + checkbox de editavel */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Campos — preencha os valores e marque quais serao editaveis
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <label className="flex items-center gap-2 cursor-pointer rounded-md border p-3">
            <input
              type="checkbox"
              checked={hasIntermediario}
              onChange={(e) => setHasIntermediario(e.target.checked)}
              className="h-4 w-4 rounded border-input"
            />
            <span className="text-sm font-medium">Possui intermediario?</span>
          </label>

          {visibleFields.map((fieldName) => {
            const isTextarea = TEXTAREA_FIELDS.includes(fieldName);
            const isEditable = editableFields.has(fieldName);

            return (
              <div key={fieldName} className="flex items-start gap-3">
                <label className="mt-8 flex items-center gap-1.5 shrink-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isEditable}
                    onChange={() => toggleEditable(fieldName)}
                    className="h-4 w-4 rounded border-input"
                  />
                  <span className="text-xs text-muted-foreground">Editavel</span>
                </label>
                <div className="flex-1 space-y-1">
                  <Label htmlFor={`create-${fieldName}`}>
                    {FIELD_LABELS[fieldName]}
                    {REQUIRED_FIELDS.has(fieldName) && <span className="text-destructive ml-0.5">*</span>}
                  </Label>
                  {fieldName === "codigoTributacaoNacional" ? (
                    <TributacaoSelect
                      value={fields[fieldName]}
                      onSelect={(codigo, descricao) => {
                        handleFieldChange("codigoTributacaoNacional", codigo);
                        handleFieldChange("descricaoCodigoTributacao", descricao);
                      }}
                    />
                  ) : isTextarea ? (
                    <Textarea
                      id={`create-${fieldName}`}
                      value={fields[fieldName]}
                      onChange={(e) => handleFieldChange(fieldName, e.target.value)}
                      rows={2}
                    />
                  ) : (
                    <Input
                      id={`create-${fieldName}`}
                      value={fields[fieldName]}
                      onChange={(e) => handleFieldChange(fieldName, e.target.value)}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Acoes */}
      <div className="flex gap-2">
        <Button onClick={handleSave} className="flex-1">
          Salvar Template
        </Button>
        <Button onClick={handleUseWithoutSaving} variant="secondary" className="flex-1">
          Usar sem Salvar
        </Button>
        <Button onClick={onCancel} variant="outline">
          Cancelar
        </Button>
      </div>
    </div>
  );
}
