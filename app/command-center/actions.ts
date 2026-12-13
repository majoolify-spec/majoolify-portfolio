"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireOwner } from "../../lib/command-center/access";
import { addNote, removeNote, setDone } from "../../lib/command-center/store";
import { PRODUCTS, type Note } from "../../lib/command-center/types";

const idSchema = z.string().min(1).max(200);
const noteSchema = z.object({
  title: z.string().trim().min(1).max(200),
  product: z.enum([...PRODUCTS, "All"]),
  date: z.iso.date().nullable(),
});

export async function tickAction(id: string, done: boolean): Promise<void> {
  await requireOwner();
  await setDone(idSchema.parse(id), z.boolean().parse(done));
}

export async function addNoteAction(input: Omit<Note, "id">): Promise<Note> {
  await requireOwner();
  const note = { id: randomUUID(), ...noteSchema.parse(input) };
  await addNote(note);
  return note;
}

export async function removeNoteAction(id: string): Promise<void> {
  await requireOwner();
  await removeNote(idSchema.parse(id));
}
