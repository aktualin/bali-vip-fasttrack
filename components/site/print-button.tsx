"use client";

import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      onClick={() => window.print()}
      className="ml-3 gap-1.5 text-muted-foreground hover:text-foreground print:hidden"
    >
      <Printer />
      Print
    </Button>
  );
}
