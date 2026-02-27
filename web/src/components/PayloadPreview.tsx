import { useState } from "react";
import type { NfsePayload } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface Props {
  payload: NfsePayload;
}

export function PayloadPreview({ payload }: Props) {
  const [copied, setCopied] = useState(false);
  const json = JSON.stringify(payload, null, 2);
  const totalKeys = Object.keys(payload).length;

  async function handleCopy() {
    await navigator.clipboard.writeText(json);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center gap-2">
          <CardTitle className="text-base">Payload Gerado</CardTitle>
          <Badge variant="secondary">{totalKeys} campos</Badge>
        </div>
        <Button variant="outline" size="sm" onClick={handleCopy}>
          {copied ? "Copiado!" : "Copiar"}
        </Button>
      </CardHeader>
      <CardContent>
        <pre className="max-h-96 overflow-auto rounded-md bg-muted p-4 text-xs">
          {json}
        </pre>
      </CardContent>
    </Card>
  );
}
