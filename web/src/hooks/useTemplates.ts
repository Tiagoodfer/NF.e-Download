import { useState, useEffect } from "react";
import type { EmissionTemplate } from "@/types";
import { templates as builtInTemplates } from "@/templates";

const STORAGE_KEY = "nfse-simulador-templates";
const RENAMES_KEY = "nfse-simulador-renames";

type RenameMap = Record<string, { name: string; description: string }>;

function loadSavedTemplates(): EmissionTemplate[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as EmissionTemplate[];
  } catch {
    return [];
  }
}

function loadRenames(): RenameMap {
  try {
    const raw = localStorage.getItem(RENAMES_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as RenameMap;
  } catch {
    return {};
  }
}

export function useTemplates() {
  const [savedTemplates, setSavedTemplates] = useState<EmissionTemplate[]>(loadSavedTemplates);
  const [renames, setRenames] = useState<RenameMap>(loadRenames);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedTemplates));
  }, [savedTemplates]);

  useEffect(() => {
    localStorage.setItem(RENAMES_KEY, JSON.stringify(renames));
  }, [renames]);

  // Aplica renames nos built-in
  const renamedBuiltIn = builtInTemplates.map((t) => {
    const override = renames[t.id];
    return override ? { ...t, name: override.name, description: override.description } : t;
  });

  const allTemplates = [...renamedBuiltIn, ...savedTemplates];

  function saveTemplate(template: EmissionTemplate) {
    setSavedTemplates((prev) => [...prev, template]);
  }

  function deleteTemplate(id: string) {
    setSavedTemplates((prev) => prev.filter((t) => t.id !== id));
  }

  function renameTemplate(id: string, name: string, description: string) {
    const isBuiltIn = builtInTemplates.some((t) => t.id === id);
    if (isBuiltIn) {
      setRenames((prev) => ({ ...prev, [id]: { name, description } }));
    } else {
      setSavedTemplates((prev) =>
        prev.map((t) => (t.id === id ? { ...t, name, description } : t)),
      );
    }
  }

  const isBuiltIn = (id: string) => builtInTemplates.some((t) => t.id === id);

  return { allTemplates, saveTemplate, deleteTemplate, renameTemplate, isBuiltIn };
}
