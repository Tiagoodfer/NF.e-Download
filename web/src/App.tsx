import { useState } from "react";
import type { EditableFields, FieldName, NfsePayload } from "./types";
import { buildPayload } from "./defaults";
import { useTemplates } from "./hooks/useTemplates";
import { TemplateSelector } from "./components/TemplateSelector";
import { TemplateCreator } from "./components/TemplateCreator";
import { EmissionForm } from "./components/EmissionForm";
import { PayloadPreview } from "./components/PayloadPreview";

function App() {
  const { allTemplates, saveTemplate, deleteTemplate, renameTemplate, isBuiltIn } = useTemplates();

  const [selectedTemplateId, setSelectedTemplateId] = useState(allTemplates[0].id);
  const [fields, setFields] = useState<EditableFields>({ ...allTemplates[0].fields });
  const [editableFields, setEditableFields] = useState<FieldName[]>(allTemplates[0].editableFields);
  const [payload, setPayload] = useState<NfsePayload | null>(null);
  const [creatingTemplate, setCreatingTemplate] = useState(false);

  function handleTemplateSelect(templateId: string) {
    const tpl = allTemplates.find((t) => t.id === templateId);
    if (tpl) {
      setSelectedTemplateId(tpl.id);
      setFields({ ...tpl.fields });
      setEditableFields(tpl.editableFields);
      setPayload(null);
    }
  }

  function handleFieldChange(name: FieldName, value: string) {
    setFields((prev) => ({ ...prev, [name]: value }));
  }

  function handleSubmit() {
    const fullPayload = buildPayload(fields);
    setPayload(fullPayload);
    console.log("[SIMULACAO_NFSE_PAYLOAD]", JSON.stringify(fullPayload, null, 2));
  }

  function handleSaveTemplate(template: Parameters<typeof saveTemplate>[0]) {
    saveTemplate(template);
    setSelectedTemplateId(template.id);
    setFields({ ...template.fields });
    setEditableFields(template.editableFields);
    setPayload(null);
    setCreatingTemplate(false);
  }

  function handleUseWithoutSaving(newFields: EditableFields, newEditableFields: FieldName[]) {
    setFields(newFields);
    setEditableFields(newEditableFields);
    setPayload(null);
    setCreatingTemplate(false);
  }

  function handleSaveAsTemplate(name: string, description: string) {
    const template = {
      id: `custom-${Date.now()}`,
      name,
      description,
      fields: { ...fields },
      editableFields: [...editableFields],
    };
    saveTemplate(template);
    setSelectedTemplateId(template.id);
  }

  function handleDeleteTemplate(id: string) {
    deleteTemplate(id);
    // Volta pro primeiro template
    const first = allTemplates.find((t) => t.id !== id) ?? allTemplates[0];
    handleTemplateSelect(first.id);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Simulador NFS-e</h1>
        <p className="text-sm text-muted-foreground">
          Selecione um template, ajuste os campos editaveis e gere o payload.
        </p>
      </div>

      {creatingTemplate ? (
        <TemplateCreator
          onSave={handleSaveTemplate}
          onUseWithoutSaving={handleUseWithoutSaving}
          onCancel={() => setCreatingTemplate(false)}
        />
      ) : (
        <>
          <TemplateSelector
            templates={allTemplates}
            selectedId={selectedTemplateId}
            onSelect={handleTemplateSelect}
            onCreateNew={() => setCreatingTemplate(true)}
            onDelete={handleDeleteTemplate}
            onRename={renameTemplate}
            isBuiltIn={isBuiltIn}
          />

          <EmissionForm
            fields={fields}
            editableFields={editableFields}
            onChange={handleFieldChange}
            onSubmit={handleSubmit}
            onSaveAsTemplate={handleSaveAsTemplate}
          />

          {payload && <PayloadPreview payload={payload} />}
        </>
      )}
    </div>
  );
}

export default App;
