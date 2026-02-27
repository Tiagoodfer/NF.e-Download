import { useState } from "react";
import { CODIGOS_TRIBUTACAO } from "@/lib/codigos-tributacao";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { ChevronsUpDown } from "lucide-react";

interface Props {
  value: string;
  onSelect: (codigo: string, descricao: string) => void;
  disabled?: boolean;
}

export function TributacaoSelect({ value, onSelect, disabled }: Props) {
  const [open, setOpen] = useState(false);

  const selected = CODIGOS_TRIBUTACAO.find((c) => c.codigo === value);
  const label = selected
    ? `${selected.codigo} - ${selected.descricao}`
    : value || "Selecione o codigo de tributacao";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="w-full justify-between font-normal text-left h-auto min-h-9 whitespace-normal"
        >
          <span className="truncate">{label}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput placeholder="Buscar por codigo ou descricao..." />
          <CommandList>
            <CommandEmpty>Nenhum codigo encontrado.</CommandEmpty>
            <CommandGroup>
              {CODIGOS_TRIBUTACAO.map((item) => (
                <CommandItem
                  key={item.codigo}
                  value={`${item.codigo} ${item.descricao}`}
                  onSelect={() => {
                    onSelect(item.codigo, `${item.codigo} - ${item.descricao}.`);
                    setOpen(false);
                  }}
                >
                  <span className="font-mono text-xs mr-2 shrink-0">{item.codigo}</span>
                  <span className="text-sm">{item.descricao}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
