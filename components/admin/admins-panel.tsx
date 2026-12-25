"use client";

import { useActionState, useState, useTransition } from "react";
import { ShieldCheck, Trash2, UserPlus } from "lucide-react";

import {
  createAdmin,
  deleteAdmin,
  type AdminFormState,
} from "@/app/admin/(panel)/admins/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface AdminRow {
  id: string;
  email: string;
  name: string | null;
}

const initialState: AdminFormState = { error: null };

export function AdminsPanel({
  admins,
  currentAdminId,
}: {
  admins: AdminRow[];
  currentAdminId: string;
}) {
  const [state, formAction, pending] = useActionState(createAdmin, initialState);
  const [deletePending, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [confirmAdmin, setConfirmAdmin] = useState<AdminRow | null>(null);

  return (
    <div className="space-y-4">
      <Card className="py-0">
        <CardHeader className="flex-row items-center justify-between border-b py-3.5">
          <div className="min-w-0">
            <CardTitle className="text-sm font-semibold">Admin accounts</CardTitle>
            <CardDescription className="text-xs">
              Every account here has full access to the admin panel.
            </CardDescription>
          </div>
          {/* Add-admin form posts createAdmin with native FormData — the
              controls below keep their exact name attributes. */}
          <Dialog>
            <DialogTrigger asChild>
              <Button size="sm">
                <UserPlus />
                Add admin
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add an admin account</DialogTitle>
                <DialogDescription>
                  The new account can sign in at the admin portal immediately.
                </DialogDescription>
              </DialogHeader>
              <form action={formAction}>
                <div className="grid gap-4 py-1">
                  <Label className="text-xs font-medium text-muted-foreground">
                    Name
                    <Input name="name" className="mt-1.5 w-full" placeholder="Optional" />
                  </Label>
                  <Label className="text-xs font-medium text-muted-foreground">
                    Email *
                    <Input
                      name="email"
                      type="email"
                      required
                      className="mt-1.5 w-full"
                      placeholder="admin@example.com"
                    />
                  </Label>
                  <Label className="text-xs font-medium text-muted-foreground">
                    Password * (min 8 characters)
                    <Input
                      name="password"
                      type="password"
                      required
                      minLength={8}
                      className="mt-1.5 w-full"
                    />
                  </Label>
                  {state.error && (
                    <p
                      role="alert"
                      className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                    >
                      {state.error}
                    </p>
                  )}
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={pending}>
                    {pending ? "Creating…" : "Create admin"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Name</TableHead>
              <TableHead className="w-24">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {admins.map((admin) => (
              <TableRow key={admin.id}>
                <TableCell className="font-medium">
                  <span className="flex items-center gap-2">
                    {admin.email}
                    {admin.id === currentAdminId && (
                      <Badge className="rounded-md border-transparent bg-sky-100 text-[11px] uppercase tracking-wide text-sky-700 shadow-none">
                        You
                      </Badge>
                    )}
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {admin.name ?? (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="xs"
                    className="text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={deletePending || admin.id === currentAdminId}
                    onClick={() => {
                      setDeleteError(null);
                      setConfirmAdmin(admin);
                    }}
                  >
                    <Trash2 />
                    Delete
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {admins.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={3}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  No admin accounts found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {deleteError && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {deleteError}
        </p>
      )}

      <AlertDialog
        open={confirmAdmin !== null}
        onOpenChange={(next) => {
          if (!next) setConfirmAdmin(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <ShieldCheck />
            </AlertDialogMedia>
            <AlertDialogTitle>
              Delete admin {confirmAdmin?.email}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              The account loses access to the admin panel immediately. This
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="destructive"
              disabled={deletePending}
              onClick={() => {
                const admin = confirmAdmin;
                if (!admin) return;
                setConfirmAdmin(null);
                startDelete(async () => {
                  setDeleteError(null);
                  const result = await deleteAdmin(admin.id);
                  if (result?.error) setDeleteError(result.error);
                });
              }}
            >
              {deletePending ? "Deleting…" : "Delete admin"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
