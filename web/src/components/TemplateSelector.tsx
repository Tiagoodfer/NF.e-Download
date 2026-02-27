import { useState } from "react";
import type { EmissionTemplate } from "@/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pencil } from "lucide-react";

interface Props {
  templates: EmissionTemplate[];
  selectedId: string;
  onSelect: (templateId: string) => void;
  onCreateNew: () => void;
  onDelete?: (templateId: string) => void;
  onRename?: (id: string, name: string, description: string) => void;
  isBuiltIn: (id: string) => boolean;
}

export function TemplateSelector({
  templates,
  selectedId,
  onSelect,
  onCreateNew,
  onDelete,
  onRename,
  isBuiltIn,
}: Props) {
  const selected = templates.find((t) => t.id === selectedId);
  const canEdit = selected && !isBuiltIn(selected.id);

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");

  function startEditing() {
    if (!selected) return;
    setEditName(selected.name);
    setEditDesc(selected.description);
    setEditing(true);
  }

  function confirmRename() {
    if (selected && onRename) {
      onRename(selected.id, editName, editDesc);
    }
    setEditing(false);
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Template / Preset</CardTitle>
        <Button variant="outline" size="sm" onClick={onCreateNew}>
          + Novo Template
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2">
          <Select value={selectedId} onValueChange={onSelect}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Selecione um template" />
            </SelectTrigger>
            <SelectContent>
              {templates.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                  {!isBuiltIn(t.id) ? " (salvo)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selected && !editing && (
            <button
              type="button"
              onClick={startEditing}
              className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
              title="Renomear template"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}
        </div>

        {selected && !editing && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-muted-foreground">{selected.description}</p>
              <Badge variant="secondary" className="shrink-0">
                {selected.editableFields.length} editaveis
              </Badge>
            </div>
            {canEdit && onDelete && (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive shrink-0"
                onClick={() => onDelete(selected.id)}
              >
                Excluir
              </Button>
            )}
          </div>
        )}

        {editing && (
          <div className="space-y-2 rounded-md border p-3">
            <div className="space-y-1">
              <Label htmlFor="rename-name">Nome</Label>
              <Input
                id="rename-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rename-desc">Descricao</Label>
              <Input
                id="rename-desc"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={confirmRename}>Salvar</Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancelar</Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
