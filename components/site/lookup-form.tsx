"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Field,
  FieldContent,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function LookupForm({ initialCode }: { initialCode: string }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    router.push(`/cek-booking?code=${encodeURIComponent(trimmed)}`);
  }

  return (
    <Card className="gap-0 p-5 sm:p-6">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 sm:flex-row sm:items-end"
      >
        <FieldGroup className="flex-1 gap-2">
          <Field orientation="vertical">
            <FieldContent>
              <FieldLabel htmlFor="booking-code">
                <FieldTitle>Booking code</FieldTitle>
              </FieldLabel>
              <Input
                id="booking-code"
                required
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="BVF-XXXXXXXX"
                className="h-11 font-mono uppercase"
              />
            </FieldContent>
          </Field>
        </FieldGroup>
        <Button type="submit" size="lg" className="gap-2 px-6">
          <Search aria-hidden />
          Check booking
        </Button>
      </form>
    </Card>
  );
}
